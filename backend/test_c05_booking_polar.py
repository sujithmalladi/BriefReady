"""C05 regression: narrow contextual-mode fix, no external calls."""
import pytest
from unittest.mock import Mock
from contextual_answer import prepare_update, ContextualBlocked
from clarify_loop import apply_clarification, preview_clarification
from test_advanced_clarify import fixture, answer, BUDGET, ACCEPTANCE, DEADLINE
from test_contextual_answer import accepts, verdict, OWNER

POLAR = ('booking', 'functional', 'Should bookings be confirmed automatically?')
CHOICE = ('booking', 'functional', 'Should bookings be confirmed automatically or approved manually by staff?')
SOURCE = 'Build a hospital appointment website. Patients can book appointments.'

@pytest.mark.parametrize('question,text', [
    (POLAR[2], 'No'),
    (POLAR[2], 'Yes.'),
    ('Should the bookings be approved manually?', 'NO!'),
    ('Can bookings be automatically confirmed?', 'Yes'),
])
def test_polar_booking_reaches_contextual_reviewer(question,text):
    r = fixture(('booking','functional',question)); before = r.model_dump()
    p = Mock(side_effect=accepts)
    u = prepare_update(r,[answer('booking',text)],SOURCE,evaluator=p)
    p.assert_called_once()
    proposal = p.call_args.args[0]['proposed_answers'][0]
    assert proposal['question'] == question and proposal['client_answer'] == text
    assert u.confirmed_count == 1 and u.questions == []
    assert u.requirements[0].evidence == text
    assert u.clarification_history[-1].question == question
    assert u.clarification_history[-1].answer_review.method == 'contextual-ai-v1'
    assert r.model_dump() == before

@pytest.mark.parametrize('spec,text', [
    (CHOICE, 'Yes'), (CHOICE, 'No'),
    (('booking','functional','Should bookings be confirmed automatically and what is the cancellation policy?'), 'Yes'),
    (POLAR, 'Okay'), (POLAR, 'None'), (POLAR, 'Hi'),
    (OWNER, 'Yes'), (ACCEPTANCE, 'No'), (BUDGET, 'Yes'), (DEADLINE, 'No'),
])
def test_short_nonanswers_still_block_before_provider(spec,text):
    r = fixture(spec); before = r.model_dump(); p = Mock(side_effect=accepts)
    with pytest.raises(ContextualBlocked):
        prepare_update(r,[answer(spec[0],text)],SOURCE,evaluator=p)
    p.assert_not_called(); assert r.model_dump() == before

@pytest.mark.parametrize('label',['conflict','uncertain','incomplete','irrelevant'])
def test_contextual_rejection_cannot_be_overridden(label):
    r = fixture(POLAR); before = r.model_dump()
    p = Mock(side_effect=lambda c: {'assessments':[verdict(c['proposed_answers'][0],label)]})
    with pytest.raises(ContextualBlocked,match=label.capitalize()):
        prepare_update(r,[answer('booking','No')],SOURCE,evaluator=p)
    p.assert_called_once(); assert r.model_dump() == before


def test_provider_failure_cannot_commit():
    r = fixture(POLAR); before = r.model_dump(); p = Mock(side_effect=TimeoutError())
    with pytest.raises(ContextualBlocked,match='unavailable'):
        prepare_update(r,[answer('booking','No')],SOURCE,evaluator=p)
    p.assert_called_once(); assert r.model_dump() == before


def test_unapproved_answer_cannot_commit():
    r = fixture(POLAR); before = r.model_dump(); p = Mock(side_effect=accepts)
    with pytest.raises(ContextualBlocked,match='Human approval'):
        prepare_update(r,[answer('booking','No',False)],SOURCE,evaluator=p)
    p.assert_not_called(); assert r.model_dump() == before


def test_rule_only_still_requires_explicit_decision():
    r = fixture(POLAR); before = r.model_dump()
    assert preview_clarification(r,answer('booking','No')).status == 'blocked'
    with pytest.raises(ValueError):
        apply_clarification(r,answer('booking','No'))
    assert r.model_dump() == before
    u = apply_clarification(r,answer('booking','Do not confirm bookings automatically.'))
    assert u.confirmed_count == 1


def test_batch_failure_rolls_back_polar_booking():
    r = fixture(POLAR,OWNER); before = r.model_dump()
    def reject_second(c):
        a,b = c['proposed_answers']
        return {'assessments':[verdict(a),verdict(b,'conflict')]}
    p = Mock(side_effect=reject_second)
    with pytest.raises(ContextualBlocked,match='Answer 2'):
        prepare_update(r,[answer('booking','No'),answer('owner','Ananya')],SOURCE,evaluator=p)
    p.assert_called_once(); assert r.model_dump() == before


def test_wrong_quote_still_blocks():
    r = fixture(POLAR); before = r.model_dump()
    p = Mock(side_effect=lambda c: {'assessments':[verdict(c['proposed_answers'][0],quote='Manual approval')]})
    with pytest.raises(ContextualBlocked,match='unavailable'):
        prepare_update(r,[answer('booking','No')],SOURCE,evaluator=p)
    p.assert_called_once(); assert r.model_dump() == before
