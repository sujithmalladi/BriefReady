"""Offline tests for committed scoring and conservative gate behaviour."""
from schemas import ReviewedRequirement, ClientQuestion, ClarificationInput
from scope_radar import build_scope_report, merge_contextual_gaps
from clarify_loop import apply_clarification
from risk_readiness import WEIGHTS, refresh_risk_assessment
from types import SimpleNamespace
import pytest


def req(key, category, status='Missing'):
    return ReviewedRequirement(id=key, category=category, requirement=key, status=status, reason='Fixture')


def question(key, priority='Medium', critical=False):
    return ClientQuestion(id='Q-'+key, requirement_id=key, question='Resolve '+key, priority=priority, critical=critical, reason='Fixture')


def test_weights_sum_to_100():
    assert sum(WEIGHTS.values()) == 100


def test_weighted_not_raw():
    report = build_scope_report([req('s','scope','Confirmed'), req('d','design')], [question('d')])
    assert report.completeness_score == 50
    assert report.risk_assessment.weighted_readiness == 83.33
    assert report.risk_assessment.tracked_weight == 30
    assert report.risk_assessment.gate == 'Review required'


def test_all_categories():
    report = build_scope_report([req(k,k,'Confirmed') for k in WEIGHTS], [])
    assert report.risk_assessment.weighted_readiness == 100
    assert report.risk_assessment.gate == 'Ready for human review'
    assert report.risk_assessment.level == 'Low'


def test_empty():
    risk = build_scope_report([], []).risk_assessment
    assert risk.weighted_readiness is None
    assert risk.tracked_weight == 0
    assert risk.gate == 'Insufficient information'


def test_untracked_not_ready_even_with_100_score():
    risk = build_scope_report([req('s','scope','Confirmed')], []).risk_assessment
    assert risk.weighted_readiness == 100
    assert risk.gate == 'Review required'


def test_aliases():
    risk = build_scope_report([req('s','scope','Confirmed'), req('c','constraint'), req('o','other','Confirmed')], []).risk_assessment
    assert risk.tracked_weight == 45
    assert risk.weighted_readiness == 72.22
    assert risk.categories[0].total == 2
    assert risk.categories[1].total == 1


def test_critical_gate_even_with_high_score():
    report = build_scope_report([req(k,k,'Confirmed' if k!='design' else 'Missing') for k in WEIGHTS], [question('design','High',True)])
    assert report.risk_assessment.weighted_readiness == 95
    assert report.risk_assessment.gate == 'Blocked'
    assert report.risk_assessment.level == 'High'


def test_ranking_formula_and_dependency():
    report = build_scope_report([req('s','scope'),req('b','budget'),req('d','design')], [question('d'),question('b'),question('s')])
    assert [q.requirement_id for q in report.questions] == ['s','b','d']
    q = report.questions[0]
    assert q.risk.affected_categories == ['budget','design']
    assert (q.risk.impact,q.risk.dependency,q.risk.urgency,q.risk.score) == (5,3,4,4.2)


def test_critical_first_even_with_lower_score():
    report = build_scope_report([req('s','scope'),req('d','design')], [question('s','High'),question('d','Low',True)])
    assert report.questions[0].requirement_id == 'd'


def test_recalculation_after_approval_and_original_preserved():
    report = build_scope_report([req('s','scope'),req('b','budget')], [question('s','High',True),question('b','High',True)])
    updated = apply_clarification(report, ClarificationInput(question_id='Q-b',answer='INR 50000',approved=True))
    assert updated.risk_assessment.weighted_readiness == 37.5
    assert updated.questions[0].risk.dependency == 1
    assert updated.risk_assessment.gate == 'Blocked'
    assert report.risk_assessment.weighted_readiness == 0
    assert report.questions[0].risk.dependency == 2
    assert len(updated.clarification_history) == 1


def test_refresh_idempotent():
    report = build_scope_report([req('s','scope'), req('b','budget')],[question('s'),question('b')])
    previous = report.model_dump()
    assert refresh_risk_assessment(report).model_dump() == previous


def test_audit_not_scored():
    report = build_scope_report([req('s','scope','Confirmed')], [], [req('bad','budget','Unclear')])
    assert report.risk_assessment.tracked_weight == 25
    assert report.risk_assessment.weighted_readiness == 100
    assert any('Excluded' in x for x in report.risk_assessment.gate_reasons)


def test_contextual_merge_recalculates():
    report = build_scope_report([req('s','scope','Confirmed')], [])
    gap = SimpleNamespace(decision='Hosting ownership', question='Who owns hosting?', reason='Responsibility', source_quote='website', category='responsibility', priority='Medium')
    updated = merge_contextual_gaps(report,'Build a website.',[gap])
    assert updated.risk_assessment.tracked_weight == 35
    assert updated.risk_assessment.weighted_readiness == 71.43
    assert updated.questions[0].risk is not None
