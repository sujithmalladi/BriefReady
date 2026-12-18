# BriefReady — 60-case module benchmark (draft labels)

This is an evaluation harness, not a new application feature. It does not modify backend, frontend, Git commits or deployment. It calls the actual local module functions; it is not an HTTP/browser or full extraction-to-export benchmark. Do not report the smoke run as final comparative results.

## Review and freeze the cases

`cases.json` has 20 EvidenceGuard cases (10 confirmable, 10 not), 20 ScopeRadar cases (explicit fixed reviewed requirements, missing decision IDs, critical subset), and 20 ClarifyLoop cases (10 acceptable, 10 not). All requests are synthetic. The examples include earlier bug patterns, so this is a regression/challenge set, not an independent held-out sample. Ask two team members to independently label using source/question/answer and reconcile disagreements before any official run. `review_sheet.csv` deliberately omits draft labels. After agreeing, update the gold fields and rationales in `cases.json` if necessary. Use a fresh output directory after any edits; the dataset hash prevents mixing versions. A separately designed held-out set and repeated provider runs would improve validity.

## Windows CMD — setup

Extract the entire `BriefReady_Benchmark` folder into `C:\Users\DELL\BriefReady` (next to backend and frontend). Activate the working Python environment. The following commands assume the Round 2 tag is present locally, with a backend directory. Use a fresh temporary directory for the baseline; never copy it over the current backend.

```cmd
cd /d C:\Users\DELL\BriefReady
backend\.venv313\Scripts\activate.bat
git tag --list v1.0.1-round2
git worktree add --detach "%TEMP%\BriefReady-Round2" v1.0.1-round2
set BR_NLI_ENABLED=1
cd BriefReady_Benchmark
python -m unittest -v test_benchmark
```

If the tag is not listed, stop and locate the exact submitted Round 2 commit, rather than approximating it with current code. `git worktree` does not change your active branch or push anything. Keep the baseline separate; no `.env` or API keys are needed for Round 2. If official hackathon rules restrict the build/evaluation window, run the official evaluation only after it opens.

## Stage 1: offline modules

```cmd
python run_benchmark.py --system r2 --backend "%TEMP%\BriefReady-Round2\backend" --label v1.0.1-round2
python run_benchmark.py --system r3 --backend ..\backend --label current-round3
```

R2: 60 cases (source verification, deterministic scope and individual clarification). R3: 40 cases (evidence and scope), 20 clarification cases deferred until live run. These calls are module-level and never call the hosted AI provider. R3 evidence requires the same installed local NLI model and environment as the application. If semantic inference reports unavailable, it is recorded as a service failure, even if conservative blocking protects the user. Fix the model installation and rerun the same command with `--retry-errors`.

## Stage 2: live provider evaluation

Use the same provider and model for LLM-only and Round 3 clarification. The harness uses the actual Round 3 structured generation adapter and quota protection, but intentionally pins one provider (no provider fallback), so the experiment is not confounded by model changes. Existing backend `.env` is read locally, not copied into outputs. Do not share API keys. No new dependency is required if the app already runs.

```cmd
python run_benchmark.py --system r3 --backend ..\backend --label current-round3 --live --provider groq --module clarify --max-live 5
python run_benchmark.py --system llm --backend ..\backend --label llm-only --live --provider groq --max-live 5
```

Repeat commands as quota permits until all 20 R3 clarification and 60 LLM-only cases have been attempted. Completed successful cases are skipped automatically. `--max-live` is the number of logical calls per invocation, not number of provider attempts; structured JSON retry may consume additional calls. A persistent ledger in `results` records actual attempted calls and enforces the smaller of 30/day and configured application limits for this experiment, and the configured per-minute limit. The ledger is not a global account quota meter; other uses of the same key consume provider quota too. Do not run concurrent harnesses or delete the ledger to evade limits. On a rate limit or provider failure, stop; after the legitimate reset, repeat with `--retry-errors`. If budget is insufficient, report the incomplete matched set, not invented results. If you choose Gemini instead, use `--provider gemini` consistently in a fresh output directory for the entire comparison. Do not mix provider/model results.

For independent review of individual modules, `--module evidence`, `--module scope`, or `--module clarify` limits execution. Reuse identical `--label` and `--out` for a given system across resumed runs. Source hashes and dataset hash are checked before appending; changes require a new output directory. The configured local NLI file is not independently hashed by the runner. Keep it unchanged across runs. No parallel runs.

## Stage 3: results

```cmd
python run_benchmark.py --system summary
```

Send `results/summary.json`, `results/case_results.csv` and `results/*.metadata.json` (not .env) for the report. JSONL raw records provide per-case decisions and reasons; `provider_attempts.jsonl` records actual call attempts. CSV summarizes latest result for each case; historical attempts stay in JSONL. A missing/unavailable result is never scored as a true negative. `matched_successful_cases` compares only IDs successfully scored by all three systems; always state numerator/denominator and failure counts. `null` means undefined or not measured, not zero. Do not claim statistical significance from this small synthetic set.

## Interpretation

- EvidenceGuard: positive = candidate interpretation safe to confirm. Compare exact/incorrect quote, numeric/currency, negation, conditional, paraphrase and semantic drift cases. The R2/R3 verification function publishes source wording rather than the AI's paraphrase; our target metric is whether the *candidate interpretation* received a Confirmed verdict, not whether the UI invented a requirement. LLM-only is a live standalone verifier on the same frozen candidate, not a full end-to-end ChatGPT baseline. For LLM-only, no returned source quote is required, so returned-quote accuracy is not comparable. Precision, recall, F1 and false-confirmation rates are reported.
- ScopeRadar: fixed verified requirements isolate gap detection and prioritization from extraction. Predefined decision IDs allow automatic comparison; actual R2/R3 question IDs are evaluated against those keys. LLM-only receives the same source, confirmed items and decision taxonomy, not gold labels. The experiment does not include optional contextual AI gap generation. Micro gap/critical precision and recall and mean nDCG@3 (binary critical relevance, excludes cases with no critical gaps) and critical recall@3 are reported. Weighted readiness is an interpretable heuristic, not a calibrated ground-truth percentage. The existing critical flag policy is not changed by weighted ranking, so contextual critical gaps may still be missed. Do not claim more blockers detected merely from ranking improvements.
- ClarifyLoop: gold positive = sufficient relevant non-conflicting client decision. Human approval is assumed selected in each trial, as the gate under test is answer validation. R2 uses its real individual apply function, R3 its real contextual preflight and update gate. The LLM-only baseline independently decides approve/block from the same underlying context without deterministic enforcement. The two explicit conflict cases are too few to establish comprehensive conflict-detection accuracy; only blocked conflict answers are counted. Batch rollback and HTTP failure handling are separate integration tests, not part of these 60 cases.
- Latency: module-only wall time; includes cold NLI load when encountered and live provider delays for applicable modules, but excludes initial provider setup, extraction, network from browser, export and human review. Do not describe this as full application latency or direct speed equivalence. Record hardware, model/provider, run dates and configuration separately. One live prediction per successful case; a larger repeated experiment is needed for robust variability measurements.

## Local preparation validation (not an official result)

The four harness unit tests passed. A smoke run against the available Round 3 source completed 20 ScopeRadar cases and attempted 20 evidence cases; eight evidence cases were marked unavailable because the local NLI runtime/model was not available in that environment. No exact Round 2 tag or live provider credentials were available there, so no full comparative results exist yet. Review the labels before scoring officially.
