"""Offline regression tests for the targeted Round 2 corrections.
Run in backend: python -m unittest -v test_round2_corrections
No live provider requests are made.
"""
import os
import unittest
from datetime import date
from unittest.mock import patch

import decision_assist as d
from clarify_loop import apply_clarification
from schemas import ScopeReport, ReviewedRequirement, ClientQuestion, ClarificationInput

BUDGET = "What is your maximum project budget?"
DEADLINE = "What is your expected delivery or launch date?"
REQUEST = "Build a portfolio website with a contact form and project gallery."


def make_report(category, question):
    return ScopeReport(
        requirements=[ReviewedRequirement(id="R1", category=category,
            requirement="Unresolved decision", status="Missing", reason="Missing")],
        questions=[ClientQuestion(id="Q1", requirement_id="R1", question=question,
            priority="High", reason="Clarification needed", critical=True)],
        confirmed_count=0, unclear_count=0, missing_count=1, completeness_score=0.0,
        critical_blockers=[question], readiness_status="Critical clarification required"
    )


def approve(report, answer, approved=True):
    return apply_clarification(report, ClarificationInput(
        question_id="Q1", answer=answer, approved=approved))


class Round2CorrectionsTests(unittest.TestCase):
    def setUp(self):
        # Fix the business date so date tests remain reproducible in future years.
        clock = patch("clarify_loop._deadline_today", return_value=date(2026, 12, 13))
        clock.start()
        self.addCleanup(clock.stop)

    def assert_rejected(self, category, question, answer):
        report = make_report(category, question)
        before = report.model_dump()
        with self.assertRaises(ValueError):
            approve(report, answer)
        self.assertEqual(report.model_dump(), before)

    def test_budget_templates_do_not_call_provider(self):
        with patch.object(d, "generate_structured") as generate:
            result = d.generate_answer_suggestions(REQUEST, BUDGET)
            generate.assert_not_called()
        self.assertIn("predefined", result.explanation.lower())
        self.assertEqual(len(result.options), 2)
        for opt in result.options:
            self.assertIn("[amount]", opt.description)
            self.assertIn("[currency]", opt.description)
            self.assertEqual(opt.description, opt.suggested_answer)
            self.assertNotRegex(opt.description, r"\d")
        self.assertNotEqual(result.options[0].description, result.options[1].description)

    def test_other_questions_still_use_ai(self):
        mock_result = d.GeneratedSuggestionResult(explanation="Choose a design approach.", options=[
            d.GeneratedAnswerOption(title="Minimal", description="Use a minimal layout.", advantage="Simple", tradeoff="Less decoration"),
            d.GeneratedAnswerOption(title="Visual", description="Use a visual layout.", advantage="Expressive", tradeoff="More design work")])
        with patch.object(d, "generate_structured", return_value=mock_result) as generate:
            result = d.generate_answer_suggestions(REQUEST, "Which design style do you prefer?")
            generate.assert_called_once()
        self.assertEqual(len(result.options), 2)

    def test_unfilled_budget_placeholders_rejected(self):
        for answer in ("[amount] [currency]", "INR 25000 with [amount] still undecided", "25000"):
            with self.subTest(answer=answer):
                self.assert_rejected("budget", BUDGET, answer)

    def test_valid_budget_approval_preserves_audit(self):
        report = make_report("budget", BUDGET)
        answer = "My maximum project budget is INR 25,000."
        updated = approve(report, answer)
        self.assertEqual(updated.requirements[0].status, "Confirmed")
        self.assertEqual(updated.requirements[0].evidence, answer)
        self.assertEqual(updated.requirements[0].evidence_source, "client_answer")
        self.assertEqual(updated.clarification_history[0].client_answer, answer)
        self.assertEqual(updated.completeness_score, 100.0)
        self.assertFalse(updated.questions)
        self.assertFalse(updated.critical_blockers)
        self.assertEqual(report.requirements[0].status, "Missing")

    def test_deadline_non_answers_rejected(self):
        for answer in ("idk lol", "IDK, LOL!", "not sure", "asap", "asdf", "[target date]", "soon", "25000", "0 weeks"):
            with self.subTest(answer=answer):
                self.assert_rejected("deadline", DEADLINE, answer)

    def test_invalid_calendar_dates_rejected(self):
        for answer in ("31 February 2027", "2027-02-29", "31/04/2027", "January 32, 2027"):
            with self.subTest(answer=answer):
                self.assert_rejected("deadline", DEADLINE, answer)

    def test_valid_deadline_formats_accepted(self):
        for answer in ("31 January 2027", "January 31, 2027", "31/01/2027", "2027-01-31", "within 3 weeks", "in two working days", "next Friday", "March 2027"):
            with self.subTest(answer=answer):
                result = approve(make_report("deadline", DEADLINE), answer)
                self.assertEqual(result.requirements[0].status, "Confirmed")
                self.assertEqual(result.completeness_score, 100.0)

    def test_past_explicit_deadline_dates_rejected(self):
        for answer in ("11-12-2026", "11/12/2026", "2026-12-11",
                       "2026/12/11", "11 December 2026", "December 11, 2026",
                       "Deliver by 12th December 2026"):
            with self.subTest(answer=answer):
                report = make_report("deadline", DEADLINE)
                before = report.model_dump()
                with self.assertRaisesRegex(ValueError, "cannot be in the past"):
                    approve(report, answer)
                self.assertEqual(report.model_dump(), before)

    def test_today_and_future_deadlines_accepted(self):
        for answer in ("13-12-2026", "2026-12-13", "13 December 2026",
                       "14-12-2026", "31 December 2026", "today", "tomorrow"):
            with self.subTest(answer=answer):
                result = approve(make_report("deadline", DEADLINE), answer)
                self.assertEqual(result.requirements[0].status, "Confirmed")
                self.assertEqual(result.completeness_score, 100.0)

    def test_past_month_year_rejected_current_month_allowed(self):
        for answer in ("November 2026", "December 2025"):
            with self.subTest(answer=answer):
                self.assert_rejected("deadline", DEADLINE, answer)
        for answer in ("December 2026", "January 2027"):
            with self.subTest(answer=answer):
                self.assertEqual(approve(make_report("deadline", DEADLINE), answer).confirmed_count, 1)

    def test_yearless_date_uses_current_year(self):
        self.assert_rejected("deadline", DEADLINE, "11 December")
        self.assert_rejected("deadline", DEADLINE, "15 January")
        for answer in ("13 December", "December 31", "15 January 2027"):
            with self.subTest(answer=answer):
                self.assertEqual(approve(make_report("deadline", DEADLINE), answer).confirmed_count, 1)

    def test_past_relative_deadlines_rejected(self):
        for answer in ("yesterday", "3 weeks ago", "last Friday", "this Friday", "last month"):
            with self.subTest(answer=answer):
                self.assert_rejected("deadline", DEADLINE, answer)
        for answer in ("next Friday", "this Sunday", "within 3 weeks"):
            with self.subTest(answer=answer):
                self.assertEqual(approve(make_report("deadline", DEADLINE), answer).confirmed_count, 1)

    def test_past_date_cannot_be_hidden_by_future_date_or_duration(self):
        for answer in ("31 December 2026 or 11 December 2026",
                       "Within 3 weeks, by 11-12-2026",
                       "31 December 2026 or 31 February 2027"):
            with self.subTest(answer=answer):
                self.assert_rejected("deadline", DEADLINE, answer)

    def test_common_non_answers_rejected_for_other_questions(self):
        for answer in ("I don't know", "TBD", "not decided", "???", "qwerty"):
            with self.subTest(answer=answer):
                self.assert_rejected("design", "What design style do you prefer?", answer)

    def test_meaningful_short_answers_not_rejected(self):
        for answer in ("No", "None", "Dark"):
            with self.subTest(answer=answer):
                result = approve(make_report("design", "Do you need a custom theme?"), answer)
                self.assertEqual(result.requirements[0].status, "Confirmed")
        result = approve(make_report("deadline", "Is the launch date flexible?"), "Yes")
        self.assertEqual(result.requirements[0].status, "Confirmed")

    def test_human_approval_remains_mandatory(self):
        report = make_report("deadline", DEADLINE)
        with self.assertRaises(ValueError):
            approve(report, "31 January 2027", approved=False)
        self.assertEqual(report.completeness_score, 0.0)

    def test_decision_assistance_fallback_order(self):
        expected = d.GeneratedSuggestionResult(explanation="Test", options=[])
        with patch.dict(os.environ, {"AI_PRIMARY_PROVIDER": "groq"}), \
             patch.object(d, "generate_with_groq", side_effect=RuntimeError("Simulated outage")) as groq, \
             patch.object(d, "generate_with_gemini", return_value=expected) as gemini:
            result = d.generate_structured("test", {}, d.GeneratedSuggestionResult)
            groq.assert_called_once()
            gemini.assert_called_once()
            self.assertIs(result, expected)

    def test_both_decision_providers_fail_gracefully(self):
        with patch.dict(os.environ, {"AI_PRIMARY_PROVIDER": "groq"}), \
             patch.object(d, "generate_with_groq", side_effect=RuntimeError("Simulated outage")), \
             patch.object(d, "generate_with_gemini", side_effect=RuntimeError("Simulated outage")):
            with self.assertRaisesRegex(RuntimeError, "manual clarification"):
                d.generate_structured("test", {}, d.GeneratedSuggestionResult)


if __name__ == "__main__":
    unittest.main()
