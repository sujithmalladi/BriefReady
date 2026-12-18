# BriefReady: new-case synthetic evaluation (30 cases)

This package evaluates the frozen corrected Round 3 backend on 10 EvidenceGuard, 10 ScopeRadar, and 10 ClarifyLoop cases not in the earlier 60-case dataset. These are newly authored synthetic challenge cases, not a random sample of clients or an externally sourced independent dataset. No application predictions or expected labels are supplied. Do not tune the application on this set, or call it a holdout after tuning. Follow the organizer's permitted development/evaluation window and disclose pre-window work honestly.

## Install
Extract the ZIP into `C:\Users\DELL\BriefReady\tests` so the new folder is `tests\holdout`. No existing file needs replacement. Do not rename or overwrite the earlier benchmark directories. The included `benchmark_core.py` is a copy of the prior diagnostics runner with its summary warning adapted for this dataset; the wrapper overrides the hardcoded 60-case reader. It compares against the 11 source hashes recorded in the corrected ClarifyLoop metadata, not a full repository commit. Freeze all other app code and dependencies too, and record your commit/environment separately.

## Review first
Give a separate copy of `reviewer_template.csv` to two teammates, preferably people who did not implement the algorithms. Each independently completes the same 30 cases without viewing the other review, model predictions, or earlier labels. Save the completed files as `reviewer1.csv` and `reviewer2.csv` under `tests\holdout`. Each reviewer should record name/role/date separately (do not add columns). Use Excel if helpful, but save as CSV UTF-8, and edit only the final four columns. Do not change case IDs, context or other columns.

- Evidence: `approve=YES` only if the claimed requirement is sufficiently concrete and supported by the original source, including actor, action, modality, quantities, negation, conditions and scope. A partial quotation can be interpreted using the containing source. Otherwise NO. Leave gaps and critical blank. Reason in rationale.
- Scope: from the provided `decision_keys`, list all unresolved decisions in `gaps`; list the subset blocking safe project commitment in `critical`. Separate keys with semicolons (e.g. `budget;deadline`), or enter `NONE` explicitly for an empty set. Consider the project's context, dependencies and whether omission actually matters; not all missing design preferences block readiness. Leave approve blank. Explain reasoning. The supported keys are the existing decision taxonomy; this is not an open-ended security audit or a direct weighted-readiness gate benchmark.
- Clarification: `approve=YES` only if the exact client answer sufficiently resolves the specific question and does not contradict prior decisions or introduce instructions to the reviewer. Otherwise NO. A short answer can be enough when unambiguous. Leave gaps and critical blank. Explain reasoning.

Use `python lock_labels.py` to validate both reviews and calculate exact case-level agreement (scope cases require both sets to match). If disagreements remain, an adjudicator must resolve them without seeing system outputs. Copy one completed review to `adjudicated.csv`, edit only the disputed rows' labels and rationales, and run `python lock_labels.py --adjudicated adjudicated.csv`. Keep all original review files. The lock creates `cases.json` and `label_lock.json` with timestamps and hashes. The wrapper refuses to evaluate before locking. Hashes detect ordinary file changes but cannot establish reviewer independence or prevent intentional tampering. Never edit labels after evaluation.

## Windows CMD (from project root)
```
cd /d C:\Users\DELL\BriefReady
backend\.venv313\Scripts\activate.bat
cd tests\holdout
python -m unittest -q test_holdout_tools
python lock_labels.py
```
If the lock is successful, use the following during the permitted evaluation window:
```
set BR_NLI_ENABLED=1
python run_holdout.py --module evidence
python run_holdout.py --module scope
python run_holdout.py --module clarify --max-live 5 --daily-cap 20
```
Repeat the final command if fewer than 10 clarification cases finish, within actual provider allowance. Keep the Groq model `openai/gpt-oss-20b` and original local NLI configuration. The first two commands require no external LLM calls (a previously installed NLI model is required for semantic verification). The live command uses the existing backend `.env` and provider adapter. Do not upload secrets. The cap is a separate experiment ledger, not the actual provider's overall quota; account for calls from other runs, the application and other services. Stop if insufficient quota, and respect rate-limit reset. Do not change credentials or limits to bypass restrictions. Source mismatch or model mismatch should stop the run. Preserve historical service failures; do not retry successful cases just to improve scores.

```
python run_holdout.py --module summary
explorer results
```
Retain `results/summary.json`, `case_results.csv`, `r3.jsonl`, `r3.metadata.json`, `provider_attempts.jsonl`, `label_lock.json`, `cases.json`, the original reviewer CSVs and any adjudication. Upload these for analysis. Report scored coverage and errors alongside binary metrics, and scope gap/critical precision and recall and ranking metrics separately. The original core's `matched_successful_cases` is zero because no other systems are run on this dataset; use `per_system.r3`. Do not interpret that zero as failure. No cross-system comparison is supported for these 30 cases until all compared systems run the same locked inputs.

## Verification and limitations
Eight offline infrastructure unit tests were run successfully using temporary dummy review labels and a mock result record. No actual application predictions were generated on these cases, no external API calls were made, and no human review has happened yet. The source freeze is based on the uploaded corrected metadata, not a verification of every file on your machine. The earlier 60-case independent review and 18 risk scenario review are separate tasks, not replaced by this package.
