import re
from datetime import date, datetime, timedelta, timezone
from risk_readiness import refresh_risk_assessment
from answer_review import review_answer
from schemas import AnswerReview

from schemas import (
    ScopeReport,
    ClarificationInput,
    ClarificationRecord
)


# Narrow deterministic safeguards; not semantic answer verification.
_NON_ANSWERS = {
    "idk", "idk lol", "i dont know", "i do not know", "dont know", "do not know",
    "not sure", "im not sure", "i am not sure", "unsure", "no idea", "not decided",
    "undecided", "not yet decided", "havent decided", "i havent decided",
    "to be decided", "to be confirmed", "tbd", "tbc", "unknown", "pending",
    "will decide later", "will confirm later", "ask me later", "later", "asdf",
    "asdfghjkl", "qwerty", "lol", "dunno", "no clue"
}


def _normalise(text):
    text = text.casefold().replace("'", "").replace("’", "")
    return " ".join(re.sub(r"[^\w\s]", " ", text).split())


def _is_non_answer(answer):
    normalised = _normalise(answer)
    return not normalised or normalised in _NON_ANSWERS


_MONTHS = {
    name: index
    for index, names in enumerate((
        ("january", "jan"), ("february", "feb"), ("march", "mar"),
        ("april", "apr"), ("may",), ("june", "jun"), ("july", "jul"),
        ("august", "aug"), ("september", "sep", "sept"), ("october", "oct"),
        ("november", "nov"), ("december", "dec")
    ), 1)
    for name in names
}
_MONTH_PATTERN = "(?:" + "|".join(sorted(_MONTHS, key=len, reverse=True)) + ")"


# Use a consistent India business date locally and on the overseas server.
# A fixed UTC+05:30 offset avoids adding a timezone database dependency.
_DEADLINE_TIMEZONE = timezone(timedelta(hours=5, minutes=30))
_PAST_DEADLINE = (
    "The project deadline cannot be in the past. Enter today's date, "
    "a future date or a valid delivery duration."
)
_INVALID_DEADLINE = (
    "Enter a valid delivery date or duration (for example, "
    "a future date in DD-MM-YYYY format or within 3 weeks). "
    "Leave the question unresolved if the client has not decided."
)


def _deadline_today():
    return datetime.now(_DEADLINE_TIMEZONE).date()


def _check_calendar_date(year, month, day, today):
    try:
        candidate = date(int(year), int(month), int(day))
    except ValueError:
        raise ValueError(_INVALID_DEADLINE) from None
    if candidate < today:
        raise ValueError(_PAST_DEADLINE)


def _validate_deadline(answer):
    """Check common date/duration formats and reject recognised past dates.

    This is a narrow format/chronology guard, not semantic interpretation.
    Day/month without a year is checked against the current calendar year;
    the client must specify a year for a deadline in a later year.
    """
    text = answer.casefold()
    today = _deadline_today()
    date_spans = []
    # Validate all recognised full dates, not only the first one.
    for match in re.finditer(r"\b(\d{4})([-/])(\d{1,2})\2(\d{1,2})\b", text):
        year, _, month, day = match.groups()
        _check_calendar_date(year, month, day, today)
        date_spans.append(match.span())
    for match in re.finditer(r"\b(\d{1,2})([-/])(\d{1,2})\2(\d{4})\b", text):
        day, _, month, year = match.groups()
        _check_calendar_date(year, month, day, today)
        date_spans.append(match.span())
    day_first = rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({_MONTH_PATTERN})(?:[\s,]+(\d{{4}}))?\b"
    month_first = rf"\b({_MONTH_PATTERN})\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:[\s,]+(\d{{4}}))?\b"
    for pattern, day_first_order in ((day_first, True), (month_first, False)):
        for match in re.finditer(pattern, text):
            # Do not re-interpret a month/year inside a full date.
            if any(match.start() < end and match.end() > start for start, end in date_spans):
                continue
            first, second, year = match.groups()
            day, month = (first, second) if day_first_order else (second, first)
            _check_calendar_date(year or today.year, _MONTHS[month], day, today)
            date_spans.append(match.span())

    # A month/year target is not expired until that month has ended.
    for match in re.finditer(rf"\b({_MONTH_PATTERN})\s+([1-9]\d{{3}})\b", text):
        if any(match.start() < end and match.end() > start for start, end in date_spans):
            continue
        month, year = match.groups()
        if (int(year), _MONTHS[month]) < (today.year, today.month):
            raise ValueError(_PAST_DEADLINE)
        date_spans.append(match.span())

    # Reject common explicitly past relative expressions before accepting
    # a duration such as "3 weeks" or a relative day such as "today".
    weekdays = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
    weekday_pattern = "|".join(weekdays)
    if re.search(rf"\b(?:yesterday|ago|last (?:{weekday_pattern}|week|month|year))\b", text):
        raise ValueError(_PAST_DEADLINE)
    # Interpret "this Friday" within the current Monday-Sunday week.
    for match in re.finditer(rf"\bthis ({weekday_pattern})\b", text):
        if weekdays.index(match.group(1)) < today.weekday():
            raise ValueError(_PAST_DEADLINE)
    if date_spans:
        return
    duration = r"(?<![\w.\-])(?:[1-9]\d*|one|two|three|four|five|six|seven|eight|nine|ten|a|an)\s+(?:business\s+|working\s+|calendar\s+)?(?:hours?|days?|weeks?|months?|years?)\b"
    if re.search(duration, text):
        return
    if re.search(rf"\b(?:today|tomorrow|(?:next|this) (?:{weekday_pattern}))\b", text):
        return
    raise ValueError(_INVALID_DEADLINE)


def apply_clarification(
    report: ScopeReport,
    clarification: ClarificationInput,
    *, original_text: str = "", contextual_preflight: bool = False
) -> ScopeReport:

    # Human approval is mandatory.
    if not clarification.approved:
        raise ValueError(
            "Human approval is required."
        )

    answer = clarification.answer.strip()

    if not answer:
        raise ValueError(
            "Client answer cannot be empty."
        )

    # Locate the selected question.
    question = next(
        (
            q for q in report.questions
            if q.id == clarification.question_id
        ),
        None
    )

    if question is None:
        raise ValueError(
            "Question was not found or "
            "has already been resolved."
        )

    # Locate the associated requirement.
    target = next(
        (
            r for r in report.requirements
            if r.id == question.requirement_id
        ),
        None
    )

    if target is None:
        raise ValueError(
            "Associated requirement was not found."
        )

    # Round 2 does not silently overwrite
    # already confirmed requirements.
    if target.status == "Confirmed":
        raise ValueError(
            "This requirement is already confirmed. "
            "Review it manually before changing it."
        )

    # Avoid ambiguous updates where multiple
    # questions refer to the same requirement.
    linked_questions = [
        q for q in report.questions
        if q.requirement_id == target.id
    ]

    if len(linked_questions) > 1:
        raise ValueError(
            "Multiple questions refer to this "
            "requirement. Manual review is needed."
        )

    # Reject common non-answers before copying or mutating the report.
    # Short meaningful answers (for example, "No" or "None") remain valid
    # for questions where they express a real decision.
    if _is_non_answer(answer):
        raise ValueError(
            "Enter a decided client answer. Leave the question unresolved "
            "if the client has not decided."
        )

    # AI templates are advisory only; do not approve an unfilled placeholder.
    if re.search(r"\[\s*(?:amount|currency|target date)\s*\]", answer, re.IGNORECASE):
        raise ValueError(
            "Replace all editable placeholders with the actual client decision before approval."
        )

    # Apply date/duration validation only to the fixed delivery/launch question.
    # Other deadline-related decisions may legitimately have non-date answers.
    if (
        target.category == "deadline"
        and _normalise(question.question) == "what is your expected delivery or launch date"
    ):
        _validate_deadline(answer)

    # Narrow Round 2 guard for the fixed maximum-budget question only.
    # This checks monetary format, not semantic correctness of arbitrary answers.
    if (
        target.category == "budget"
        and _normalise(question.question)
        == "what is your maximum project budget"
    ):
        currency = r"(?:\b(?:INR|USD|EUR|GBP|AUD|CAD|AED|JPY|Rs\.?|rupees?|dollars?|euros?|pounds?)\b|[₹$€£¥])"
        amount = r"\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:lakh|lakhs|crore|crores|thousand|million|k)\b)?"
        if not re.search(
            rf"(?:{currency}\s*{amount}|{amount}\s*{currency})",
            answer, re.IGNORECASE
        ):
            raise ValueError(
                "Enter the actual maximum budget with an amount and currency "
                "(for example, INR 25,000). Leave the question unresolved "
                "if the client has not decided."
            )

    assessment = review_answer(report, question, target, answer, original_text, _validate_deadline, contextual_preflight=contextual_preflight)
    if assessment.status == "blocked":
        raise ValueError(" ".join([assessment.reason, *assessment.conflicts, assessment.follow_up or ""]).strip()[:490])

    # Preserve the original report.
    updated_report = report.model_copy(
        deep=True
    )

    updated_target = next(
        r for r in updated_report.requirements
        if r.id == target.id
    )

    # Record the previous requirement state.
    history = ClarificationRecord(
        requirement_id=target.id,
        question_id=question.id,
        question=question.question,
        previous_requirement=target.requirement,
        previous_status=target.status,
        previous_evidence=target.evidence,
        previous_evidence_source=(
            target.evidence_source
        ),
        client_answer=answer,
        approved=True,
        answer_review=assessment
    )

    updated_report.clarification_history.append(
        history
    )

    # Update only the selected requirement.
    # Preserve the actual client wording.
    updated_target.requirement = answer
    updated_target.status = "Confirmed"
    updated_target.evidence = answer
    updated_target.evidence_source = "client_answer"
    # The prior AI verdict does not describe this new human decision.
    updated_target.semantic_verification = None

    # New evidence is not a span in the
    # original client request.
    updated_target.source_start = None
    updated_target.source_end = None

    updated_target.reason = (
        "Client clarification manually linked "
        "and approved by the user. "
        "Bounded answer checks applied; full semantic relevance remains subject to human review."
    )

    # Remove the resolved question.
    updated_report.questions = [
        q for q in updated_report.questions
        if q.id != question.id
    ]

    # Recalculate requirement statistics.
    confirmed = sum(
        r.status == "Confirmed"
        for r in updated_report.requirements
    )

    unclear = sum(
        r.status == "Unclear"
        for r in updated_report.requirements
    )

    missing = sum(
        r.status == "Missing"
        for r in updated_report.requirements
    )

    total = len(
        updated_report.requirements
    )

    updated_report.confirmed_count = confirmed
    updated_report.unclear_count = unclear
    updated_report.missing_count = missing

    updated_report.completeness_score = (
        round(confirmed / total * 100, 2)
        if total else 0.0
    )

    # Refresh critical blockers.
    updated_report.critical_blockers = [
        q.question
        for q in updated_report.questions
        if q.critical
    ]

    if updated_report.critical_blockers:
        updated_report.readiness_status = (
            "Critical clarification required"
        )

    elif unclear or missing:
        updated_report.readiness_status = (
            "Further clarification required"
        )

    elif not total:
        updated_report.readiness_status = (
            "Insufficient information"
        )

    else:
        updated_report.readiness_status = (
            "Ready for human review"
        )

    return refresh_risk_assessment(updated_report)


def preview_clarification(report, clarification, *, original_text=""):
    """Dry run through the exact same approval checks; never mutate the report."""
    try:
        updated = apply_clarification(report, clarification.model_copy(update={"approved": True}), original_text=original_text)
        return updated.clarification_history[-1].answer_review
    except ValueError as exc:
        question = next((q for q in report.questions if q.id == clarification.question_id), None)
        target = next((r for r in report.requirements if question and r.id == question.requirement_id), None)
        if question and target and target.status != "Confirmed" and clarification.answer.strip() and not _is_non_answer(clarification.answer):
            assessment = review_answer(report, question, target, clarification.answer.strip(), original_text, _validate_deadline)
            if assessment.status == "blocked":
                return assessment
        return AnswerReview(status="blocked", reason=str(exc), follow_up=question.question if question else None)


def apply_clarifications(report, answers, *, original_text=""):
    """All-or-nothing update; each answer is independently human-approved."""
    if not 2 <= len(answers) <= 5:
        raise ValueError("Choose between two and five answers.")
    if len({a.question_id for a in answers}) != len(answers):
        raise ValueError("Each question may appear only once in a coordinated update.")
    # apply_clarification copies the report before mutation. No intermediate
    # report is stored in the session if a later answer fails.
    updated = report
    for index, clarification in enumerate(answers, 1):
        try:
            updated = apply_clarification(updated, clarification, original_text=original_text)
        except ValueError as exc:
            raise ValueError(f"Answer {index}: {exc}"[:490]) from None
    return updated
