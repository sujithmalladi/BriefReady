import re

from schemas import (
    ExtractionResult,
    RequirementCandidate
)

from evidence_guard import VAGUE_PATTERN


def manual_extraction(
    request_text: str
) -> ExtractionResult:

    is_website = bool(
        re.search(
            r"\b(website|web app|web application)\b",
            request_text,
            re.IGNORECASE
        )
    )

    candidates = []

    for match in VAGUE_PATTERN.finditer(request_text):

        candidates.append(
            RequirementCandidate(
                category="other",
                requirement=match.group(),
                evidence=match.group(),
                suggested_status="Unclear",
                reason=(
                    "Rule-based ambiguity detection. "
                    "Manual review required."
                )
            )
        )

    return ExtractionResult(
        project_name=(
            "Website Project"
            if is_website
            else "Untitled Project"
        ),
        project_type=(
            "website"
            if is_website
            else "unknown"
        ),
        requirements=candidates
    )