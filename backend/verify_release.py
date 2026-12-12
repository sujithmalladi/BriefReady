import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app
from schemas import ExtractionResult, RequirementCandidate
from evidence_guard import verify_requirements
from decision_assist import (
    ContextualGap, ContextualGapResult, AnswerOption, SuggestionResult
)
import security
import main


client = TestClient(app)

SAMPLE = (
    "Build a modern restaurant website. "
    "Customers should be able to view the menu "
    "and book tables. I need it quickly and "
    "within a reasonable budget."
)


def sample_extraction():

    items = [
        ("scope", "restaurant website", "Explicit"),
        ("functional", "view the menu", "Explicit"),
        ("functional", "book tables", "Explicit"),
        ("design", "modern", "Unclear"),
        ("deadline", "quickly", "Unclear"),
        ("budget", "reasonable budget", "Unclear")
    ]

    return ExtractionResult(
        project_name="Restaurant Website",
        project_type="website",
        requirements=[
            RequirementCandidate(
                category=category,
                requirement=evidence,
                evidence=evidence,
                suggested_status=status,
                reason="Controlled test data"
            )
            for category, evidence, status in items
        ]
    )


class BriefReadyTests(unittest.TestCase):

    def setUp(self):
        # Every test has independent in-memory limits and sessions.
        # Keep the real rate-limiting code active; no live provider calls.
        for name, limit, seconds in (
            ("post_limiter", 60, 60),
            ("ai_minute_limiter", 5, 60),
            ("ai_daily_limiter", 30, 86400),
        ):
            patcher = patch.object(
                security, name, security.RateLimiter(limit, seconds)
            )
            patcher.start()
            self.addCleanup(patcher.stop)

        session_patch = patch.object(main, "sessions", {})
        session_patch.start()
        self.addCleanup(session_patch.stop)

        # Baseline tests preserve their original deterministic assertions.
        contextual_patch = patch(
            "main.generate_contextual_gaps",
            return_value=ContextualGapResult(gaps=[])
        )
        self.contextual_mock = contextual_patch.start()
        self.addCleanup(contextual_patch.stop)

        # A forgotten suggestion mock must not call a live provider.
        suggestion_patch = patch(
            "main.generate_answer_suggestions",
            side_effect=AssertionError("Unexpected unmocked suggestion call")
        )
        self.suggestion_mock = suggestion_patch.start()
        self.addCleanup(suggestion_patch.stop)

    def create_analysis(self, manual=False):

        with patch(
            "main.extract_requirements",
            return_value=sample_extraction()
        ):

            response = client.post(
                "/analyse",
                json={
                    "request_text": SAMPLE,
                    "manual_mode": manual
                }
            )

        self.assertEqual(response.status_code, 200)

        return response.json()


    def test_01_backend_health(self):

        response = client.get("/health")

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            response.json()["status"],
            "healthy"
        )


    def test_02_complete_analysis_pipeline(self):

        result = self.create_analysis()
        report = result["report"]

        self.assertEqual(result["mode"], "AI")
        self.assertEqual(result["original_text"], SAMPLE)

        self.assertEqual(report["confirmed_count"], 3)
        self.assertEqual(report["unclear_count"], 3)
        self.assertEqual(report["missing_count"], 4)

        self.assertEqual(
            report["completeness_score"], 30.0
        )

        self.assertEqual(len(result["checklist"]), 3)

        for item in report["requirements"]:

            if item["evidence"]:

                start = item["source_start"]
                end = item["source_end"]

                self.assertEqual(
                    SAMPLE[start:end],
                    item["evidence"]
                )


    def test_03_unsupported_and_negated_features(self):

        original = (
            "Build a website. "
            "Do not include online payments."
        )

        extraction = ExtractionResult(
            project_name="Website",
            project_type="website",
            requirements=[
                RequirementCandidate(
                    category="functional",
                    requirement="Stripe integration",
                    evidence="Stripe integration",
                    suggested_status="Explicit",
                    reason="Test hallucination"
                ),
                RequirementCandidate(
                    category="functional",
                    requirement="Online payments",
                    evidence="online payments",
                    suggested_status="Explicit",
                    reason="Test negation"
                )
            ]
        )

        results = verify_requirements(
            original,
            extraction
        )

        self.assertEqual(results[0].status, "Unclear")
        self.assertIsNone(results[0].evidence)

        self.assertEqual(results[1].status, "Unclear")


    def test_04_clarification_and_approval(self):

        result = self.create_analysis()

        url = (
            "/clarify/"
            + result["session_id"]
        )

        payload = {
            "question_id": "Q-budget",
            "answer": "Maximum budget is INR 25,000.",
            "approved": False
        }

        rejected = client.post(url, json=payload)

        self.assertEqual(rejected.status_code, 400)

        payload["approved"] = True

        accepted = client.post(url, json=payload)

        self.assertEqual(accepted.status_code, 200)

        updated = accepted.json()

        self.assertEqual(
            updated["report"]["completeness_score"],
            40.0
        )

        self.assertEqual(
            len(
                updated["report"]
                ["clarification_history"]
            ),
            1
        )

        self.assertEqual(
            updated["original_text"],
            SAMPLE
        )

        self.assertFalse(
            any(
                q["id"] == "Q-budget"
                for q in updated["report"]["questions"]
            )
        )


    def test_round2_unresolved_labels_and_budget_guard(self):
        result = self.create_analysis()
        for item in result["report"]["requirements"]:
            if item["status"] in ("Missing", "Unclear"):
                self.assertIn(item["requirement"] + ": To be confirmed", result["brief"])
        url = "/clarify/" + result["session_id"]
        rejected = client.post(url, json={
            "question_id": "Q-budget",
            "answer": "Use a pre-built theme and minimal custom coding.",
            "approved": True,
        })
        self.assertEqual(rejected.status_code, 400)
        current = client.get("/session/" + result["session_id"]).json()
        self.assertEqual(current["report"], result["report"])
        accepted = client.post(url, json={
            "question_id": "Q-budget", "answer": "Maximum budget is INR 25,000.",
            "approved": True,
        })
        self.assertEqual(accepted.status_code, 200)
        self.assertIn("- Maximum budget is INR 25,000.", accepted.json()["brief"])
        self.assertNotIn("Maximum budget is INR 25,000.: To be confirmed", accepted.json()["brief"])

    def test_05_manual_evidence(self):

        result = self.create_analysis(manual=True)

        url = (
            "/manual-evidence/"
            + result["session_id"]
        )

        payload = {
            "evidence": "view the menu",
            "category": "functional",
            "status": "Confirmed",
            "approved": True
        }

        response = client.post(url, json=payload)

        self.assertEqual(response.status_code, 200)

        updated = response.json()

        self.assertTrue(
            any(
                task["task"] == "view the menu"
                for task in updated["checklist"]
            )
        )

        payload["evidence"] = "Invented payment gateway"

        rejected = client.post(url, json=payload)

        self.assertEqual(rejected.status_code, 400)


    def test_06_ai_failure_fallback(self):

        with patch(
            "main.extract_requirements",
            side_effect=RuntimeError(
                "Simulated AI service failure"
            )
        ):

            response = client.post(
                "/analyse",
                json={
                    "request_text": SAMPLE,
                    "manual_mode": False
                }
            )

        self.assertEqual(response.status_code, 200)

        result = response.json()

        self.assertEqual(result["mode"], "Manual")
        self.assertTrue(result["notice"])


    def test_07_session_isolation(self):

        first = self.create_analysis(manual=True)

        response = client.post(
            "/analyse",
            json={
                "request_text": (
                    "Develop a fitness tracking "
                    "mobile application."
                ),
                "manual_mode": True
            }
        )

        self.assertEqual(response.status_code, 200)

        second = response.json()

        self.assertNotEqual(
            first["session_id"],
            second["session_id"]
        )

        retrieved = client.get(
            "/session/" + first["session_id"]
        )

        self.assertEqual(
            retrieved.json()["original_text"],
            SAMPLE
        )

        self.assertNotEqual(
            first["original_text"],
            second["original_text"]
        )


    def test_08_invalid_input(self):

        response = client.post(
            "/analyse",
            json={}
        )

        self.assertEqual(response.status_code, 422)


    def test_09_oversized_request(self):

        response = client.post(
            "/analyse",
            content="x" * 150000,
            headers={
                "Content-Type": "application/json"
            }
        )

        self.assertEqual(response.status_code, 413)


    def test_10_security_headers(self):

        response = client.get("/health")

        self.assertEqual(
            response.headers["x-content-type-options"],
            "nosniff"
        )

        self.assertEqual(
            response.headers["cache-control"],
            "no-store"
        )


    def test_11_contextual_analysis_pipeline(self):
        self.contextual_mock.return_value = ContextualGapResult(
            gaps=[
                ContextualGap(
                    decision="Reservation party size",
                    category="functional",
                    question="What party sizes should online reservations support?",
                    reason="Defines reservation capacity rules.",
                    priority="Medium",
                    source_quote="book tables",
                ),
                ContextualGap(
                    decision="Menu update frequency",
                    category="responsibility",
                    question="How frequently should menu information be updated?",
                    reason="Determines content maintenance.",
                    priority="Medium",
                    source_quote="view the menu",
                ),
            ]
        )

        result = self.create_analysis()
        report = result["report"]
        self.contextual_mock.assert_called_once()
        self.assertEqual(report["confirmed_count"], 3)
        self.assertEqual(report["unclear_count"], 3)
        self.assertEqual(report["missing_count"], 6)
        self.assertEqual(report["completeness_score"], 25.0)

        contextual = [
            r for r in report["requirements"]
            if r["id"].startswith("BR-AI-GAP-")
        ]
        self.assertEqual(len(contextual), 2)
        for item in contextual:
            self.assertEqual(item["status"], "Missing")
            self.assertIsNone(item["evidence"])
            self.assertIn(item["context_quote"], SAMPLE)
            linked = [
                q for q in report["questions"]
                if q["requirement_id"] == item["id"]
            ]
            self.assertEqual(len(linked), 1)

        question_ids = [q["id"] for q in report["questions"]]
        self.assertEqual(len(question_ids), len(set(question_ids)))
        linked_ids = [q["requirement_id"] for q in report["questions"]]
        self.assertEqual(len(linked_ids), len(set(linked_ids)))

        question = next(
            q for q in report["questions"]
            if q["requirement_id"] == contextual[0]["id"]
        )
        updated = client.post(
            "/clarify/" + result["session_id"],
            json={
                "question_id": question["id"],
                "answer": "Reservations support parties of up to six people.",
                "approved": True,
            },
        )
        self.assertEqual(updated.status_code, 200)
        after = updated.json()["report"]
        self.assertEqual(after["confirmed_count"], 4)
        self.assertEqual(after["missing_count"], 5)
        self.assertEqual(after["completeness_score"], 33.33)
        self.assertNotIn(question["id"], [q["id"] for q in after["questions"]])

    def test_12_contextual_failure_preserves_rule_based_report(self):
        self.contextual_mock.side_effect = RuntimeError("Simulated contextual failure")
        result = self.create_analysis()
        self.assertEqual(result["mode"], "AI")
        self.assertIn("unavailable", result["notice"])
        self.assertEqual(result["report"]["missing_count"], 4)
        self.assertEqual(result["report"]["completeness_score"], 30.0)

    def test_13_manual_mode_does_not_call_ai(self):
        with patch("main.extract_requirements") as extraction_mock:
            response = client.post("/analyse", json={
                "request_text": SAMPLE, "manual_mode": True,
            })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["mode"], "Manual")
        extraction_mock.assert_not_called()
        self.contextual_mock.assert_not_called()

    def test_14_suggestions_are_read_only(self):
        result = self.create_analysis()
        self.suggestion_mock.side_effect = None
        self.suggestion_mock.return_value = SuggestionResult(
            explanation="Choose a budget approach.",
            options=[
                AnswerOption(
                    title="Fixed budget",
                    description="Maximum budget is [currency] [amount].",
                    advantage="Clear limit.",
                    tradeoff="Scope must fit the limit.",
                    suggested_answer="Maximum budget is [currency] [amount].",
                ),
                AnswerOption(
                    title="Phased budget",
                    description="Initial phase budget is [currency] [amount].",
                    advantage="Prioritises essentials.",
                    tradeoff="Later phases require separate funding.",
                    suggested_answer="Initial phase budget is [currency] [amount].",
                ),
            ],
        )
        url = "/suggestions/" + result["session_id"]
        response = client.post(url, json={"question_id": "Q-budget"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["question_id"], "Q-budget")
        self.assertEqual(len(response.json()["options"]), 2)
        self.suggestion_mock.assert_called_once()
        stored = client.get("/session/" + result["session_id"])
        self.assertEqual(stored.json()["report"], result["report"])

        # An incomplete suggested answer must not be approved.
        clarify_url = "/clarify/" + result["session_id"]
        payload = {
            "question_id": "Q-budget",
            "answer": response.json()["options"][0]["suggested_answer"],
            "approved": True,
        }
        rejected = client.post(clarify_url, json=payload)
        self.assertEqual(rejected.status_code, 400)
        self.assertEqual(
            client.get("/session/" + result["session_id"]).json()["report"],
            result["report"]
        )
        payload["answer"] = "Maximum budget is INR 25,000."
        accepted = client.post(clarify_url, json=payload)
        self.assertEqual(accepted.status_code, 200)
        resolved = client.post(url, json={"question_id": "Q-budget"})
        self.assertEqual(resolved.status_code, 404)
        self.suggestion_mock.assert_called_once()

    def test_15_suggestions_manual_and_unknown_session(self):
        result = self.create_analysis(manual=True)
        response = client.post(
            "/suggestions/" + result["session_id"],
            json={"question_id": "Q-budget"},
        )
        self.assertEqual(response.status_code, 400)
        response = client.post(
            "/suggestions/nonexistent-session",
            json={"question_id": "Q-budget"},
        )
        self.assertEqual(response.status_code, 404)
        self.suggestion_mock.assert_not_called()

    def test_16_suggestions_failure_preserves_report(self):
        result = self.create_analysis()
        self.suggestion_mock.side_effect = RuntimeError("Simulated provider failure")
        response = client.post(
            "/suggestions/" + result["session_id"],
            json={"question_id": "Q-budget"},
        )
        self.assertEqual(response.status_code, 503)
        stored = client.get("/session/" + result["session_id"])
        self.assertEqual(stored.json()["report"], result["report"])

    def test_17_suggestions_rate_limit(self):
        result = self.create_analysis()
        # Deny the next protected AI call without making a provider request.
        with patch.object(security.ai_minute_limiter, "allow", return_value=False):
            response = client.post(
                "/suggestions/" + result["session_id"],
                json={"question_id": "Q-budget"},
            )
        self.assertEqual(response.status_code, 429)
        self.suggestion_mock.assert_not_called()



    def setup_cache_fixture(self):
        self.suggestion_mock.side_effect = None
        self.suggestion_mock.return_value = SuggestionResult(
            explanation="Choose an approach.",
            options=[
                AnswerOption(title="Option A", description="Approach A",
                    advantage="Simple", tradeoff="Less flexibility",
                    suggested_answer="Approach A"),
                AnswerOption(title="Option B", description="Approach B",
                    advantage="Flexible", tradeoff="More effort",
                    suggested_answer="Approach B"),
            ],
        )

    def test_18_cached_suggestions_bypass_ai_limit(self):
        result = self.create_analysis()
        self.setup_cache_fixture()
        url = "/suggestions/" + result["session_id"]
        body = {"question_id": "Q-budget"}
        first = client.post(url, json=body)
        self.assertEqual(first.status_code, 200)
        self.assertFalse(first.json()["cached"])
        with patch.object(security.ai_minute_limiter, "allow", return_value=False):
            second = client.post(url, json=body)
            self.assertEqual(second.status_code, 200)
            self.assertTrue(second.json()["cached"])
            other = client.post(url, json={"question_id": "Q-deadline"})
            self.assertEqual(other.status_code, 429)
        self.assertEqual(first.json()["options"], second.json()["options"])
        self.suggestion_mock.assert_called_once()
        self.assertEqual(client.get("/session/" + result["session_id"]).json()["report"], result["report"])

    def test_19_cache_invalidated_after_approval(self):
        result = self.create_analysis()
        self.setup_cache_fixture()
        sid = result["session_id"]
        url = "/suggestions/" + sid
        body = {"question_id": "Q-deadline"}
        self.assertEqual(client.post(url, json=body).status_code, 200)
        rejected = client.post("/clarify/" + sid, json={
            "question_id": "Q-budget", "answer": "INR 25000", "approved": False})
        self.assertEqual(rejected.status_code, 400)
        self.assertTrue(client.post(url, json=body).json()["cached"])
        accepted = client.post("/clarify/" + sid, json={
            "question_id": "Q-budget", "answer": "INR 25000", "approved": True})
        self.assertEqual(accepted.status_code, 200)
        fresh = client.post(url, json=body)
        self.assertEqual(fresh.status_code, 200)
        self.assertFalse(fresh.json()["cached"])
        self.assertEqual(self.suggestion_mock.call_count, 2)
        self.assertIn("INR 25000", self.suggestion_mock.call_args.args[2])

    def test_20_failed_suggestions_not_cached(self):
        result = self.create_analysis()
        url = "/suggestions/" + result["session_id"]
        body = {"question_id": "Q-budget"}
        self.suggestion_mock.side_effect = RuntimeError("Simulated failure")
        self.assertEqual(client.post(url, json=body).status_code, 503)
        self.setup_cache_fixture()
        retry = client.post(url, json=body)
        self.assertEqual(retry.status_code, 200)
        self.assertFalse(retry.json()["cached"])
        self.assertTrue(client.post(url, json=body).json()["cached"])
        self.assertEqual(self.suggestion_mock.call_count, 2)

    def test_21_cache_session_isolation(self):
        # Two analyses plus two suggestion calls need six protected calls.
        with patch.object(security, "ai_minute_limiter", security.RateLimiter(10, 60)):
            first = self.create_analysis()
            second = self.create_analysis()
            self.setup_cache_fixture()
            body = {"question_id": "Q-budget"}
            a = client.post("/suggestions/" + first["session_id"], json=body)
            b = client.post("/suggestions/" + second["session_id"], json=body)
            self.assertEqual(a.status_code, 200)
            self.assertEqual(b.status_code, 200)
            self.assertFalse(a.json()["cached"])
            self.assertFalse(b.json()["cached"])
            self.assertEqual(self.suggestion_mock.call_count, 2)

    def test_22_cache_expired_session(self):
        result = self.create_analysis()
        self.setup_cache_fixture()
        sid = result["session_id"]
        url = "/suggestions/" + sid
        body = {"question_id": "Q-budget"}
        self.assertEqual(client.post(url, json=body).status_code, 200)
        with main.session_lock:
            main.sessions[sid]["updated_at"] -= main.SESSION_TTL + 1
        self.assertEqual(client.post(url, json=body).status_code, 404)
        self.assertNotIn(sid, main.sessions)
        self.suggestion_mock.assert_called_once()


    def test_23_missing_session_code_on_all_routes(self):
        sid = "missing-test-session"
        for method, path, payload in (
            ("get", "/session/", None),
            ("post", "/suggestions/", {"question_id": "Q-budget"}),
            ("post", "/clarify/", {"question_id": "Q-budget", "answer": "INR 25000", "approved": True}),
            ("post", "/manual-evidence/", {"evidence": "view the menu", "category": "functional", "status": "Confirmed", "approved": True}),
        ):
            with self.subTest(path=path):
                response = client.get(path + sid) if method == "get" else client.post(path + sid, json=payload)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json()["detail"]["code"], "SESSION_UNAVAILABLE")
                self.assertEqual(response.headers["cache-control"], "no-store")
        self.suggestion_mock.assert_not_called()

    def test_24_missing_question_is_not_missing_session(self):
        result = self.create_analysis()
        sid = result["session_id"]
        response = client.post("/suggestions/" + sid, json={"question_id": "unknown-question"})
        self.assertEqual(response.status_code, 404)
        self.assertIsInstance(response.json()["detail"], str)
        self.assertEqual(client.get("/session/" + sid).status_code, 200)
        self.suggestion_mock.assert_not_called()

    def test_25_expiry_at_boundary_and_read_does_not_extend_ttl(self):
        result = self.create_analysis(manual=True)
        sid = result["session_id"]
        with main.session_lock:
            updated_at = main.sessions[sid]["updated_at"]
        with patch("main.time") as clock:
            clock.monotonic.return_value = updated_at + main.SESSION_TTL - 1
            self.assertEqual(client.get("/session/" + sid).status_code, 200)
        self.assertEqual(main.sessions[sid]["updated_at"], updated_at)
        with patch("main.time") as clock:
            clock.monotonic.return_value = updated_at + main.SESSION_TTL
            response = client.get("/session/" + sid)
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"]["code"], "SESSION_UNAVAILABLE")
        self.assertNotIn(sid, main.sessions)

    def test_26_expired_clarification_cannot_mutate_report(self):
        result = self.create_analysis()
        sid = result["session_id"]
        with main.session_lock:
            main.sessions[sid]["updated_at"] -= main.SESSION_TTL + 1
        response = client.post("/clarify/" + sid, json={
            "question_id": "Q-budget", "answer": "INR 25000", "approved": True,
        })
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"]["code"], "SESSION_UNAVAILABLE")
        self.assertNotIn(sid, main.sessions)


if __name__ == "__main__":

    print("\nBRIEFREADY - RELEASE VERIFICATION\n")

    unittest.main(verbosity=2)
