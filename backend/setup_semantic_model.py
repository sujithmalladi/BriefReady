"""Explicit model setup and smoke benchmark; never runs on import."""
import os
import time
from pathlib import Path
from semantic_verifier import MODEL_ID, MODEL_REVISION, MODEL_DIR, verify_interpretation


def main():
    from huggingface_hub import hf_hub_download
    directory = Path(os.getenv('BR_NLI_MODEL_DIR', str(MODEL_DIR)))
    for filename in ('config.json', 'tokenizer.json', 'onnx/model_quantized.onnx'):
        hf_hub_download(repo_id=MODEL_ID, revision=MODEL_REVISION, filename=filename, local_dir=directory)
    os.environ['BR_NLI_ENABLED'] = '1'
    cases = [
        ('Customers can buy without registering.', 'Guest checkout is available.'),
        ('Customers must not register before buying.', 'Registration is mandatory before buying.'),
        ('A contact form is required.', 'A live chatbot is required.'),
    ]
    results = []
    for evidence, hypothesis in cases:
        start = time.perf_counter()
        result = verify_interpretation(evidence, hypothesis)
        print(result.model_dump_json(), 'seconds:', round(time.perf_counter() - start, 3))
        results.append(result)
    if not all(r.method == 'nli' for r in results):
        raise SystemExit('NLI smoke test did not complete all three model predictions. Do not enable in production.')
    print('Smoke test completed. Verdict accuracy and process memory still need evaluation.')


if __name__ == '__main__':
    main()
