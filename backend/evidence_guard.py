import re

from semantic_verifier import deterministic_verdict, verify_interpretation

from schemas import (
    ExtractionResult,
    ReviewedRequirement,
    SemanticVerification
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


# Narrow extension for mixed coordinated predicates, e.g. "The site
# should look modern, be secure and support 500 users". The shared
# subject/modal is "The site should", not "The site should be".
_MIXED_BE_PREFIX = re.compile(
    r"^(?P<prefix>(?:[\w-]+\s+){1,6}?(?:should|must|will|can))\s+"
    r"(?P<tail>be\s+.+)$", re.IGNORECASE
)
_SIMPLE_DESCRIPTOR = re.compile(
    r"(?:look|feel|appear|seem|load|run|work|perform|remain|be)\s+(.+)",
    re.IGNORECASE
)
_LIST_SEPARATOR = re.compile(r"(?:,\s*(?:and\s+)?|\s+and\s+)", re.IGNORECASE)
_RECOVERY_EXTRA_UNCERTAINTY = re.compile(r"\b(?:may|would|or|except|only if)\b", re.IGNORECASE)


def _normalised_quote(text):
    return " ".join(text.casefold().split()).removesuffix(".").strip()


def _recover_mixed_predicate(original_text, quote):
    """Recover an exact be + vague descriptor from a simple coordinated list.

    This is deliberately not a general parser: intervening items must be
    simple descriptor predicates, not arbitrary clauses with new actors.
    All recovered items still require human approval.
    """
    clause = _MIXED_BE_PREFIX.fullmatch(quote)
    if not clause or UNCERTAIN_CONTEXT.search(quote) or INJECTION_PATTERN.search(quote):
        return None
    prefix = clause.group("prefix")
    tail = clause.group("tail")
    descriptor = " ".join(tail.split()[1:])
    if not VAGUE_PATTERN.fullmatch(descriptor):
        return None
    tails = _unique_literal_matches(original_text, tail)
    if len(tails) != 1:
        return None
    start, end = tails[0].span()
    candidates = set()
    for anchor in _unique_literal_matches(original_text, prefix):
        if start <= anchor.end():
            continue
        between = original_text[anchor.end():start]
        if len(between) > 160 or re.search(r"[.!?;\n]", between):
            continue
        # Require a comma or conjunction immediately before the recovered
        # predicate, with only simple, known descriptor predicates before it.
        separator = re.search(r"(?:,\s*(?:and\s+)?|\s+and\s+)$", between, re.IGNORECASE)
        if not separator:
            continue
        preceding = between[:separator.start()].strip()
        predicates = _LIST_SEPARATOR.split(preceding)
        if not predicates or any(
            not (match := _SIMPLE_DESCRIPTOR.fullmatch(" ".join(part.split())))
            or not VAGUE_PATTERN.fullmatch(match.group(1))
            for part in predicates
        ):
            continue
        context = get_source_context(original_text, anchor.start(), end)
        if (UNCERTAIN_CONTEXT.search(context) or INJECTION_PATTERN.search(context)
                or _RECOVERY_EXTRA_UNCERTAINTY.search(context)):
            continue
        # Avoid embedded subjects or a different actor earlier in the clause.
        if not re.match(r"^(?:(?:the|a|an)\s+)?" + _literal_pattern(prefix) + r"(?!\w)", context, re.IGNORECASE):
            continue
        if not re.match(r"(?:\s*$|\s*[,.!?;\n]|\s+and\b)", original_text[end:], re.IGNORECASE):
            continue
        candidates.add((start, end))
    return next(iter(candidates)) if len(candidates) == 1 else None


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
        return _recover_mixed_predicate(original_text, quote)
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
    if candidates:
        return None
    return _recover_mixed_predicate(original_text, quote)



# These rules repair a missing shared subject/modal, not arbitrary paraphrases.
# Require a unique, exact, complete predicate in a simple affirmative sentence.
# The small role/action vocabulary is intentionally conservative.
_CONTEXT_ACTOR = r"(?:the )?(?:staff|employees|users|customers|patients|administrators|managers|doctors|members|visitors)"
_CONTEXT_MODAL = r"(?:can|must|should|will)"
_CONTEXT_CLAUSE = re.compile(
    rf"(?P<actor>{_CONTEXT_ACTOR}) (?P<modal>{_CONTEXT_MODAL}) (?P<predicate>[a-z][a-z ]{{1,119}})"
)
_CONTEXT_EXTRA_UNCERTAINTY = re.compile(
    r"\b(?:may|would|or|except|only|until|when|provided|assuming|pending|subject to|"
    r"after|before|rather than|instead|proposed|example|hypothetical|possible|"
    r"required|mandatory|prohibited|forbidden|cannot|unable|avoid|disable)\b"
)
_BOOKING_EQUIVALENTS = frozenset({"book tables", "reserve tables", "make table reservations"})
_MENU_ACTIONS = frozenset({"browse the menu", "view the menu", "read the menu"})


def _contextual_partial_entailment(original_text, start, end, evidence, candidate, context):
    """Return a narrow deterministic proof or None (normal verification).

    The quotation remains verbatim and atomic. Do not use an unrelated
    sentence, a fuzzy lexical match, or NLI confidence to force acceptance.
    Called only after the original quote/status safeguards have passed.
    """
    if len(context) > 240 or len(candidate) > 240:
        return None
    # Only one occurrence, including case/whitespace variants, at word boundaries.
    matches = _unique_literal_matches(original_text, evidence)
    if len(matches) != 1 or matches[0].span() != (start, end):
        return None
    if original_text.count(context) != 1:
        return None
    context_start = original_text.index(context)
    if not (context_start <= start < end <= context_start + len(context)):
        return None
    # Avoid interpreting text after a semicolon, heading or embedded quotation
    # as a fresh unconditional assertion.
    preceding = original_text[:context_start].rstrip()
    if preceding and preceding[-1] not in ".!?":
        return None
    sentence = _normalised_quote(context)
    claim = _normalised_quote(candidate)
    quote = _normalised_quote(evidence)
    if (_CONTEXT_EXTRA_UNCERTAINTY.search(sentence)
            or _CONTEXT_EXTRA_UNCERTAINTY.search(claim)
            or UNCERTAIN_CONTEXT.search(context) or UNCERTAIN_CONTEXT.search(candidate)
            or INJECTION_PATTERN.search(context) or INJECTION_PATTERN.search(candidate)
            or VAGUE_PATTERN.search(context) or VAGUE_PATTERN.search(candidate)):
        return None
    # Never bypass atomic quantity, currency, modality or exact-match rules.
    if deterministic_verdict(evidence, candidate) is not None:
        return None
    source_clause = _CONTEXT_CLAUSE.fullmatch(sentence)
    claim_clause = _CONTEXT_CLAUSE.fullmatch(claim)
    if not source_clause or not claim_clause:
        return None
    if any(source_clause[k] != claim_clause[k] for k in ("actor", "modal")):
        return None
    predicate = source_clause["predicate"]
    target = claim_clause["predicate"]
    # Require the original exact predicate, not a selected object or substring.
    if predicate == target == quote and " and " not in predicate:
        return SemanticVerification(
            verdict="entailed", method="rules",
            reason="The complete original sentence explicitly supplies the same actor and modal as the exact quoted predicate."
        )
    # Shared subject/modal for a simple booking action or a narrowly
    # defined two-action coordination. Both conjuncts must be recognizable.
    parts = predicate.split(" and ")
    booking_is_complete = predicate == quote or (
        len(parts) == 2 and parts[0] in _MENU_ACTIONS and parts[1] == quote
    )
    if (booking_is_complete and quote in _BOOKING_EQUIVALENTS
            and target in _BOOKING_EQUIVALENTS):
        return SemanticVerification(
            verdict="entailed", method="rules",
            reason="The original sentence supplies the same actor and modal; the quoted booking action and the interpretation use an allowed equivalent table-booking phrase."
        )
    return None


def verify_requirements(
    original_text: str,
    extraction: ExtractionResult,
    *,
    use_nli: bool = True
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
                    semantic_verification=verify_interpretation("", item.requirement, use_nli=False),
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

        # The semantic result can only downgrade, never bypass the existing
        # quote, ambiguity, recovery or injection safeguards.
        premise = evidence
        # The atomic evidence remains the exact source span. For a recovered
        # mixed predicate, the complete original sentence supplies its shared
        # subject and modal to NLI. Never bypass atomic quantity/currency rules,
        # and never use the wider sentence for a different AI interpretation.
        if (recovered and _normalised_quote(item.evidence) == _normalised_quote(item.requirement)
                and evidence.lower().startswith("be ")
                and _recover_mixed_predicate(original_text, _normalised_quote(item.evidence)) == (start, end)
                and deterministic_verdict(evidence, item.requirement) is None):
            premise = context
            reason += " Semantic interpretation uses the containing original sentence for its shared subject and modal."
        semantic = None
        if status == "Confirmed" and item.category == "functional" and not recovered:
            semantic = _contextual_partial_entailment(
                original_text, start, end, evidence, item.requirement, context
            )
            if semantic is not None:
                reason += " Semantic review: " + semantic.reason
        if semantic is None:
            semantic = verify_interpretation(premise, item.requirement,
                                             use_nli=use_nli and not bool(INJECTION_PATTERN.search(context)))
        if semantic.verdict != "entailed":
            status = "Unclear"
            reason += " Semantic review: " + semantic.reason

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
                candidate_text=item.requirement,
                semantic_verification=semantic
            )
        )

    return reviewed
