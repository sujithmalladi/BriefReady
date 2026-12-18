"""Conservative, local-only NLI and deterministic evidence checks.

The verdict describes the AI interpretation, not the truth of a client claim.
No model download, provider request or automatic approval occurs here.
"""
import json
import logging
import math
import os
import re
import threading
from decimal import Decimal, InvalidOperation
from pathlib import Path

from schemas import SemanticVerification

MODEL_ID = 'Xenova/mobilebert-uncased-mnli'
MODEL_REVISION = 'fe99b998d5f23bdf292de21462a3dd01d8020487'
MODEL_DIR = Path(__file__).resolve().parent / '.cache' / 'mobilebert-mnli'
MAX_TOKENS = 384
# Provisional abstention thresholds, not calibrated probabilities.
MIN_SCORE = 0.85
MIN_MARGIN = 0.20
_logger = logging.getLogger('briefready')
_lock = threading.Lock()
_model = None
_failed_path = None

_NUM_WORDS = dict(zip('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(), range(21)))
_NUM = re.compile(r'(?<!\w)(?:\d+(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?|' + '|'.join(sorted(_NUM_WORDS, key=len, reverse=True)) + r')(?!\w)', re.I)
_CURRENCY = re.compile(r'(?<![\w])(?:INR|USD|EUR|GBP|CAD|AUD|JPY|AED|rupees?|rs\.?)\b|[₹$€£¥]', re.I)
_CURRENCIES = {'₹':'inr', 'rs':'inr', 'rs.':'inr', 'rupee':'inr','rupees':'inr', '$':'dollar-unspecified','€':'eur','£':'gbp','¥':'yen-yuan-unspecified'}


def _normalise(text):
    # Do not erase negations, signs, decimals, or interior punctuation.
    return ' '.join(text.casefold().split()).removesuffix('.').strip()


def _quantities(text):
    currencies = []
    numbers = []
    def cur(match):
        token = match.group().casefold()
        currencies.append(_CURRENCIES.get(token, token))
        return ' CURRENCY '
    def num(match):
        token = match.group().casefold()
        try:
            numbers.append(Decimal(_NUM_WORDS[token]) if token in _NUM_WORDS else Decimal(token.replace(',', '')))
        except InvalidOperation:
            numbers.append(token)
        return ' NUMBER '
    skeleton = _NUM.sub(num, _CURRENCY.sub(cur, _normalise(text)))
    return ' '.join(skeleton.split()), numbers, currencies


def _result(verdict, method, reason, score=None):
    return SemanticVerification(verdict=verdict, method=method, reason=reason, score=score)


def deterministic_verdict(evidence, candidate):
    if not evidence.strip() or not candidate.strip():
        return _result('unsupported', 'rules', 'Evidence or interpretation is missing.')
    if _normalise(evidence) == _normalise(candidate):
        return _result('entailed', 'exact', 'Interpretation matches the original quotation.')
    left, left_numbers, left_currencies = _quantities(evidence)
    right, right_numbers, right_currencies = _quantities(candidate)
    if left == right:
        if left_numbers != right_numbers or left_currencies != right_currencies:
            # A currency symbol can be ambiguous, so do not equate $ with USD.
            if any('unspecified' in x for x in left_currencies + right_currencies):
                return _result('uncertain', 'rules', 'Currency symbol requires explicit confirmation.')
            return _result('contradiction', 'rules', 'The same statement changes a number or currency from the original evidence.')
        return _result('entailed', 'rules', 'Same wording with equivalent numerical or currency formatting.')
    # Never approve new numeric or currency claims simply because NLI agrees.
    if any(value not in left_numbers for value in right_numbers) or any(value not in left_currencies for value in right_currencies):
        return _result('uncertain', 'rules', 'The interpretation adds or changes a quantity or currency; verify the exact value.')
    # Catch simple modality changes without generalizing arbitrary negation.
    optional = re.compile(r'\b(?:optional|not required)\b')
    mandatory = re.compile(r'\b(?:mandatory|required)\b')
    a, b = _normalise(evidence), _normalise(candidate)
    if optional.search(a) and mandatory.search(b) and not optional.search(b):
        if optional.sub(' MODAL ', a).split() == mandatory.sub(' MODAL ', b).split():
            return _result('contradiction', 'rules', 'An optional or excluded feature is presented as mandatory.')
    return None


class LocalNLI:
    def __init__(self, directory):
        import onnxruntime as ort
        from tokenizers import Tokenizer
        self.tokenizer = Tokenizer.from_file(str(directory / 'tokenizer.json'))
        config = json.loads((directory / 'config.json').read_text(encoding='utf-8'))
        self.labels = {int(k): v.casefold() for k, v in config['id2label'].items()}
        if set(self.labels.values()) != {'entailment', 'neutral', 'contradiction'} or set(self.labels) != {0, 1, 2}:
            raise ValueError('Unexpected NLI label mapping')
        self.tokenizer.no_truncation()
        self.tokenizer.no_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        options.enable_cpu_mem_arena = False
        self.session = ort.InferenceSession(str(directory / 'onnx' / 'model_quantized.onnx'), sess_options=options, providers=['CPUExecutionProvider'])

    def predict(self, evidence, candidate):
        import numpy as np
        encoded = self.tokenizer.encode(evidence, candidate)
        if len(encoded.ids) > MAX_TOKENS:
            return None  # Never silently truncate evidence.
        available = {'input_ids': encoded.ids, 'attention_mask': encoded.attention_mask, 'token_type_ids': encoded.type_ids}
        feed = {item.name: np.asarray([available[item.name]], dtype=np.int64) for item in self.session.get_inputs()}
        logits = np.asarray(self.session.run(None, feed)[0], dtype=float).reshape(-1)
        if logits.shape != (3,) or not np.all(np.isfinite(logits)):
            raise ValueError('Invalid NLI output')
        probs = np.exp(logits - logits.max())
        probs /= probs.sum()
        return {self.labels[i]: float(probs[i]) for i in range(3)}


def predict_nli(evidence, candidate):
    """Load at most once; fail conservatively if disabled, busy or missing."""
    global _model, _failed_path
    if os.getenv('BR_NLI_ENABLED', '0') != '1':
        return None
    directory = Path(os.getenv('BR_NLI_MODEL_DIR', str(MODEL_DIR))).resolve()
    if not _lock.acquire(blocking=False):
        return None
    try:
        if _failed_path == directory:
            return None
        if _model is None or _model[0] != directory:
            try:
                _model = (directory, LocalNLI(directory))
            except Exception as exc:
                _failed_path = directory
                _logger.warning('Local NLI initialization unavailable: %s', type(exc).__name__)
                return None
        return _model[1].predict(evidence, candidate)
    finally:
        _lock.release()


def verify_interpretation(evidence, candidate, *, use_nli=True):
    rule = deterministic_verdict(evidence, candidate)
    if rule is not None:
        return rule
    if not use_nli:
        return _result('uncertain', 'rules', 'Non-identical interpretation requires semantic or human review.')
    try:
        scores = predict_nli(evidence, candidate)
        if scores is None:
            return _result('unavailable', 'rules', 'Local semantic inference unavailable or input exceeds the supported length; human review required.')
        if set(scores) != {'entailment', 'neutral', 'contradiction'} or not all(math.isfinite(v) and 0 <= v <= 1 for v in scores.values()) or abs(sum(scores.values()) - 1) > 0.01:
            raise ValueError('Invalid NLI probabilities')
        ordered = sorted(scores, key=scores.get, reverse=True)
        best, runner = ordered[:2]
        score = scores[best]
        if score < MIN_SCORE or score - scores[runner] < MIN_MARGIN:
            return _result('uncertain', 'nli', 'NLI scores are inconclusive; human review required.', score)
        verdict = {'entailment': 'entailed', 'neutral': 'unsupported', 'contradiction': 'contradiction'}[best]
        return _result(verdict, 'nli', f'Local NLI predicts {best}; model scores are not calibrated guarantees.', score)
    except Exception as exc:
        _logger.warning('Local NLI inference failed: %s', type(exc).__name__)
        return _result('unavailable', 'rules', 'Semantic inference failed; human review required.')
