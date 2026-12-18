"""Offline Package 3 checks. No live provider calls or model downloads."""
import pytest
from schemas import ReviewedRequirement, ClientQuestion, ClarificationInput
from scope_radar import build_scope_report
from clarify_loop import apply_clarification, apply_clarifications, preview_clarification
from answer_review import money_values, feature_decisions


def fixture(*specs):
    reqs, questions = [], []
    for key, category, question in specs:
        reqs.append(ReviewedRequirement(id=key, category=category, requirement=question, status='Missing', reason='Fixture'))
        questions.append(ClientQuestion(id='Q-'+key, requirement_id=key, question=question, reason='Fixture', priority='High', critical=True))
    return build_scope_report(reqs, questions)


def answer(key, text, approved=True):
    return ClarificationInput(question_id='Q-'+key, answer=text, approved=approved)


BUDGET = ('budget','budget','What is your maximum project budget?')
DEADLINE = ('date','deadline','What is your expected delivery or launch date?')
FEATURE = ('feature','functional','Should payment be supported?')
ACCEPTANCE = ('acceptance','acceptance','What conditions must be satisfied before approval?')


@pytest.mark.parametrize('text',['Use React','50000','INR 0','INR -500','INR 40,000 or INR 50,000','around INR 50,000','INR 50,000 or 60000','not decided yet','[amount] [currency]','Previous project cost INR 50000.'])
def test_invalid_budget(text):
    report = fixture(BUDGET)
    with pytest.raises(ValueError):
        apply_clarification(report,answer('budget',text))
    assert preview_clarification(report,answer('budget',text)).status == 'blocked'
    assert report.confirmed_count == 0


@pytest.mark.parametrize('text',['INR 50,000','50000 rupees','₹50000','INR 1 lakh','My maximum project budget is INR 50,000 for the agreed project scope.'])
def test_valid_budget(text):
    report = fixture(BUDGET)
    review = preview_clarification(report,answer('budget',text,False))
    assert review.status == 'passed'
    assert not report.clarification_history
    updated = apply_clarification(report,answer('budget',text))
    assert updated.confirmed_count == 1
    assert updated.clarification_history[-1].answer_review.status == 'passed'


def test_contextual_budget_guard():
    report = fixture(('budget','budget','What budget ceiling should we use?'))
    with pytest.raises(ValueError):
        apply_clarification(report,answer('budget','React and FastAPI'))


def test_deadline_invalid():
    report = fixture(DEADLINE)
    assert preview_clarification(report,answer('date','As soon as possible')).status == 'blocked'
    assert preview_clarification(report,answer('date','within 3 weeks')).status == 'passed'


def test_original_conflict():
    report = fixture(FEATURE)
    source = 'Online payments are not required. International shipping must not be included.'
    review = preview_clarification(report,answer('feature','Include Stripe.'),original_text=source)
    assert review.status == 'blocked' and review.conflicts
    with pytest.raises(ValueError):
        apply_clarification(report,answer('feature','Include Stripe.'),original_text=source)


def test_explicit_shipping_conflict():
    report = fixture(FEATURE)
    assert preview_clarification(report,answer('feature','Include international shipping.'),original_text='International shipping must not be included.').status == 'blocked'


def test_conditional_not_definite():
    assert not feature_decisions('Include online payments if approved.')
    assert ('online payments',False) in feature_decisions("Don't include online payments.")
    assert feature_decisions('Include online payments and exclude online payments.') == {('online payments',True),('online payments',False)}


def test_page_count_conflict():
    report = fixture(ACCEPTANCE)
    assert preview_clarification(report,answer('acceptance','Build exactly six pages.'),original_text='The website must contain exactly five pages.').status == 'blocked'


def test_guest_checkout_conflict():
    report = fixture(FEATURE)
    assert preview_clarification(report,answer('feature','Registration is mandatory for checkout.'),original_text='Customers must be able to purchase products without creating an account.').status == 'blocked'


def test_budget_conflict_and_equivalence():
    report = fixture(BUDGET)
    source = 'My maximum budget is INR 50,000.'
    assert preview_clarification(report,answer('budget','INR 60000'),original_text=source).status == 'blocked'
    assert preview_clarification(report,answer('budget','₹50000'),original_text=source).status == 'passed'


def test_open_ended_abstains():
    report = fixture(ACCEPTANCE)
    assert preview_clarification(report,answer('acceptance','All pages pass the accessibility tests.')).status == 'review'
    assert preview_clarification(report,answer('acceptance','Yes')).status == 'blocked'


def test_batch_atomic_failure():
    report = fixture(BUDGET,DEADLINE)
    before = report.model_dump()
    with pytest.raises(ValueError,match='Answer 2'):
        apply_clarifications(report,[answer('budget','INR 50000'),answer('date','ASAP')])
    assert report.model_dump() == before


def test_batch_success():
    report = fixture(BUDGET,DEADLINE)
    updated = apply_clarifications(report,[answer('budget','INR 50000'),answer('date','within 3 weeks')])
    assert updated.confirmed_count == 2 and updated.completeness_score == 100
    assert updated.risk_assessment.weighted_readiness == 100
    assert len(updated.clarification_history) == 2 and not updated.questions
    assert report.confirmed_count == 0


def test_batch_checks_cross_answer_conflicts():
    report = fixture(FEATURE,('second','constraint','What constraints apply?'))
    with pytest.raises(ValueError,match='Answer 2'):
        apply_clarifications(report,[answer('feature','Exclude online payments.'),answer('second','Include online payments.')])
    assert report.confirmed_count == 0


def test_batch_duplicate_and_unapproved():
    report = fixture(BUDGET,DEADLINE)
    with pytest.raises(ValueError):
        apply_clarifications(report,[answer('budget','INR 50000'),answer('budget','INR 50000')])
    with pytest.raises(ValueError):
        apply_clarifications(report,[answer('budget','INR 50000'),answer('date','within 3 weeks',False)])
    assert report.confirmed_count == 0


def test_preview_cannot_write():
    report = fixture(BUDGET)
    preview_clarification(report,answer('budget','INR 50000',False))
    with pytest.raises(ValueError):
        apply_clarification(report,answer('budget','INR 50000',False))
    assert not report.clarification_history


@pytest.mark.parametrize('category,question', [
    ('deadline', 'Is the launch date flexible?'),
    ('deadline', 'Is the delivery deadline fixed?'),
    ('budget', 'Is the budget flexible?'),
])
@pytest.mark.parametrize('text', ['Yes', 'No'])
def test_polar_decision_does_not_require_concrete_value(category, question, text):
    report = fixture(('decision', category, question))
    review = preview_clarification(report, answer('decision', text, False))
    assert review.status == 'review'
    updated = apply_clarification(report, answer('decision', text))
    assert updated.requirements[0].status == 'Confirmed'
    assert updated.requirements[0].evidence == text
    assert not report.clarification_history


@pytest.mark.parametrize('spec', [DEADLINE, BUDGET,
    ('date', 'deadline', 'Do you know when the delivery deadline is?'),
    ('budget', 'budget', 'Do you know what the maximum budget is?'),
])
def test_value_requests_still_reject_yes(spec):
    report = fixture(spec)
    key = spec[0]
    assert preview_clarification(report, answer(key, 'Yes')).status == 'blocked'
    with pytest.raises(ValueError):
        apply_clarification(report, answer(key, 'Yes'))
    assert not report.clarification_history


# Regression: greetings previously passed advisory relevance review and
# were saved as confirmed requirements, including in coordinated updates.
PAGES = ('pages', 'scope', 'Which pages and navigation sections should the website include?')
SHIPPING = ('shipping', 'constraint', 'Could you clarify international shipping?')
PERFORMANCE = ('performance', 'acceptance', 'What performance metrics or hosting infrastructure are required?')


@pytest.mark.parametrize('spec', [PAGES, SHIPPING, PERFORMANCE])
@pytest.mark.parametrize('text', ['hi', 'Hi!', 'HELLO 👋', 'hey there', 'Good morning', 'thanks', 'just testing', 'hi hi', 'Ｈｉ', 'h\u200bi'])
def test_non_decisions_block_preview_and_approval(spec, text):
    report = fixture(spec)
    before = report.model_dump()
    assert preview_clarification(report, answer(spec[0], text, False)).status == 'blocked'
    with pytest.raises(ValueError, match='greeting|non-answer'):
        apply_clarification(report, answer(spec[0], text))
    assert report.model_dump() == before


@pytest.mark.parametrize('bad_index', [0, 1, 2])
def test_greeting_batch_is_atomic(bad_index):
    report = fixture(PAGES, SHIPPING, PERFORMANCE)
    answers = [answer('pages', 'Home, Shop, Cart, Checkout and Contact.'),
               answer('shipping', 'Exclude international shipping.'),
               answer('performance', 'Support 500 concurrent users with load testing.')]
    answers[bad_index] = answers[bad_index].model_copy(update={'answer': 'hi'})
    before = report.model_dump()
    with pytest.raises(ValueError, match=f'Answer {bad_index + 1}'):
        apply_clarifications(report, answers)
    assert report.model_dump() == before


def test_valid_batch_and_greeting_with_real_answer():
    report = fixture(PAGES, SHIPPING, PERFORMANCE)
    updated = apply_clarifications(report, [
        answer('pages', 'Hi, include Home, Shop, Cart, Checkout and Contact.'),
        answer('shipping', 'Exclude international shipping.'),
        answer('performance', 'Support 500 concurrent users with load testing.')])
    assert updated.confirmed_count == 3
    assert len(updated.clarification_history) == 3
    assert not updated.questions


@pytest.mark.parametrize('text', ['No', 'None', 'Dark'])
def test_meaningful_short_design_answers_remain_valid(text):
    report = fixture(('design', 'design', 'Do you need a custom theme?'))
    assert apply_clarification(report, answer('design', text)).confirmed_count == 1

OWNER = ('owner','responsibility','Who will provide the website content, images and branding assets?')
PAYMENT = ('pay','constraint','Could you clarify the requirement related to: Online payments are not required.?')

@pytest.mark.parametrize('spec', [OWNER, PAYMENT, PAGES, SHIPPING, PERFORMANCE, ACCEPTANCE])
@pytest.mark.parametrize('text', ['whats up good morning', 'good night vastava ma intiki', 'I like watching movies', 'Use React', 'the weather is nice today'])
def test_unrelated_answer_cannot_be_approved(spec, text):
    report = fixture(spec)
    before = report.model_dump()
    assert preview_clarification(report, answer(spec[0], text, False)).status == 'blocked'
    with pytest.raises(ValueError):
        apply_clarification(report, answer(spec[0], text))
    assert report.model_dump() == before

@pytest.mark.parametrize('spec,text', [(OWNER,'The client will provide all images and text.'), (OWNER,'The client'), (PAYMENT,'Online payments are not required.'), (PAYMENT,'Cash on delivery only.'), (PAGES,'Home, Shop, Cart, Checkout and Contact.'), (SHIPPING,'Domestic shipping only.'), (PERFORMANCE,'Load testing with 500 concurrent users.'), (ACCEPTANCE,'All pages must pass accessibility tests.')])
def test_relevant_decisions_remain_available(spec,text):
    report = fixture(spec)
    assert preview_clarification(report,answer(spec[0],text,False)).status != 'blocked'
    assert apply_clarification(report,answer(spec[0],text)).confirmed_count == 1

@pytest.mark.parametrize('text', ['whats up good morning', 'good night vastava ma intiki', 'Use React'])
def test_unrelated_batch_rolls_back(text):
    report = fixture(BUDGET, OWNER)
    before = report.model_dump()
    with pytest.raises(ValueError,match='Answer 2'):
        apply_clarifications(report,[answer('budget','INR 50000'),answer('owner',text)])
    assert report.model_dump() == before


def test_unrelated_open_question_blocked():
    spec = ('db','functional','Which database should store customer records?')
    report = fixture(spec)
    assert preview_clarification(report, answer('db','good night vastava ma intiki')).status == 'blocked'
    assert apply_clarification(report, answer('db','PostgreSQL')).confirmed_count == 1
