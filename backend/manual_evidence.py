import secrets

from schemas import (
    ExtractionResult,
    RequirementCandidate,
    ManualEvidenceInput,
    ScopeReport
)

from evidence_guard import verify_requirements
from scope_radar import analyse_scope


def add_manual_evidence(
    original_text: str,
    project_type: str,
    report: ScopeReport,
    data: ManualEvidenceInput
) -> ScopeReport:

    if not data.approved:
        raise ValueError(
            "Human approval is required."
        )

    if report.clarification_history:
        raise ValueError(
            "Complete manual evidence selection "
            "before applying client clarifications."
        )

    evidence = data.evidence.strip()

    if len(evidence) < 2:
        raise ValueError(
            "Select a valid quotation."
        )

    if evidence not in original_text:
        raise ValueError(
            "The quotation was not found "
            "in the original request."
        )

    if original_text.count(evidence) != 1:
        raise ValueError(
            "The quotation appears multiple times. "
            "Select a longer, unique quotation."
        )

    extraction = ExtractionResult(
        project_name="Manual Review",
        project_type=project_type,
        requirements=[
            RequirementCandidate(
                category=data.category,
                requirement=evidence,
                evidence=evidence,
                suggested_status=(
                    "Explicit"
                    if data.status == "Confirmed"
                    else "Unclear"
                ),
                reason="Manually selected evidence."
            )
        ]
    )

    checked = verify_requirements(
        original_text,
        extraction
    )[0]

    # Remove previously generated template gaps.
    # ScopeRadar will regenerate these decisions.
    requirements = [
        item
        for item in report.requirements
        if not item.id.startswith("BR-GAP-")
    ]

    existing = next(
        (
            item for item in requirements
            if item.evidence == evidence
        ),
        None
    )

    if existing:

        if existing.status == "Confirmed":
            raise ValueError(
                "This evidence is already confirmed."
            )

        checked.id = existing.id

        requirements = [
            item for item in requirements
            if item.id != existing.id
        ]

    else:

        checked.id = (
            "BR-M-" + secrets.token_hex(6)
        )

    checked.reason = (
        "Manually selected and reviewed. "
        + checked.reason
    )

    requirements.append(checked)

    return analyse_scope(
        original_text,
        project_type,
        requirements
    )