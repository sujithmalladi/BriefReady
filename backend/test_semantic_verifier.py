"""Offline tests: no live provider calls or model downloads."""
import unittest
from unittest.mock import patch
from schemas import ExtractionResult, RequirementCandidate, ClarificationInput
from semantic_verifier import verify_interpretation, deterministic_verdict
from evidence_guard import verify_requirements
from scope_radar import analyse_scope
from clarify_loop import apply_clarification


def review(source, evidence, candidate, **kwargs):
    extraction = ExtractionResult(project_name='Test', project_type='other', requirements=[RequirementCandidate(category='functional', requirement=candidate, evidence=evidence, suggested_status='Explicit', reason='Fixture')])
    return verify_requirements(source, extraction, **kwargs)[0]


class SemanticVerificationTests(unittest.TestCase):
    def test_exact_bypasses_model(self):
        with patch('semantic_verifier.predict_nli') as model:
            self.assertEqual(verify_interpretation('Contact form.', 'Contact form').verdict, 'entailed')
            model.assert_not_called()

    def test_number_mismatch(self):
        result = verify_interpretation('The website must contain five pages.', 'The website must contain ten pages.')
        self.assertEqual((result.verdict, result.method), ('contradiction', 'rules'))

    def test_number_equivalence(self):
        self.assertEqual(verify_interpretation('The website must contain five pages.', 'The website must contain 5 pages.').verdict, 'entailed')

    def test_currency_mismatch(self):
        self.assertEqual(verify_interpretation('Budget is INR 50,000.', 'Budget is USD 50,000.').verdict, 'contradiction')

    def test_currency_format_equivalence(self):
        self.assertEqual(verify_interpretation('Budget is INR 50,000.', 'Budget is ₹50000.').verdict, 'entailed')

    def test_ambiguous_currency_symbol(self):
        self.assertEqual(verify_interpretation('Budget is CAD 500.', 'Budget is $500.').verdict, 'uncertain')

    def test_added_quantity_blocks_model(self):
        with patch('semantic_verifier.predict_nli') as model:
            self.assertEqual(verify_interpretation('Support export.', 'Support 5 export formats.').verdict, 'uncertain')
            model.assert_not_called()

    def test_optional_not_mandatory(self):
        self.assertEqual(verify_interpretation('Payment is optional.', 'Payment is mandatory.').verdict, 'contradiction')

    def test_entailment_prediction(self):
        with patch('semantic_verifier.predict_nli', return_value={'entailment':.96,'neutral':.03,'contradiction':.01}):
            result = verify_interpretation('Guest checkout is supported.', 'Purchase without registering.')
        self.assertEqual((result.verdict, result.method), ('entailed','nli'))

    def test_neutral_prediction(self):
        with patch('semantic_verifier.predict_nli', return_value={'entailment':.02,'neutral':.95,'contradiction':.03}):
            self.assertEqual(verify_interpretation('Contact form.', 'Live chatbot.').verdict, 'unsupported')

    def test_contradiction_prediction(self):
        with patch('semantic_verifier.predict_nli', return_value={'entailment':.02,'neutral':.03,'contradiction':.95}):
            self.assertEqual(verify_interpretation('Guest checkout is supported.', 'Registration is mandatory.').verdict, 'contradiction')

    def test_low_score_abstains(self):
        with patch('semantic_verifier.predict_nli', return_value={'entailment':.60,'neutral':.35,'contradiction':.05}):
            self.assertEqual(verify_interpretation('Guest checkout.', 'Purchase as a guest.').verdict, 'uncertain')

    def test_model_error_abstains(self):
        with patch('semantic_verifier.predict_nli', side_effect=RuntimeError('test')):
            self.assertEqual(verify_interpretation('Guest checkout.', 'Purchase as a guest.').verdict, 'unavailable')

    def test_model_disabled_abstains(self):
        with patch.dict('os.environ', {'BR_NLI_ENABLED':'0'}):
            self.assertEqual(verify_interpretation('Contact form.', 'Contact us feature.').verdict, 'unavailable')

    def test_manual_never_calls_model(self):
        with patch('semantic_verifier.predict_nli') as model:
            item = review('Contact form is required.', 'Contact form', 'Contact us feature', use_nli=False)
            self.assertEqual(item.status, 'Unclear')
            model.assert_not_called()

    def test_invalid_probabilities_abstain(self):
        with patch('semantic_verifier.predict_nli', return_value={'entailment':2,'neutral':0,'contradiction':0}):
            self.assertEqual(verify_interpretation('A contact form.', 'Contact us feature.').verdict, 'unavailable')

    def test_preserves_source_and_downgrades(self):
        source = 'The website must contain five pages.'
        item = review(source, source, 'The website must contain ten pages.')
        self.assertEqual(item.status, 'Unclear')
        self.assertEqual(item.semantic_verification.verdict, 'contradiction')
        self.assertEqual(item.requirement, source)
        self.assertEqual(source[item.source_start:item.source_end], item.evidence)

    def test_existing_negation_guard_still_wins(self):
        source = 'Online payments are not required.'
        item = review(source, source, source)
        self.assertEqual(item.status, 'Unclear')
        self.assertEqual(item.semantic_verification.verdict, 'entailed')

    def test_missing_evidence_not_scored(self):
        item = review('Build a website.', 'Stripe checkout', 'Stripe checkout')
        self.assertIsNone(item.evidence)
        self.assertEqual(item.semantic_verification.verdict, 'unsupported')
        report = analyse_scope('Build a website.', 'website', [item])
        self.assertEqual(len(report.rejected_suggestions), 1)
        self.assertFalse(any(x.id == item.id for x in report.requirements))

    def test_approved_answer_clears_prior_verdict(self):
        source = 'The website must contain five pages.'
        item = review(source, source, 'The website must contain ten pages.')
        report = analyse_scope(source, 'other', [item])
        question = next(q for q in report.questions if q.requirement_id == item.id)
        updated = apply_clarification(report, ClarificationInput(question_id=question.id, answer='The website must contain five pages.', approved=True))
        self.assertIsNone(next(r for r in updated.requirements if r.id == item.id).semantic_verification)
        self.assertEqual(item.semantic_verification.verdict, 'contradiction')


if __name__ == '__main__':
    unittest.main(verbosity=2)
