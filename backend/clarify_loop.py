import re
from datetime import date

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


def _valid_calendar_date(year, month, day):
    try:
        date(int(year), int(month), int(day))
        return True
    except ValueError:
        return False


def _has_deadline_format(answer):
    """Recognise common date/duration formats, not arbitrary date semantics."""
    text = answer.casefold()
    # Explicit year-first dates or Indian day-first numeric dates.
    for match in re.finditer(r"\b(\d{4})([-/])(\d{1,2})\2(\d{1,2})\b", text):
        year, _, month, day = match.groups()
        return _valid_calendar_date(year, month, day)
    for match in re.finditer(r"\b(\d{1,2})([-/])(\d{1,2})\2(\d{4})\b", text):
        day, _, month, year = match.groups()
        return _valid_calendar_date(year, month, day)
    # Day-month and month-day with optional ordinal and year. Without a
    # year, use a leap year for format checking only; do not infer a year.
    day_first = rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({_MONTH_PATTERN})(?:[\s,]+(\d{{4}}))?\b"
    month_first = rf"\b({_MONTH_PATTERN})\s+(\d{{1,2}})(?:st|nd|rd|th)?(?:[\s,]+(\d{{4}}))?\b"
    for match in re.finditer(day_first, text):
        day, month, year = match.groups()
        return _valid_calendar_date(year or 2000, _MONTHS[month], day)
    for match in re.finditer(month_first, text):
        month, day, year = match.groups()
        return _valid_calendar_date(year or 2000, _MONTHS[month], day)
    # Positive durations, including a few common spelled-out numbers.
    duration = r"(?<![\w.\-])(?:[1-9]\d*|one|two|three|four|five|six|seven|eight|nine|ten|a|an)\s+(?:business\s+|working\s+|calendar\s+)?(?:hours?|days?|weeks?|months?|years?)\b"
    if re.search(duration, text):
        return True
    # Explicit relative days or weekdays, and an explicit month/year target.
    if re.search(r"\b(?:today|tomorrow|next (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b", text):
        return True
    if re.search(rf"\b{_MONTH_PATTERN}\s+[1-9]\d{{3}}\b", text):
        return True
    return False


def apply_clarification(
    report: ScopeReport,
    clarification: ClarificationInput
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
        and not _has_deadline_format(answer)
    ):
        raise ValueError(
            "Enter a specific delivery date or duration (for example, "
            "31 January 2027 or within 3 weeks). Leave the question unresolved "
            "if the client has not decided."
        )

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
        approved=True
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

    # New evidence is not a span in the
    # original client request.
    updated_target.source_start = None
    updated_target.source_end = None

    updated_target.reason = (
        "Client clarification manually linked "
        "and approved by the user. "
        "Not automatically semantically verified."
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

    return updated_report