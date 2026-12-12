import re

from schemas import (
    ScopeReport,
    ClarificationInput,
    ClarificationRecord
)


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

    # Narrow Round 2 guard for the fixed maximum-budget question only.
    # This checks monetary format, not semantic correctness of arbitrary answers.
    if (
        target.category == "budget"
        and question.question.strip().casefold().rstrip("?")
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