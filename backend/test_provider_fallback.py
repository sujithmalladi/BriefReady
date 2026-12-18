"""Offline fault injection through the actual provider dispatcher and analysis handlers.

Provider adapters and the logical quota boundary are mocked; no live API calls.
Does not change production files, credentials, quotas or running server sessions.
"""
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import HTTPException

import ai_engine
import decision_assist
import main

SAMPLE = 'Build a community library website. Members can search the book catalogue.'

class Provider429(RuntimeError):
    status_code = 429

@pytest.fixture
def faults(monkeypatch):
    monkeypatch.setenv('AI_PRIMARY_PROVIDER', 'groq')
    monkeypatch.setenv('BR_NLI_ENABLED', '0')
    monkeypatch.setattr(main, 'sessions', {})
    calls = []
    def result(provider):
        def respond(text):
            calls.append(provider)
            output = main.manual_extraction(text)
            output._provider = provider
            output._model = 'mock-model'
            return output
        return respond
    def fail(provider, error):
        def respond(*args, **kwargs):
            calls.append(provider)
            raise error
        return respond
    groq = Mock(side_effect=result('Groq'))
    gemini = Mock(side_effect=result('Gemini'))
    monkeypatch.setattr(ai_engine, 'extract_with_groq', groq)
    monkeypatch.setattr(ai_engine, 'extract_with_gemini', gemini)
    # Mock the logical quota boundary to avoid using persistent rate counters.
    # Its rejection branch is tested separately below.
    guard = Mock(side_effect=lambda fn, *a, **kw: fn(*a, **kw))
    monkeypatch.setattr(main, 'protected_ai_call', guard)
    gaps = Mock(return_value=SimpleNamespace(gaps=[]))
    monkeypatch.setattr(main, 'generate_contextual_gaps', gaps)
    # Any contextual answer provider invocation fails without network I/O.
    dg = Mock(side_effect=TimeoutError('Simulated Groq decision failure'))
    dm = Mock(side_effect=TimeoutError('Simulated Gemini decision failure'))
    monkeypatch.setattr(decision_assist, 'generate_with_groq', dg)
    monkeypatch.setattr(decision_assist, 'generate_with_gemini', dm)
    return SimpleNamespace(calls=calls, groq=groq, gemini=gemini, guard=guard,
                           gaps=gaps, fail=fail, dg=dg, dm=dm)

def analyse(manual=False):
    response = main.analyse_project(main.AnalyseInput(request_text=SAMPLE, manual_mode=manual))
    assert response['original_text'] == SAMPLE
    assert response['session_id']
    assert response['brief'].strip()
    assert response['report']['requirements']
    assert response['report']['questions']
    assert isinstance(response['checklist'], list)
    return response

def expect_manual(response):
    assert response['mode'] == 'Manual'
    assert not response['provider']
    assert 'rule-only' in response['notice'].lower()
    assert 'human review' in response['notice'].lower()
    assert response['contextual_validation_required'] is True

def test_primary_groq(faults):
    r = analyse()
    assert r['mode'] == 'AI' and r['provider'] == 'Groq'
    assert faults.calls == ['Groq']
    faults.gaps.assert_called_once()

def test_primary_timeout_switches_to_gemini(faults):
    faults.groq.side_effect = faults.fail('Groq', TimeoutError('Simulated timeout'))
    r = analyse()
    assert r['mode'] == 'AI' and r['provider'] == 'Gemini'
    assert faults.calls == ['Groq', 'Gemini']

def test_primary_429_switches_to_gemini(faults):
    faults.groq.side_effect = faults.fail('Groq', Provider429('Simulated provider quota'))
    r = analyse()
    assert r['mode'] == 'AI' and r['provider'] == 'Gemini'
    assert faults.calls == ['Groq', 'Gemini']

@pytest.mark.parametrize('error_type', [TimeoutError, Provider429], ids=['timeouts','provider-quota'])
def test_both_providers_fail_rule_only(faults, error_type):
    faults.groq.side_effect = faults.fail('Groq', error_type('Simulated failure'))
    faults.gemini.side_effect = faults.fail('Gemini', error_type('Simulated failure'))
    expect_manual(analyse())
    assert faults.calls == ['Groq', 'Gemini']
    faults.gaps.assert_not_called()

def test_application_quota_rejection_rule_only(faults):
    faults.guard.side_effect = main.AILimitError('Simulated local AI usage limit.')
    r = analyse()
    expect_manual(r)
    assert 'usage limit' in r['notice'].lower()
    assert faults.calls == []
    faults.gaps.assert_not_called()

def test_contextual_gap_failure_preserves_ai_extraction(faults):
    faults.gaps.side_effect = TimeoutError('Simulated contextual gap failure')
    r = analyse()
    assert r['mode'] == 'AI' and r['provider'] == 'Groq'
    assert 'contextual gap detection' in r['notice'].lower()
    assert 'rule-based clarification' in r['notice'].lower()
    assert faults.calls == ['Groq']

def test_explicit_rule_only_never_calls_ai(faults):
    r = analyse(manual=True)
    assert r['mode'] == 'Manual' and not r['provider']
    assert r['contextual_validation_required'] is False
    assert 'no ai analysis' in r['notice'].lower()
    faults.guard.assert_not_called()
    faults.gaps.assert_not_called()
    assert faults.calls == []

def test_fallback_session_cannot_approve_without_contextual_verification(faults):
    faults.groq.side_effect = faults.fail('Groq', TimeoutError('Simulated extraction timeout'))
    faults.gemini.side_effect = faults.fail('Gemini', TimeoutError('Simulated extraction timeout'))
    r = analyse()
    expect_manual(r)
    sid = r['session_id']
    q = next(q for q in r['report']['questions'] if 'maximum project budget' in q['question'].lower())
    before = main.get_session(sid)['report']
    answer = main.ClarificationInput(question_id=q['id'], answer='INR 85000', approved=True)
    review = main.review_client_answer(sid, answer)
    assert review['status'] == 'blocked'
    assert 'unavailable' in review['reason'].lower()
    with pytest.raises(HTTPException) as error:
        main.clarify_project(sid, answer)
    assert error.value.status_code == 400
    assert main.get_session(sid)['report'] == before
    assert faults.dg.call_count == 2 and faults.dm.call_count == 2
