import re

from schemas import (
    ReviewedRequirement,
    ClientQuestion,
    ScopeReport
)

from domain_templates import get_decisions
from risk_readiness import refresh_risk_assessment


PRIORITY_ORDER = {
    "High": 1,
    "Medium": 2,
    "Low": 3
}


def normalise(text):
    return " ".join(re.findall(r"\w+", text.casefold()))


_STOP_WORDS = {
    "what", "which", "how", "should", "would", "could", "is", "are",
    "the", "a", "an", "of", "for", "to", "be", "your", "our", "project",
    "please", "you", "do", "does", "will", "can", "it", "and", "or",
    "this", "that", "related", "requirement", "clarify"
}


def similar_text(left, right):
    """Conservative lexical duplicate check, not semantic verification."""
    a, b = normalise(left), normalise(right)
    if not a or not b:
        return False
    if a == b:
        return True
    x = set(a.split()) - _STOP_WORDS
    y = set(b.split()) - _STOP_WORDS
    return (
        min(len(x), len(y)) >= 3
        and len(x & y) / len(x | y) >= 0.8
    )


def matches_decision(item, decision):

    if not item.evidence:
        return False

    # General decisions must match their own category.
    # A conditional feature mentioning budget should
    # not automatically become a budget requirement.

    if decision["match_category"]:
        return item.category == decision["category"]

    # Specific decisions use their predefined patterns.

    return bool(
        re.search(
            decision["pattern"],
            item.evidence,
            re.IGNORECASE
        )
    )


def analyse_scope(
    original_text: str,
    project_type: str,
    reviewed: list[ReviewedRequirement]
) -> ScopeReport:

    # Keep unsupported AI candidates for audit, but do not count them
    # as scope or ask the client to approve an invented requirement.
    rejected = []
    requirements = []
    seen = set()

    for item in reviewed:
        if (
            not item.evidence
            and normalise(item.requirement) == "unverified ai suggestion"
        ):
            rejected.append(item.model_copy(deep=True))
            continue

        key = (
            item.category, normalise(item.requirement),
            item.status, item.evidence, item.source_start, item.source_end
        )
        if key in seen:
            continue
        seen.add(key)
        requirements.append(item.model_copy(deep=True))

    reviewed = list(requirements)
    questions = []
    covered_ids = set()
    seen_template_questions = set()
    seen_template_keys = set()

    decisions = get_decisions(
        project_type,
        original_text
    )

    for decision in decisions:
        question_key = normalise(decision["question"])
        if (
            question_key in seen_template_questions
            or decision["key"] in seen_template_keys
        ):
            continue
        seen_template_questions.add(question_key)
        seen_template_keys.add(decision["key"])

        matched = [
            item for item in reviewed
            if matches_decision(item, decision)
        ]

        unresolved = [
            item for item in matched
            if item.status != "Confirmed"
            and item.id not in covered_ids
        ]

        if unresolved:

            target = unresolved[0]

            covered_ids.add(target.id)

        elif matched and all(
            item.status == "Confirmed"
            for item in matched
        ):

            continue

        elif matched:

            # Create an independent decision when
            # the original requirement is already
            # associated with another question.

            target = next(item for item in matched if item.status != "Confirmed").model_copy(
                update={
                    "id": f"BR-GAP-{decision['key']}",
                    "category": decision["category"],
                    "requirement": decision["label"],
                    "status": "Unclear",
                    "semantic_verification": None,
                    "reason": (
                        "This decision requires "
                        "independent clarification."
                    )
                },
                deep=True
            )

            requirements.append(target)
            covered_ids.add(target.id)

        else:

            # Check if the original request mentions
            # something the extraction engine missed.
            source_match = re.search(
                decision["pattern"],
                original_text,
                re.IGNORECASE
            )

            if source_match:

                target = ReviewedRequirement(
                    id=f"BR-GAP-{decision['key']}",
                    category=decision["category"],
                    requirement=decision["label"],
                    status="Unclear",
                    evidence=source_match.group(),
                    source_start=source_match.start(),
                    source_end=source_match.end(),
                    reason=(
                        "A potentially relevant phrase was "
                        "found but not verified as a requirement."
                    )
                )

            else:

                target = ReviewedRequirement(
                    id=f"BR-GAP-{decision['key']}",
                    category=decision["category"],
                    requirement=decision["label"],
                    status="Missing",
                    reason=(
                        "This decision was not identified "
                        "in the original request."
                    )
                )

            requirements.append(target)
            covered_ids.add(target.id)

        questions.append(
            ClientQuestion(
                id=f"Q-{decision['key']}",
                requirement_id=target.id,
                question=decision["question"],
                priority=decision["priority"],
                reason=decision["reason"],
                critical=decision["priority"] == "High"
            )
        )

    # Generate clarification questions for remaining
    # unclear items that do not match a template decision.
    for item in requirements:

        if (
            item.status in ("Unclear", "Missing")
            and item.id not in covered_ids
        ):

            question_text = (
                f"Could you clarify the requirement related to: "
                f"{item.requirement}?"
            )
            if any(normalise(q.question) == normalise(question_text) for q in questions):
                question_text = (
                    f"{question_text} (Category: {item.category}; "
                    f"reference: {item.id})"
                )

            questions.append(
                ClientQuestion(
                    id=f"Q-{item.id}",
                    requirement_id=item.id,
                    question=question_text,
                    priority="Medium",
                    reason=item.reason,
                    critical=False
                )
            )

    return build_scope_report(requirements, questions, rejected)


def build_scope_report(requirements, questions, rejected=None):
    questions = sorted(
        questions, key=lambda q: PRIORITY_ORDER[q.priority]
    )

    confirmed = sum(
        r.status == "Confirmed"
        for r in requirements
    )

    unclear = sum(
        r.status == "Unclear"
        for r in requirements
    )

    missing = sum(
        r.status == "Missing"
        for r in requirements
    )

    total = len(requirements)

    completeness = (
        round(confirmed / total * 100, 2)
        if total else 0.0
    )

    blockers = [
        q.question for q in questions
        if q.critical
    ]

    if blockers:
        readiness = "Critical clarification required"
    elif unclear or missing:
        readiness = "Further clarification required"
    elif not total:
        readiness = "Insufficient information"
    else:
        readiness = "Ready for human review"

    report = ScopeReport(
        requirements=requirements,
        questions=questions,
        rejected_suggestions=rejected or [],
        confirmed_count=confirmed,
        unclear_count=unclear,
        missing_count=missing,
        completeness_score=completeness,
        critical_blockers=blockers,
        readiness_status=readiness
    )
    return refresh_risk_assessment(report)

def merge_contextual_gaps(report, original_text, gaps):
    """Add relevant unanswered decisions without inventing source evidence."""
    updated = report.model_copy(deep=True)
    requirements = updated.requirements
    questions = updated.questions
    seen_ids = {r.id for r in requirements} | {q.id for q in questions}
    confirmed = [r for r in requirements if r.status == "Confirmed"]
    # Budget and deadline are handled by the deterministic rules. Avoid
    # a second AI-generated budget/deadline item for the same decision.
    common_categories = {r.category for r in requirements}
    accepted_decisions = []
    added = 0
    index = 1

    for gap in gaps:
        decision = gap.decision.strip()
        question = gap.question.strip()
        reason = gap.reason.strip()
        quote = gap.source_quote.strip()

        if not all((decision, question, reason, quote)):
            continue
        if quote not in original_text or len(question) > 500:
            continue
        if "unverified ai suggestion" in normalise(decision + " " + question):
            continue
        if gap.category in {"budget", "deadline"} and gap.category in common_categories:
            continue
        if any(similar_text(question, q.question) for q in questions):
            continue
        if any(similar_text(decision, r.requirement) for r in confirmed):
            continue
        if any(
            similar_text(decision, r.requirement)
            for r in requirements
            if r.status != "Confirmed"
        ):
            continue
        if any(similar_text(decision, d) for d in accepted_decisions):
            continue

        while f"BR-AI-GAP-{index:03d}" in seen_ids or f"Q-AI-GAP-{index:03d}" in seen_ids:
            index += 1
        requirement_id = f"BR-AI-GAP-{index:03d}"
        question_id = f"Q-AI-GAP-{index:03d}"
        seen_ids.update((requirement_id, question_id))
        index += 1

        # Context is not evidence that the proposed decision was requested.
        # Keep it separate, and require an approved client answer.
        requirements.append(ReviewedRequirement(
            id=requirement_id,
            category=gap.category,
            requirement=decision,
            status="Missing",
            evidence=None,
            context_quote=quote,
            reason=f"AI-identified unresolved decision: {reason} Context only: {quote}",
        ))
        questions.append(ClientQuestion(
            id=question_id,
            requirement_id=requirement_id,
            question=question,
            priority=gap.priority,
            reason=f"{reason} (AI-suggested clarification; not a confirmed requirement.)",
            critical=gap.priority == "High",
        ))
        common_categories.add(gap.category)
        accepted_decisions.append(decision)
        added += 1
        if added >= 5:
            break

    refreshed = build_scope_report(
        requirements, questions, updated.rejected_suggestions
    )
    refreshed.clarification_history = updated.clarification_history
    return refreshed
