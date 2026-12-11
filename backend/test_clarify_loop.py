from schemas import (
    ExtractionResult,
    RequirementCandidate,
    ClarificationInput
)

from evidence_guard import verify_requirements
from scope_radar import analyse_scope
from clarify_loop import apply_clarification


original = (
    "Build a modern restaurant website. "
    "Customers should be able to view the menu "
    "and book tables. I need it quickly and "
    "within a reasonable budget."
)


sample_items = [
    ("scope", "restaurant website", "Explicit"),
    ("functional", "view the menu", "Explicit"),
    ("functional", "book tables", "Explicit"),
    ("design", "modern", "Unclear"),
    ("deadline", "quickly", "Unclear"),
    ("budget", "reasonable budget", "Unclear")
]


extraction = ExtractionResult(
    project_name="Restaurant Website",
    project_type="website",
    requirements=[
        RequirementCandidate(
            category=category,
            requirement=evidence,
            evidence=evidence,
            suggested_status=status,
            reason="Synthetic test case"
        )
        for category, evidence, status
        in sample_items
    ]
)


reviewed = verify_requirements(
    original,
    extraction
)


report = analyse_scope(
    original,
    extraction.project_type,
    reviewed
)


print("\nBRIEFREADY - CLARIFYLOOP TEST")

print("\nBEFORE CLARIFICATION")
print("Confirmed:", report.confirmed_count)
print("Unclear:", report.unclear_count)
print("Missing:", report.missing_count)
print("Completeness:", report.completeness_score)


# Test 1: Human-approved budget update.

clarification = ClarificationInput(
    question_id="Q-budget",
    answer="My maximum budget is INR 25,000.",
    approved=True
)


updated = apply_clarification(
    report,
    clarification
)


print("\nAFTER CLARIFICATION")
print("Confirmed:", updated.confirmed_count)
print("Unclear:", updated.unclear_count)
print("Missing:", updated.missing_count)
print("Completeness:", updated.completeness_score)


assert updated.confirmed_count == 4
assert updated.unclear_count == 2
assert updated.missing_count == 4
assert updated.completeness_score == 40.0

assert len(updated.clarification_history) == 1

assert not any(
    q.id == "Q-budget"
    for q in updated.questions
)

# Original report must remain unchanged.
assert report.confirmed_count == 3
assert report.completeness_score == 30.0

print("\nTest 1: Approved update - PASS")


# Test 2: Reject unapproved updates.

try:

    apply_clarification(
        updated,
        ClarificationInput(
            question_id="Q-deadline",
            answer="20 December 2026",
            approved=False
        )
    )

except ValueError:

    print("Test 2: Unapproved update rejected - PASS")

else:

    raise AssertionError(
        "Unapproved update was accepted."
    )


# Test 3: Reject already resolved questions.

try:

    apply_clarification(
        updated,
        ClarificationInput(
            question_id="Q-budget",
            answer="My new budget is INR 15,000.",
            approved=True
        )
    )

except ValueError:

    print("Test 3: Resolved question rejected - PASS")

else:

    raise AssertionError(
        "Resolved question was overwritten."
    )


# Test 4: Resolve a missing decision.

updated_again = apply_clarification(
    updated,
    ClarificationInput(
        question_id="Q-booking_approval",
        answer=(
            "Restaurant staff must manually "
            "approve table bookings."
        ),
        approved=True
    )
)

assert updated_again.confirmed_count == 5
assert updated_again.missing_count == 3
assert updated_again.completeness_score == 50.0
assert len(updated_again.clarification_history) == 2

print("Test 4: Missing decision resolved - PASS")


print("\nCLARIFICATION HISTORY")

for record in updated_again.clarification_history:

    print(
        record.model_dump_json(
            indent=2
        )
    )


print("\nAll ClarifyLoop tests passed!")