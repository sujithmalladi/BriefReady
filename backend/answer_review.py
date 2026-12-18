"""Bounded rule-based answer review. No external AI, no automatic approval.

Recognised question types require decision-specific evidence. Unrecognised
answers with no supported relevance signal are blocked pending rephrasing.
Passing these bounded checks is not proof of semantic relevance.
"""
import re
import unicodedata
from decimal import Decimal, InvalidOperation

from schemas import AnswerReview

PLACEHOLDER = re.compile(r'\[\s*(?:amount|currency|target date|date|duration|number of days|number of weeks|budget|deadline)\s*\]', re.I)
UNDECIDED = re.compile(r'\b(?:not yet decided|not decided yet|not decided|to be confirmed|to be decided|will decide later|not sure|no idea|as soon as possible|maybe|probably)\b', re.I)
# A greeting or conversational filler is not a client decision. Match the
# entire answer, not a substring: "Hi, use phone sensors" is meaningful.
# Keep short legitimate decisions (Yes, No, None, Dark, etc.) available.
_NON_DECISION = re.compile(
    r"(?:hi+|hey+|hello+|hiya|howdy|good morning|good afternoon|good evening|"
    r"good night|greetings|thanks|thank you|many thanks|bye|goodbye|"
    r"test|testing|just testing|test message|asdf+|qwerty+|blah(?: blah)*|"
    r"lol|idk|i don t know|i dont know|not sure|tbd|tbc|n a)"
    r"(?: (?:there|sir|madam|ma am|everyone|team|all|very much|a lot))*",
    re.I,
)


def is_non_decision(answer):
    text = unicodedata.normalize('NFKC', answer).casefold()
    text = ''.join(c for c in text if unicodedata.category(c) != 'Cf')
    # Ignore punctuation/emoji decoration but retain all words and digits.
    words = ' '.join(re.findall(r'[^\W_]+', text, re.UNICODE))
    if not words:
        return True
    if _NON_DECISION.fullmatch(words):
        return True
    # Repeated one-word greetings, e.g. "hi hi" or "hello hey".
    return bool(re.fullmatch(r'(?:hi+|hey+|hello+)(?: (?:hi+|hey+|hello+))+', words))


CURRENCY = r'(?:INR|USD|EUR|GBP|AUD|CAD|AED|JPY|Rs\.?|rupees?|dollars?|euros?|pounds?|[₹$€£¥])'
AMOUNT = r'(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?(?:\s*(?:lakhs?|crores?|thousand|million|k)\b)?'
MONEY = re.compile(rf'(?<![\w.\-])(?:(?P<c1>{CURRENCY})\s*(?P<a1>{AMOUNT})|(?P<a2>{AMOUNT})\s*(?P<c2>{CURRENCY}))(?![\w.,]\d|\w)', re.I)
CURRENCY_MAP = {'₹':'inr','rs':'inr','rupee':'inr','rupees':'inr','€':'eur','£':'gbp','euros':'eur','euro':'eur','pound':'gbp','pounds':'gbp','dollar':'dollar-unspecified','dollars':'dollar-unspecified','$':'dollar-unspecified','¥':'yen-yuan-unspecified'}
MULTIPLIERS = {'k':1000,'thousand':1000,'million':1000000,'lakh':100000,'lakhs':100000,'crore':10000000,'crores':10000000}


def money_values(text):
    values = set()
    for m in MONEY.finditer(text):
        currency = (m['c1'] or m['c2']).casefold().rstrip('.')
        amount = (m['a1'] or m['a2']).casefold().replace(',', '').strip()
        match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*([a-z]*)', amount)
        if not match:
            continue
        try:
            number = Decimal(match[1]) * MULTIPLIERS.get(match[2], 1)
            values.add((CURRENCY_MAP.get(currency, currency), number))
        except InvalidOperation:
            continue
    return values


def question_kind(question, category):
    q = question.casefold()
    # A polar decision (e.g. "Is the launch date flexible?") asks for
    # agreement, not a new date or monetary amount. Keep human review and
    # conflict checks active. Embedded value requests still need validation.
    if (category in {'budget', 'deadline'}
            and re.match(r'^\s*(?:is|are|was|were|has|have|do|does|did)\b', q)
            and not re.search(r'\b(?:what|which|when|how much|how long|how many)\b', q)):
        return 'open'
    # Do not impose a monetary ceiling on payment methods or currency-only questions.
    if category == 'budget' and re.search(r'\b(?:budget|spending limit|cost ceiling)\b', q) and not re.search(r'\b(?:payment method|instalments?|installments?|payment schedule|breakdown|allocation)\b|^\s*(?:what|which) currency\b', q):
        return 'budget'
    if category == 'deadline' and re.search(r'\b(?:deadline|delivery|launch|completion)\b', q) and re.search(r'\b(?:date|deadline|when|timeline|duration)\b', q):
        return 'deadline'
    if re.search(r'\b(?:which|what)\b.*\b(?:pages|navigation sections)\b', q):
        return 'pages'
    if category == 'acceptance' and re.search(r'\b(?:conditions|criteria|what|how)\b', q):
        return 'acceptance'
    if category == 'responsibility' and re.search(r'\bwho\b', q):
        return 'ownership'
    if re.search(r'\bbookings?\b', q) and re.search(r'\b(?:automatically|manually|approval)\b', q):
        return 'booking'
    return 'open'


# Explicit statements only; no broad token matching across unrelated clauses.
FEATURES = {'online payments': r'(?:online payments?|stripe(?: payments?)?)',
            'international shipping': r'international shipping',
            'guest checkout': r'guest checkout'}


def feature_decisions(text):
    found = set()
    for sentence in re.split(r'[.!?;\n]+', text.casefold()):
        # Abstain on conditional or hypothetical wording.
        if re.search(r'\b(?:if|unless|maybe|might|could|possibly|future)\b', sentence):
            continue
        for name, pattern in FEATURES.items():
            neg = rf'(?:\b(?:do not|don[\x27’]t|must not|should not|not|never|no|exclude|disable|without)\s+(?:(?:include|support|enable|offer|use)\s+)?{pattern}\b|\b{pattern}\s+(?:is|are|must be|should be)\s+(?:not (?:required|included|supported|allowed)|excluded|disabled)\b|\b{pattern}\s+must not be (?:included|supported|allowed)\b)'
            pos = rf'(?:\b(?:include|support|enable|offer|use)\s+{pattern}\b|\b{pattern}\s+(?:is|are|must be|should be)\s+(?:required|included|supported|enabled|allowed|mandatory)\b)'
            if re.search(neg, sentence):
                found.add((name, False))
            if re.search(pos, re.sub(neg, ' ', sentence)):
                found.add((name, True))
        if re.search(r'\b(?:purchase|buy|checkout|place orders?)\b[^,;.!?]{0,80}\bwithout (?:creating|registering|having) an? account\b', sentence):
            found.add(('guest checkout', True))
        if re.search(r'\b(?:account|registration) (?:is|must be) (?:mandatory|required)\b[^,;.!?]{0,60}\b(?:checkout|purchase|buy)\b', sentence):
            found.add(('guest checkout', False))
    return found


_STOP = set('what which how should would could is are the a an of for to be your our project please you do does will can it and or this that related requirement clarify must'.split())


# Positive answer checks, rather than enumerating every possible irrelevant
# sentence. These are conservative English-language heuristics, not an NLI
# or question-answering model. Unknown paraphrases may need rewording.
_POLAR = re.compile(r'^\s*(?:is|are|was|were|has|have|do|does|did|should|can|could|will|would|must)\b', re.I)
_YES_NO = re.compile(r'\s*(?:yes|no|none|not required|not needed)\s*[.!]?\s*', re.I)
_PAGE_NAMES = r'\b(?:home(?:page)?|about(?: us)?|contact(?: us)?|shop|products?|catalog(?:ue)?|cart|checkout|services?|portfolio|blog|faq|login|register|privacy policy|terms(?: and conditions)?|dashboard|gallery|menu|booking|reservations?)\b'
_OWNER = r'\b(?:client|customer|developer|agency|designer|vendor|marketing team|content team|our team|your team|both teams|we|i|my team|business owner|in[- ]house team)\b'
_PERFORMANCE = r'\b(?:concurrent users?|simultaneous users?|requests? per second|response time|latency|throughput|uptime|load testing|stress testing|load balanc(?:er|ing)|autoscal(?:ing|e)|hosting|server|cpu|ram|memory|aws|azure|gcp|cloud|vps|cdn|p95|p99|milliseconds?)\b'
_ACCEPTANCE = r'\b(?:tests?|testing|pass(?:es|ed)?|work(?:s|ing)?|function(?:s|al|ing)?|implemented|completed|accessible|accessibility|accuracy|response time|load|concurrent|bugs?|defects?|approved|verified|validation|criteria|deliverables?|requirements? met|acceptance)\b'
_DESIGN = r'\b(?:dark|light|minimal(?:ist)?|modern|responsive|mobile[- ]friendly|blue|red|green|black|white|purple|indigo|orange|yellow|pink|grey|gray|navy|teal|neutral|layout|font|typography|branding|colour|color|theme|style|palette|contrast|accessible)\b|#[0-9a-f]{6}\b'
_SECURITY = r'\b(?:https|tls|ssl|encryption|encrypted|authentication|authorization|authorisation|mfa|2fa|passwords?|access control|security|secure|owasp|rate limiting|audit logs?|role[- ]based|rbac|backups?|privacy)\b'

def relevance_issue(question, target, answer, kind):
    q = question.casefold()
    a = answer.casefold()
    polar = bool(_POLAR.search(q)) and not re.search(r'\b(?:what|which|when|how much|how long|how many)\b', q)
    if polar and _YES_NO.fullmatch(a):
        return None
    if kind in {'budget', 'deadline'}:
        return None  # specialised concrete-value checks already passed
    # Explicitly ask for a decision about the same feature, not just any feature.
    if re.search(r'\b(?:international|overseas) shipping\b', q):
        if any(name == 'international shipping' for name, _ in feature_decisions(answer)) or re.search(r'\b(?:domestic(?: shipping)? only|ship(?:ping)? (?:within|only within) (?:india|the country)|no overseas shipping)\b', a):
            return None
        return 'State whether international shipping is included or excluded (e.g. domestic shipping only).'
    if re.search(r'\b(?:online payments?|payment integration|stripe)\b', q):
        if any(name == 'online payments' for name, _ in feature_decisions(answer)) or re.search(r'\b(?:cash on delivery only|offline payments? only|no online payment|only cash on delivery)\b', a):
            return None
        return 'State the actual online payment decision (e.g. online payments are not required).'
    if kind == 'ownership':
        # A named actor can be a concise answer. Require an actor or an
        # explicit responsibility assignment, not a mention of assets alone.
        if re.search(_OWNER, a) and (re.search(r'\b(?:provide|supply|prepare|write|create|handle|responsible|deliver|share|send|manage)\b', a) or re.fullmatch(r'(?:the )?(?:client|customer|developer|agency|designer|vendor|marketing team|content team|our team|your team|both teams|we|i|my team|business owner|in[- ]house team)\s*[.!]?', a)):
            return None
        if re.search(r'\b(?:provided|supplied|prepared|written|created|handled) by\s+[\w-]+', a):
            return None
        return 'Identify who will provide the requested content or assets (e.g. the client will provide all text and images).'
    if kind == 'pages':
        names = set(re.findall(_PAGE_NAMES, a))
        if len(names) >= 2 or (names and re.search(r'\b(?:page|pages|section|sections|include|navigation)\b', a)) or re.search(r'\b(?:pages|navigation sections)\s*:\s*[^,;]+[,;]\s*\S+', a):
            return None
        return 'List the actual website pages or navigation sections (e.g. Home, Shop and Contact).'
    if re.search(r'\b(?:performance metrics?|hosting infrastructure|concurrent users?|load testing|response time|latency|throughput|uptime)\b', q):
        if re.search(_PERFORMANCE, a) and (re.search(r'\d', a) or re.search(r'\b(?:aws|azure|gcp|vps|cdn|autoscal(?:ing|e)|load balanc(?:er|ing)|load testing|stress testing|dedicated server|shared hosting|managed hosting)\b', a)):
            return None
        return 'Provide a concrete performance target or hosting decision, such as 500 concurrent users with load testing.'
    if kind == 'acceptance':
        if re.search(_ACCEPTANCE, a) and len(re.findall(r'\w+', a)) >= 3:
            return None
        return 'Specify a concrete acceptance condition or test the product must pass.'
    if kind == 'booking':
        if re.search(r'\b(?:manual(?:ly)?|automatic(?:ally)?|instant|staff approval|staff must approve|staff will approve)\b', a):
            return None
        return 'Choose automatic confirmation or manual staff approval for bookings.'
    if target.category == 'design' and re.search(_DESIGN, a):
        return None
    if re.search(r'\b(?:security|secure|authentication|privacy|encryption)\b', q) and re.search(_SECURITY, a):
        return None
    if re.search(r'\b(?:steps?|step tracking)\b', q) and re.search(r'\b(?:phone sensors?|pedometer|accelerometer|health connect|healthkit|wearable|smartwatch)\b', a):
        return None
    if feature_decisions(answer) and re.search(r'\b(?:payments?|shipping|checkout|constraints?|features?)\b', q):
        return None
    # Preserve the legacy short, meaningful custom-theme decision. Do not
    # accept arbitrary one-word replies to open-ended questions.
    if polar and target.category == 'design' and re.fullmatch(r'(?:dark|light)\s*[.!]?', a):
        return None
    # Some generic questions inherit their meaning from the linked record.
    if target.evidence and a.strip().rstrip('.') == target.evidence.casefold().strip().rstrip('.'):
        return None
    if target.category == 'budget' and len(money_values(answer)) == 1 and all(n > 0 for _, n in money_values(answer)):
        return None
    if re.search(r'\b(?:database|data storage)\b', q) and re.search(r'\b(?:postgresql|postgres|mysql|sqlite|mongodb|redis|firebase|supabase|sql server|dynamodb)\b', a):
        return None
    q_terms = set(re.findall(r'[a-z]+', q + ' ' + (target.evidence or '').casefold())) - _STOP
    a_terms = set(re.findall(r'[a-z]+', a)) - _STOP
    if q_terms & a_terms and len(a_terms) >= 2 and not a_terms <= q_terms:
        return None
    # A supported short answer to a polar question may be a real decision,
    # but a greeting or unrelated conversation is never an implicit override.
    return 'The answer does not provide a recognisable decision for this question. Rephrase it with the actual client decision and relevant details.'


def review_answer(report, question, target, answer, original_text='', validate_deadline=None, *, contextual_preflight=False):
    """Return actionable feedback. An accepted check is not client approval."""
    def result(status, reason, follow_up=None, conflicts=None):
        return AnswerReview(status=status, reason=reason, follow_up=follow_up,
                            conflicts=conflicts or [], affected_categories=list(question.risk.affected_categories) if question.risk else [])
    if is_non_decision(answer):
        return result('blocked', 'A greeting, test message or non-answer does not resolve a client decision. Enter the actual answer.', question.question)
    if PLACEHOLDER.search(answer):
        return result('blocked', 'Replace all editable placeholders with the actual client decision.', question.question)
    if UNDECIDED.search(answer):
        return result('blocked', 'The answer still expresses uncertainty. Keep the question open until the client decides.', question.question)
    kind = question_kind(question.question, target.category)
    if kind == 'budget':
        values = money_values(answer)
        if re.search(r'\b(?:previous|last|earlier) (?:project|budget)\b', answer, re.I) and not re.search(r'\b(?:current|new|this) (?:project|budget)\b', answer, re.I):
            return result('blocked', 'Give the budget for this project, not a historical example.', question.question)
        if len(values) != 1 or any(n <= 0 for _, n in values) or re.search(r'\b(?:between|approximately|around|about|roughly|estimate|estimated|range)\b|\d\s*(?:[-–]|or|to)\s*\d', answer, re.I):
            return result('blocked', 'Enter one concrete maximum budget with an amount and currency.', 'What is the actual maximum amount and currency, e.g. INR 50,000?')
        if re.search(r'\b(?:not|no)\s+(?:a\s+)?(?:maximum|budget|limit|ceiling)\b|\b(?:budget|limit|ceiling)\s+(?:is|has)\s+not\b', answer, re.I):
            return result('blocked', 'The answer does not establish a budget ceiling.', question.question)
    elif kind == 'deadline' and validate_deadline is not None:
        try:
            validate_deadline(answer)
        except ValueError as exc:
            return result('blocked', str(exc), 'What concrete future delivery date or duration has the client approved?')
    elif kind == 'pages' and re.fullmatch(r'\s*(?:yes|no|none|ok|okay|sure|[\d]+(?:\s+pages?)?)\s*[.!]?\s*', answer, re.I):
        return result('blocked', 'List the actual pages or navigation sections, not only a page count or yes/no.', question.question)

    elif kind in {'ownership','booking','acceptance'} and re.fullmatch(r'\s*(?:yes|no|none|ok|okay|sure)\s*[.!]?\s*', answer, re.I):
        # A single, unambiguous polar booking question can inherit its subject.
        # Only contextual mode may pass this exception: the AI must still
        # validate relevance/consistency with the original and prior decisions.
        # Do not relax forced-choice, multi-part, ownership or acceptance checks.
        polar_booking = (
            contextual_preflight and kind == 'booking'
            and re.fullmatch(r'\s*(?:yes|no)\s*[.!]?\s*', answer, re.I)
            and re.fullmatch(
                r'\s*(?:should|can|will|must)\s+(?:the\s+)?bookings?\s+be\s+'
                r'(?:(?:confirmed|approved)\s+(?:automatically|manually)|'
                r'(?:automatically|manually)\s+(?:confirmed|approved))\s*\??\s*',
                question.question, re.I
            )
        )
        if not polar_booking:
            return result('blocked', 'State the actual decision or acceptance criteria instead of a yes/no answer.', question.question)

    # Compare against original client wording and approved decisions, never AI paraphrases.
    records = [('Original request', original_text)] if original_text else []
    records += [('earlier requirement', r.evidence) for r in report.requirements if r.id != target.id and r.evidence and (r.status == 'Confirmed' or r.evidence_source == 'original')]
    records += [('approved clarification', h.client_answer) for h in report.clarification_history if h.approved and h.requirement_id != target.id]
    proposed = feature_decisions(answer)
    conflicts = []
    for feature, enabled in sorted(proposed):
        if (feature, not enabled) in proposed:
            conflicts.append(f'Answer contains conflicting decisions about {feature}.')
        for label, previous in records:
            if (feature, not enabled) in feature_decisions(previous):
                conflicts.append(f'{feature.capitalize()}: conflicts with an earlier client statement ({label}).')
                break
    # Explicit exact page counts are comparable; a page list alone is not.
    def exact_pages(text):
        word_counts = dict(zip('one two three four five six seven eight nine ten'.split(), range(1, 11)))
        result = set()
        for match in re.finditer(r'\bexactly\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:web\s+)?pages?\b', text, re.I):
            token = match[1].lower()
            result.add(int(token) if token.isdigit() else word_counts[token])
        return result
    page_counts = exact_pages(answer)
    if len(page_counts) > 1:
        conflicts.append('The answer specifies multiple incompatible exact page counts.')
    elif page_counts:
        for label, previous in records:
            previous_counts = exact_pages(previous)
            if len(previous_counts) == 1 and previous_counts != page_counts:
                conflicts.append(f'Exact page count differs from an earlier client statement ({label}).')
                break
    # Compare ceilings only against statements explicitly labelled maximum budget/ceiling.
    if kind == 'budget':
        values = money_values(answer)
        for label, previous in records:
            for clause in re.split(r'[!?;\n]|(?<!\d)\.(?!\d)', previous):
                if not re.search(r'\b(?:maximum (?:project )?budget|budget ceiling|spending limit)\b', clause, re.I):
                    continue
                old = money_values(clause)
                if len(old) == 1 and old != values:
                    # Ambiguous currency symbols cannot establish a definite mismatch.
                    if not any('unspecified' in c for c, _ in old | values):
                        conflicts.append(f'Budget ceiling differs from an earlier client statement ({label}).')
                        break
            if conflicts and conflicts[-1].startswith('Budget ceiling'):
                break
    if conflicts:
        return result('blocked', 'This answer changes or contradicts an earlier decision. Reconcile it with the client before approval.', 'Which decision should remain in scope? Review the earlier statement before updating.', list(dict.fromkeys(conflicts)))
    # AI mode uses a structured contextual verdict instead of keyword relevance.
    # This preliminary check never authorises a live session write.
    if contextual_preflight:
        return result('review', 'Deterministic safeguards passed; contextual verification is required.')
    issue = relevance_issue(question.question, target, answer, kind)
    if issue:
        return result('blocked', issue, question.question)
    if kind in {'budget','deadline'}:
        return result('passed', 'The recognised value-format and consistency checks passed. Human approval is still required.')
    q_terms = set(re.findall(r'[a-z]+', question.question.casefold())) - _STOP
    a_terms = set(re.findall(r'[a-z]+', answer.casefold())) - _STOP
    reason = 'No supported conflict detected. Open-ended relevance and completeness require human review.'
    if not q_terms.intersection(a_terms):
        reason = 'A recognised decision pattern was found. Verify its meaning and completeness before approval.'
    return result('review', reason, 'Does this answer fully resolve the selected question without changing another decision?')
