from schemas import (
    ExtractionResult,
    RequirementCandidate
)

from evidence_guard import verify_requirements
from scope_radar import analyse_scope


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
        for category, evidence, status in sample_items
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


print("\nBRIEFREADY - SCOPERADAR TEST")

print("\nSUMMARY")
print("Confirmed:", report.confirmed_count)
print("Unclear:", report.unclear_count)
print("Missing:", report.missing_count)
print("Completeness:", report.completeness_score, "%")
print("Readiness:", report.readiness_status)


print("\nREQUIREMENTS")

for item in report.requirements:
    print(f"{item.status}: {item.requirement}")


print("\nPRIORITISED CLIENT QUESTIONS")

for index, question in enumerate(
    report.questions,
    start=1
):
    print(
        f"{index}. [{question.priority}] "
        f"{question.question}"
    )


print("\nCRITICAL BLOCKERS")

for blocker in report.critical_blockers:
    print("-", blocker)


assert report.confirmed_count == 3
assert report.unclear_count == 3
assert report.missing_count == 4
assert report.completeness_score == 30.0

assert all(
    item.evidence is None
    for item in report.requirements
    if item.status == "Missing"
)

print("\nAll ScopeRadar assertions passed!")