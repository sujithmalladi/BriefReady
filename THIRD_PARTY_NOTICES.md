# Third-party attribution and licence review

This inventory is a starting point for the release audit, not a legal opinion or an exhaustive dependency licence report. Verify exact installed versions, transitive dependencies and applicable copyright notices before submission or redistribution. Links below point to upstream projects.

| Component | Upstream licence or status | Source |
| --- | --- | --- |
| React / React DOM | MIT | [React licence](https://github.com/facebook/react/blob/main/LICENSE) |
| Vite | MIT | [Vite licence](https://github.com/vitejs/vite/blob/main/LICENSE) |
| Tailwind CSS (if installed) | MIT | [Tailwind licence](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) |
| FastAPI | MIT | [FastAPI licence](https://github.com/fastapi/fastapi/blob/master/LICENSE) |
| Pydantic | MIT | [Pydantic licence](https://github.com/pydantic/pydantic/blob/main/LICENSE) |
| Uvicorn | BSD-3-Clause | [Uvicorn licence](https://github.com/encode/uvicorn/blob/master/LICENSE.md) |
| ONNX Runtime | MIT | [ONNX Runtime licence](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) |
| Hugging Face Tokenizers | Apache-2.0 | [Tokenizers licence](https://github.com/huggingface/tokenizers/blob/main/LICENSE) |
| Hugging Face Hub | Apache-2.0 | [Hub licence](https://github.com/huggingface/huggingface_hub/blob/main/LICENSE) |
| NumPy | BSD-3-Clause | [NumPy licence](https://github.com/numpy/numpy/blob/main/LICENSE.txt) |
| Google Auth | Apache-2.0 | [Google Auth licence](https://github.com/googleapis/google-auth-library-python/blob/main/LICENSE) |
| ReportLab | BSD-style; verify installed distribution | [ReportLab package](https://pypi.org/project/reportlab/) |
| SQLite | Public domain | [SQLite copyright](https://www.sqlite.org/copyright.html) |
| Groq / Google Gemini APIs | Service terms and model-specific terms apply; no claim of ownership of model weights | [Groq terms](https://groq.com/terms-of-use/) · [Gemini API terms](https://ai.google.dev/gemini-api/terms) |
| Google MobileBERT parent | Apache-2.0 stated on model card | [google/mobilebert-uncased](https://huggingface.co/google/mobilebert-uncased) |
| Typeform MobileBERT MNLI | **Not established**: model card says licence information is needed | [typeform/mobilebert-uncased-mnli](https://huggingface.co/typeform/mobilebert-uncased-mnli) |
| Xenova MobileBERT MNLI ONNX | **Not established**: conversion of Typeform model; no explicit licence shown on model card | [Xenova/mobilebert-uncased-mnli](https://huggingface.co/Xenova/mobilebert-uncased-mnli) |

The ONNX weights are third-party pretrained assets, not trained by Team TechTitans. The base model licence does not settle the fine-tuned and converted weights' permissions. Confirm the exact revision and authorisation before deploying or redistributing those weights. If permission cannot be established, disable optional NLI and remove its model-download step from production pending resolution; disclose the resulting feature limitation. Do not change historical benchmark results.

## Reused material and development tools

- Team's Round 2 BriefReady code is the starting point. The two Round 2 references and preliminary pre-window work are disclosed in README.md.
- ChatGPT supported design, code, tests, debugging and writing. Other contributors must confirm whether they used additional tools or outside snippets; add sources and licences here as applicable.
- GitHub badges use Shields.io. Architecture diagrams and workflow illustrations were produced for this project with AI assistance; no claim is made that the underlying libraries, icons or pretrained models are original.
- Check all source files, package manifests, lockfiles, local assets and old copied snippets for relevant notices. Preserve original licence texts and attribution wherever required. Do not assign a licence to the entire project without team agreement.

## Release audit commands (from a fresh clone)

In an activated backend environment, run `python -m pip list` and `python -m pip check`. Use `python -m pip inspect` or a licence inventory tool to inspect installed metadata and licence files. In frontend, run `npm ci`, then `npm ls --all` and inspect package licences/NOTICE files. Record exact versions and any unresolved licence in this inventory. The commands are audit instructions, not completed audit results.
