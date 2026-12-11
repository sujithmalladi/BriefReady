"""Offline regression tests for the Phase 13E ScopeRadar integration."""
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from schemas import ReviewedRequirement, ClarificationInput
from scope_radar import analyse_scope, merge_contextual_gaps
from clarify_loop import apply_clarification


TEXT = "Build a fitness mobile application with daily step monitoring."


def requirement(id="BR-001", category="functional", text="daily step monitoring",
                status="Confirmed", evidence="daily step monitoring"):
    return ReviewedRequirement(
        id=id, category=category, requirement=text, status=status,
        evidence=evidence, reason="Test fixture"
    )


def gap(decision="Step tracking method",
        question="How should daily steps be tracked?",
        quote="daily step monitoring", category="functional", priority="High"):
    return SimpleNamespace(
        decision=decision, question=question, source_quote=quote,
        category=category, priority=priority, reason="Implementation decision"
    )


BUDGET = {
    "key": "budget", "category": "budget", "match_category": True,
    "pattern": r"budget", "label": "Maximum budget",
    "question": "What is your maximum project budget?",
    "priority": "High", "reason": "Cost planning"
}


class ContextualScopeTests(unittest.TestCase):

    def base(self, items=None, decisions=None):
        with patch("scope_radar.get_decisions", return_value=decisions or []):
            return analyse_scope(
                TEXT, "mobile_app",
                [requirement()] if items is None else items
            )

    def test_context_is_not_evidence(self):
        base = self.base()
        result = merge_contextual_gaps(base, TEXT, [gap()])
        self.assertEqual(len(base.requirements), 1)
        self.assertEqual(result.confirmed_count, 1)
        self.assertEqual(result.missing_count, 1)
        item = result.requirements[-1]
        self.assertEqual(item.status, "Missing")
        self.assertIsNone(item.evidence)
        self.assertIsNone(item.source_start)
        self.assertEqual(item.context_quote, "daily step monitoring")
        self.assertEqual(result.completeness_score, 50)
        self.assertEqual(result.questions[0].requirement_id, item.id)
        self.assertEqual(result.critical_blockers, [result.questions[0].question])

    def test_invalid_quote_rejected(self):
        result = merge_contextual_gaps(self.base(), TEXT, [
            gap(quote="smartwatch integration")
        ])
        self.assertEqual(result.questions, [])

    def test_duplicate_contextual_questions(self):
        result = merge_contextual_gaps(self.base(), TEXT, [
            gap(), gap(question="How should daily steps be tracked ?")
        ])
        self.assertEqual(len(result.questions), 1)

    def test_budget_not_duplicated(self):
        base = self.base(decisions=[BUDGET])
        result = merge_contextual_gaps(base, TEXT, [
            gap(decision="Spending limit", category="budget",
                question="What amount can the client spend?")
        ])
        self.assertEqual(len(result.questions), 1)
        self.assertEqual(result.questions[0].id, "Q-budget")

    def test_confirmed_exact_decision_not_repeated(self):
        result = merge_contextual_gaps(self.base(), TEXT, [
            gap(decision="daily step monitoring")
        ])
        self.assertEqual(result.questions, [])

    def test_unverified_candidate_quarantined(self):
        rejected = requirement(
            id="BR-002", text="Unverified AI suggestion",
            status="Unclear", evidence=None
        )
        rejected.candidate_text = "Invented feature"
        base = self.base([requirement(), rejected])
        self.assertEqual(len(base.requirements), 1)
        self.assertEqual(len(base.rejected_suggestions), 1)
        self.assertEqual(base.questions, [])
        self.assertEqual(base.rejected_suggestions[0].candidate_text,
                         "Invented feature")

    def test_exact_duplicate_requirement_and_template(self):
        base = self.base(
            [requirement(), requirement(id="BR-002")],
            [BUDGET, dict(BUDGET)]
        )
        self.assertEqual(len(base.questions), 1)
        self.assertEqual(base.confirmed_count, 1)
        self.assertEqual(base.missing_count, 1)

    def test_approval_updates_only_linked_item(self):
        report = merge_contextual_gaps(self.base(), TEXT, [gap()])
        q = report.questions[0]
        with self.assertRaises(ValueError):
            apply_clarification(report, ClarificationInput(
                question_id=q.id, answer="Use phone sensors.", approved=False
            ))
        updated = apply_clarification(report, ClarificationInput(
            question_id=q.id, answer="Use phone sensors.", approved=True
        ))
        self.assertEqual(updated.questions, [])
        self.assertEqual(updated.confirmed_count, 2)
        self.assertEqual(updated.completeness_score, 100)
        self.assertEqual(updated.requirements[0].requirement,
                         "daily step monitoring")
        self.assertEqual(updated.requirements[-1].evidence_source, "client_answer")
        self.assertEqual(len(updated.clarification_history), 1)
        with self.assertRaises(ValueError):
            apply_clarification(updated, ClarificationInput(
                question_id=q.id, answer="Use another method.", approved=True
            ))

    def test_maximum_five_unique_mappings(self):
        result = merge_contextual_gaps(self.base(), TEXT, [
            gap(decision=f"Decision {i}", question=f"Specify choice number {i}?")
            for i in range(8)
        ])
        self.assertEqual(len(result.questions), 5)
        self.assertEqual(len({q.id for q in result.questions}), 5)
        self.assertEqual(len({q.requirement_id for q in result.questions}), 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
