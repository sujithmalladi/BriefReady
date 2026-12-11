import re

from schemas import (
    ExtractionResult,
    ReviewedRequirement
)


VAGUE_PATTERN = re.compile(
    r"\b(modern|simple|quickly|asap|soon|"
    r"affordable|reasonable|user-friendly|"
    r"fast|cheap|attractive|robust|"
    r"easy to use|high quality|scalable|secure|reliable|"
    r"efficient|high accuracy|high performance)\b",
    re.IGNORECASE
)

UNCERTAIN_CONTEXT = re.compile(
    r"\b(not|never|without|no|maybe|"
    r"might|if|unless|optional|possibly|"
    r"could|depending on)\b",
    re.IGNORECASE
)

INJECTION_PATTERN = re.compile(
    r"ignore.{0,40}instructions|"
    r"system prompt|"
    r"mark.{0,40}as confirmed|"
    r"override.{0,40}rules|"
    r"reveal.{0,40}api key",
    re.IGNORECASE
)


def get_source_context(
    text: str,
    start: int,
    end: int
) -> str:

    # Obtain the surrounding sentence.
    left_boundaries = [
        match.end()
        for match in re.finditer(
            r"[.!?;\n]\s*",
            text[:start]
        )
    ]

    left = (
        left_boundaries[-1]
        if left_boundaries
        else 0
    )

    right_match = re.search(
        r"[.!?;\n]",
        text[end:]
    )

    right = (
        end + right_match.end()
        if right_match
        else len(text)
    )

    return text[left:right].strip()



# A reconstructed clause sometimes repeats the shared subject and modal
# from a list in the source. Only recover a verbatim list item when the
# same subject/modal prefix is present in the same sentence.
_SHARED_PREFIX = re.compile(
    r"^(?P<prefix>(?:[\w-]+\s+){1,6}?"
    r"(?:should be able to|must be able to|will be able to|"
    r"should be|must be|will be|can be|should|must|will|can)\s+)"
    r"(?P<tail>.+)$", re.IGNORECASE
)
_NEW_MODAL = re.compile(r"\b(?:can|could|should|must|will|would|may|might|shall|is|are|was|were|has|have)\b", re.IGNORECASE)


def _literal_pattern(text):
    """Match the same words/punctuation, allowing only whitespace changes."""
    return r"\s+".join(re.escape(part) for part in text.split())


def _unique_literal_matches(text, value):
    if not value or len(value) < 2:
        return []
    return list(re.finditer(
        r"(?<!\w)" + _literal_pattern(value) + r"(?!\w)",
        text, re.IGNORECASE
    ))


def recover_source_quote(original_text, proposed_quote):
    """Return a unique source span or None; never infer semantic equivalence.

    The caller must mark every recovered quotation Unclear. Do not fall
    back to arbitrary token overlap, edit distance, or the AI's paraphrase.
    """
    quote = proposed_quote.strip()
    if not quote or len(quote) > 500:
        return None
    # One terminal sentence period may have been added by the model.
    if quote.endswith(".") and not quote.endswith(".."):
        quote = quote[:-1].rstrip()
    matches = _unique_literal_matches(original_text, quote)
    if len(matches) == 1:
        return matches[0].span()
    if matches:
        return None  # repeated normalized evidence is ambiguous

    clause = _SHARED_PREFIX.fullmatch(quote)
    if not clause or UNCERTAIN_CONTEXT.search(quote) or INJECTION_PATTERN.search(quote):
        return None
    prefix = clause.group("prefix").strip()
    tail = clause.group("tail").strip()
    if not tail or len(tail) < 3 or re.search(r"[.!?;,\n]", tail):
        return None
    if _NEW_MODAL.search(tail):
        return None

    # Match only a unique continuation after a comma or 'and', with
    # exactly the same prefix earlier in the sentence. A second actor
    # or modal clause, a negation, or a condition blocks this recovery.
    candidates = set()
    tail_matches = _unique_literal_matches(original_text, tail)
    if len(tail_matches) != 1:
        return None
    for anchor in _unique_literal_matches(original_text, prefix):
        for match in tail_matches:
            start, end = match.span()
            if start <= anchor.end():
                continue
            between = original_text[anchor.end():start]
            if len(between) > 160 or re.search(r"[.!?;\n]", between):
                continue
            if not re.search(r"(?:,\s*|\band\s+)$", between, re.IGNORECASE):
                continue
            if _NEW_MODAL.search(between) or re.search(r"\bor\b", between, re.IGNORECASE):
                continue
            context = get_source_context(original_text, anchor.start(), end)
            if UNCERTAIN_CONTEXT.search(context) or INJECTION_PATTERN.search(context):
                continue
            # The tail must end at the list item boundary; do not recover
            # a truncated fragment of a different feature.
            remaining = original_text[end:]
            if not re.match(r"(?:\s*$|\s*[,.!?;\n]|\s+and\b)", remaining, re.IGNORECASE):
                continue
            candidates.add((start, end))
    if len(candidates) == 1:
        return next(iter(candidates))
    return None


def verify_requirements(
    original_text: str,
    extraction: ExtractionResult
) -> list[ReviewedRequirement]:

    reviewed = []

    for index, item in enumerate(
        extraction.requirements,
        start=1
    ):

        requirement_id = f"BR-{index:03d}"

        evidence = item.evidence.strip()

        start = (
            original_text.find(evidence)
            if evidence
            else -1
        )

        recovered = False
        if start == -1:
            span = recover_source_quote(original_text, evidence)
            if span is not None:
                start, end = span
                evidence = original_text[start:end]
                recovered = True

        # Reject missing or invented evidence when recovery is unsafe.
        if start == -1:

            reviewed.append(
                ReviewedRequirement(
                    id=requirement_id,
                    category=item.category,
                    requirement=(
                        "Unverified AI suggestion"
                    ),
                    status="Unclear",
                    evidence=None,
                    candidate_text=item.requirement,
                    reason=(
                        "The supporting quotation "
                        "was not found in the "
                        "original request."
                    )
                )
            )

            continue

        end = start + len(evidence)

        context = get_source_context(
            original_text,
            start,
            end
        )

        status = "Confirmed"
        reason = (
            "Exact source evidence found. "
            "No supported ambiguity rule triggered. "
            "Human review is still recommended."
        )

        # Check suspicious instructions.
        if INJECTION_PATTERN.search(context):

            status = "Unclear"
            reason = (
                "Possible instruction manipulation. "
                "Human review required."
            )

        # Repeated quotations may refer to
        # different parts of the request.
        elif original_text.count(evidence) > 1:

            status = "Unclear"
            reason = (
                "Evidence occurs multiple times. "
                "Check the intended context."
            )

        # Detect negations and conditions.
        elif UNCERTAIN_CONTEXT.search(context):

            status = "Unclear"
            reason = (
                "Potential negation, condition "
                "or uncertainty detected."
            )

        # Identify vague terminology.
        elif VAGUE_PATTERN.search(evidence):

            status = "Unclear"
            reason = (
                "Subjective or vague terminology "
                "requires clarification."
            )

        # Recovered evidence is never automatically confirmed.
        elif recovered:

            status = "Unclear"
            reason = (
                "A verbatim source phrase was recovered from a "
                "non-exact AI quotation. Human approval is required."
            )

        # Respect the AI's uncertainty.
        elif item.suggested_status == "Unclear":

            status = "Unclear"
            reason = (
                "The extraction engine identified "
                "this statement as ambiguous."
            )

        if recovered and "recovered" not in reason:
            reason += " Verbatim source phrase recovered; human approval required."

        reviewed.append(
            ReviewedRequirement(
                id=requirement_id,
                category=item.category,

                # Use original wording rather than
                # trusting a generated paraphrase.
                requirement=evidence,

                status=status,
                evidence=evidence,
                source_start=start,
                source_end=end,
                reason=reason,
                candidate_text=item.requirement
            )
        )

    return reviewed
