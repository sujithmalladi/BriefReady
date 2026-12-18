# BriefReady — Risk-aware ScopeRadar benchmark

## Purpose

This is an offline, deterministic evaluation of the Round 3 Risk-aware ScopeRadar scoring and gate logic. It makes no provider/API calls and does not edit the application or approve any requirements.

## Run from the `BriefReady\tests` directory (Windows CMD)

```cmd
python risk_benchmark\run_risk_benchmark.py --backend ..\backend --cases risk_benchmark\risk_cases.json --out risk_benchmark\results
```

The script verifies the Round 3 hashes for `schemas.py`, `scope_radar.py`, `domain_templates.py`, and `risk_readiness.py` before running. If any hash differs, it stops rather than silently evaluating a different implementation.

## Outputs

- `risk_system_outputs.csv` — weighted readiness, tracked category weight, gate, blocker count, ranked clarification questions and risk factors. Internal analysis only.
- `risk_pair_predictions.csv` — system's pairwise readiness predictions. Internal analysis only.
- `risk_summary.json` — functional consistency counts and dataset review status.
- `risk_review_sheet_blind.csv` — reviewer sheet with independent gate and precedence fields blank.
- `risk_pair_review_blind.csv` — pairwise human-review sheet with reviewer decision fields blank.

## Independent review protocol

1. Give reviewers only `risk_review_sheet_blind.csv` and `risk_pair_review_blind.csv` first. Do not show them `risk_cases.json`, `risk_system_outputs.csv`, `risk_pair_predictions.csv`, or draft expectations until they have submitted their labels.
2. Prefer two reviewers working independently. Resolve disagreements with a third reviewer or documented discussion.
3. In `reviewer_gate`, use exactly one of: `Blocked`, `Review required`, `Ready for human review`, or `Insufficient information`.
4. In `reviewer_precedence_pairs`, record decisions in the format `scope>budget;scope>deadline` when one clarification should precede another. Leave blank if no ordering is justified.
5. In `reviewer_more_ready_or_tie`, enter `case_a`, `case_b`, or `Tie` for each pair and explain the decision in `reviewer_reason`.
6. Return the completed sheets for scoring against system outputs.

## Important interpretation

`risk_cases.json` is explicitly marked `draft_synthetic_not_independently_reviewed`. The script's draft-gate and draft-pair match counts are functional consistency checks only, not validated accuracy, precision, recall, or evidence of real-world effectiveness. Use independent reviewer labels before reporting performance metrics.

## Current model design

The current implementation uses fixed category weights (scope 25, functional 20, budget 15, deadline 15, acceptance 10, responsibility 10, design 5), transparent impact/dependency/urgency factors, and a critical-blocker gate that takes precedence over the numeric score. These are deterministic planning heuristics, not calibrated project-risk probabilities.
