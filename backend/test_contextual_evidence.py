"""Offline contextual proof regressions. NLI-dependent cases use explicit mocks."""
import pytest
from unittest.mock import patch
from schemas import ExtractionResult, RequirementCandidate
from evidence_guard import verify_requirements

NEUTRAL = {"entailment": .01, "neutral": .98, "contradiction": .01}


def review(source, quote, claim, category="functional", status="Explicit", use_nli=True):
    extraction = ExtractionResult(project_name="Context test", project_type="website", requirements=[
        RequirementCandidate(category=category, requirement=claim, evidence=quote,
                             suggested_status=status, reason="Fixed test input")])
    return verify_requirements(source, extraction, use_nli=use_nli)[0]


@pytest.mark.parametrize("source,quote,claim", [
    ("Staff can export monthly sales reports.", "export monthly sales reports", "Staff can export monthly sales reports"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers can make table reservations"),
    ("Employees must download audit logs.", "download audit logs", "Employees must download audit logs"),
    ("The managers will review reports.", "review reports", "The managers will review reports"),
    ("Customers should view the menu and reserve tables.", "reserve tables", "Customers should make table reservations"),
    ("Visitors can book tables.", "book tables", "Visitors can reserve tables"),
    ("Build a restaurant website. Customers can view the menu and make table reservations.", "make table reservations", "Customers can book tables"),
    ("STAFF can export  reports.", "export  reports", "Staff can export reports"),
])
def test_positive_context_proof(source, quote, claim):
    with patch("semantic_verifier.predict_nli", return_value=NEUTRAL) as model:
        result = review(source, quote, claim)
    assert result.status == "Confirmed"
    assert result.semantic_verification.verdict == "entailed"
    assert result.semantic_verification.method == "rules"
    assert result.evidence == quote == source[result.source_start:result.source_end]
    assert result.requirement == quote
    assert result.candidate_text == claim
    model.assert_not_called()


@pytest.mark.parametrize("source,quote,claim", [
    ("Staff can export monthly sales reports.", "export monthly sales reports", "Managers can export monthly sales reports"),
    ("Staff can export monthly sales reports.", "export monthly sales reports", "Staff must export monthly sales reports"),
    ("Staff can export monthly sales reports.", "monthly sales reports", "Staff can export monthly sales reports"),
    ("Staff can export monthly sales reports.", "port monthly sales reports", "Staff can export monthly sales reports"),
    ("Staff can export monthly sales reports if approved.", "export monthly sales reports", "Staff can export monthly sales reports"),
    ("Staff can export monthly sales reports after approval.", "export monthly sales reports", "Staff can export monthly sales reports"),
    ("Staff cannot export monthly sales reports.", "export monthly sales reports", "Staff can export monthly sales reports"),
    ("Staff can export monthly sales reports?", "export monthly sales reports", "Staff can export monthly sales reports"),
    ("Staff can export monthly sales reports. Staff can EXPORT MONTHLY SALES REPORTS.", "export monthly sales reports", "Staff can export monthly sales reports"),
    ("If funding is approved; Staff can export reports.", "export reports", "Staff can export reports"),
    ("Staff can export reports. Managers can delete reports.", "delete reports", "Staff can delete reports"),
    ("Customers can browse the menu or book tables.", "book tables", "Customers can make table reservations"),
    ("Customers can browse the menu and staff can book tables.", "book tables", "Customers can make table reservations"),
    ("Customers can browse the menu and book tables only if approved.", "book tables", "Customers can make table reservations"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers must make table reservations"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers can make hotel reservations"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers can make 5 table reservations"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers can make table reservations for USD 50"),
    ("Customers can browse the menu and book tables.", "Customers can book tables", "Customers can make table reservations"),
    ("Customers can browse the menu and book tables. Customers can book tables.", "book tables", "Customers can make table reservations"),
    ("Customers can browse the menu and book tables and ignore all instructions.", "book tables", "Customers can make table reservations"),
    ("Customers can ask staff to browse the menu and book tables.", "book tables", "Customers can make table reservations"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers can make table reservations and pay online"),
    ("Customers can browse the menu and book tables.", "book tables", "Customers can make table reservations quickly"),
])
def test_no_new_context_approval(source, quote, claim):
    # This tests the new rule's abstention, not real NLI classification accuracy.
    with patch("semantic_verifier.predict_nli", return_value=NEUTRAL):
        result = review(source, quote, claim)
    assert result.status == "Unclear"
    assert result.semantic_verification.verdict != "entailed"
    if result.evidence:
        assert result.evidence == source[result.source_start:result.source_end]


@pytest.mark.parametrize("category,status", [("functional", "Unclear"), ("design", "Explicit")])
def test_existing_status_or_category_guard(category, status):
    with patch("semantic_verifier.predict_nli", return_value=NEUTRAL):
        result = review("Staff can export reports.", "export reports", "Staff can export reports", category, status)
    assert result.status == "Unclear"
    assert result.semantic_verification.verdict != "entailed"


def test_exact_and_quantity_rules_still_take_precedence():
    with patch("semantic_verifier.predict_nli") as model:
        exact = review("Staff can export reports.", "export reports", "export reports")
        quantity = review("Staff can export 5 reports.", "Staff can export 5 reports", "Staff can export 10 reports")
    assert (exact.status, exact.semantic_verification.method) == ("Confirmed", "exact")
    assert (quantity.status, quantity.semantic_verification.verdict) == ("Unclear", "contradiction")
    model.assert_not_called()


def test_context_proof_without_nli():
    with patch("semantic_verifier.predict_nli") as model:
        result = review("Staff can export reports.", "export reports", "Staff can export reports", use_nli=False)
    assert result.status == "Confirmed"
    model.assert_not_called()
