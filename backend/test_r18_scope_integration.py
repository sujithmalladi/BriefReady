"""Offline R18 integration regression checks; no external provider/model calls."""
from collections import Counter
from types import SimpleNamespace

import pytest

from schemas import ReviewedRequirement, RequirementCandidate, ExtractionResult, ClarificationInput
from evidence_guard import verify_requirements
from scope_radar import analyse_scope, build_scope_report, merge_contextual_gaps
from clarify_loop import apply_clarification, apply_clarifications

BASE = {
    'scope': 'Build an inventory management system',
    'functional': 'Staff can record stock movements',
    'budget': 'Maximum budget INR 50000',
    'deadline': 'Delivery within 4 weeks',
    'responsibility': 'Client will provide product records',
    'design': 'Use a navy and white layout',
}
ACCEPTANCE = 'All stock movement tests must pass.'


def fixture(*, missing=(), extra=()):
    pairs = [(k, v, 'Explicit') for k, v in BASE.items() if k not in missing]
    pairs.extend(extra)
    text = '. '.join(v.rstrip('.') for _, v, _ in pairs) + '.'
    extraction = ExtractionResult(project_name='Inventory system', project_type='other',
        requirements=[RequirementCandidate(category=k, requirement=v.rstrip('.'),
            evidence=v.rstrip('.'), suggested_status=s, reason='Synthetic fixture') for k,v,s in pairs])
    reviewed = verify_requirements(text, extraction, use_nli=False)
    return text, analyse_scope(text, 'other', reviewed)


def assert_links(report):
    expected = {r.id for r in report.requirements if r.status != 'Confirmed'}
    counts = Counter(q.requirement_id for q in report.questions)
    assert set(counts) == expected
    assert all(n == 1 for n in counts.values())
    assert len({q.id for q in report.questions}) == len(report.questions)
    assert report.critical_blockers == [q.question for q in report.questions if q.critical]


def test_r18_direct_report_builder_is_conservative_not_question_generator():
    rows = [ReviewedRequirement(id=k, category=k, requirement=v, status='Confirmed', reason='Fixture') for k,v in BASE.items()]
    rows.append(ReviewedRequirement(id='acceptance', category='acceptance', requirement='Acceptance criteria', status='Missing', reason='Fixture'))
    report = build_scope_report(rows, [])
    assert report.questions == []
    assert report.risk_assessment.gate == 'Review required'
    assert report.risk_assessment.weighted_readiness == 90


def test_r18_normal_pipeline_generates_critical_acceptance_question():
    _, report = fixture()
    assert_links(report)
    assert report.missing_count == 1
    assert report.completeness_score == 85.71
    assert report.risk_assessment.weighted_readiness == 90
    assert report.risk_assessment.gate == 'Blocked'
    q = report.questions[0]
    assert q.id == 'Q-acceptance' and q.critical and q.priority == 'High'
    assert q.risk is not None
    assert report.requirements[-1].evidence is None


def test_approved_acceptance_recalculates_and_preserves_snapshot():
    text, report = fixture()
    before = report.model_dump()
    updated = apply_clarification(report, ClarificationInput(question_id='Q-acceptance', answer=ACCEPTANCE, approved=True), original_text=text)
    assert_links(updated)
    assert updated.questions == [] and updated.critical_blockers == []
    assert updated.completeness_score == 100 and updated.risk_assessment.weighted_readiness == 100
    assert updated.risk_assessment.gate == 'Ready for human review'
    assert updated.requirements[-1].evidence_source == 'client_answer'
    assert updated.clarification_history[-1].approved
    assert report.model_dump() == before


@pytest.mark.parametrize('answer,approved', [(ACCEPTANCE,False),('Not sure',True),('Yes',True),('Hello',True)])
def test_invalid_acceptance_keeps_blocker_and_snapshot(answer,approved):
    text, report = fixture()
    before = report.model_dump()
    with pytest.raises(ValueError):
        apply_clarification(report, ClarificationInput(question_id='Q-acceptance',answer=answer,approved=approved),original_text=text)
    assert report.model_dump() == before
    assert report.risk_assessment.gate == 'Blocked'


def test_multiple_blockers_remain_until_each_is_resolved():
    text, report = fixture(missing=('budget',))
    assert_links(report)
    assert len(report.critical_blockers) == 2
    updated = apply_clarification(report, ClarificationInput(question_id='Q-budget',answer='INR 50000',approved=True),original_text=text)
    assert_links(updated)
    assert updated.risk_assessment.weighted_readiness == 90
    assert updated.risk_assessment.gate == 'Blocked'
    assert [q.id for q in updated.questions] == ['Q-acceptance']
    final = apply_clarification(updated, ClarificationInput(question_id='Q-acceptance',answer=ACCEPTANCE,approved=True),original_text=text)
    assert final.risk_assessment.gate == 'Ready for human review'
    assert len(final.clarification_history) == 2


def test_coordinated_approval_rollback_when_second_answer_invalid():
    text, report = fixture(missing=('budget',))
    before = report.model_dump()
    answers = [ClarificationInput(question_id='Q-budget',answer='INR 50000',approved=True), ClarificationInput(question_id='Q-acceptance',answer='Hello',approved=True)]
    with pytest.raises(ValueError):
        apply_clarifications(report, answers, original_text=text)
    assert report.model_dump() == before


def test_contextual_merge_creates_linked_question_without_duplicates():
    text, report = fixture()
    gap = SimpleNamespace(decision='Stock audit log retention', question='How long should stock audit logs be retained?', source_quote=BASE['functional'], category='constraint', priority='High', reason='Retention decision')
    updated = merge_contextual_gaps(report,text,[gap,gap])
    assert_links(updated)
    assert len(updated.questions) == 2
    assert len(updated.critical_blockers) == 2
    assert len(report.questions) == 1
    assert updated.risk_assessment.gate == 'Blocked'


def test_existing_acceptance_criteria_no_duplicate_question():
    _, report = fixture(extra=(('acceptance', ACCEPTANCE, 'Explicit'),))
    assert_links(report)
    assert report.questions == []
    assert report.risk_assessment.gate == 'Ready for human review'


def test_unclear_acceptance_has_question_linked_to_existing_requirement():
    _, report = fixture(extra=(('acceptance','Acceptance criteria are to be decided','Unclear'),))
    assert_links(report)
    assert len(report.questions) == 1
    assert report.questions[0].id == 'Q-acceptance'
    assert report.risk_assessment.gate == 'Blocked'
    assert len([r for r in report.requirements if r.category=='acceptance']) == 1
