<div align="center">

# BriefReady

### Round 3 — From requirement extraction to risk-aware, evidence-grounded decisions

**Great projects begin with clarity.**

AI-powered requirements intelligence that transforms vague client requests into evidence-linked, human-reviewed project briefs.

[![Launch BriefReady](https://img.shields.io/badge/Launch-BriefReady-4338CA?style=for-the-badge&logo=vercel&logoColor=white)](https://briefready-kappa-sage.vercel.app)
[![Explore API](https://img.shields.io/badge/Explore-API-0F766E?style=for-the-badge&logo=fastapi&logoColor=white)](https://briefready-backend-gupo.onrender.com/docs)
[![Source code](https://img.shields.io/badge/View-Source-24292F?style=for-the-badge&logo=github&logoColor=white)](https://github.com/sujithmalladi/BriefReady)

![Round](https://img.shields.io/badge/TryHackingMe-Round%203-4338CA)
![React](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-2563EB)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI-047857)
![Semantic verification](https://img.shields.io/badge/Verification-ONNX%20NLI-6366F1)
![Human approval](https://img.shields.io/badge/Human%20approval-Required-475569)

**Team TechTitans · TryHackingMe Hackathon 2026**

| 440 | 64 | 268 | 3 |
| :---: | :---: | :---: | :---: |
| Pre-fix tests passed | Pre-fix subtests | Preliminary evaluations | Core improvement areas |

*Historical local test and preliminary evaluation counts; final-release verification and event eligibility remain unconfirmed.*

**Round 3 core implementation commit:** [`2f8d9c9`](https://github.com/sujithmalladi/BriefReady/commit/2f8d9c9) · **Round 2 baseline:** [`v1.0.3-round2`](https://github.com/sujithmalladi/BriefReady/tree/v1.0.3-round2)

</div>

---

## Contents

[Overview](#overview) · [Round 2 vs Round 3](#round-2-vs-round-3) · [Three committed improvements](#three-committed-round-3-improvements) · [Evaluation](#evaluation-and-testing) · [Judge demo](#try-it-as-a-judge) · [Website walkthrough](#explore-the-website--step-by-step-user-guide) · [Architecture](#architecture) · [Local setup](#run-locally-windows-cmd) · [Deployment](#deployment) · [Roadmap](#limitations-and-roadmap) · [Disclosures](#development-and-third-party-disclosures) · [Team](#team-techtitans)

## Overview
A client request can sound clear while leaving important decisions unresolved. Development teams may begin implementation without agreed requirements, measurable acceptance criteria, budgets or delivery timelines. This creates avoidable rework, scope creep and disagreements.

BriefReady combines structured AI extraction, evidence verification, risk-aware scope assessment and contextual answer review to make these uncertainties visible. The result is an editable project brief with traceability to the original request and approved clarifications.

**Understand first. Clarify next. Build with confidence.** BriefReady supports human decisions; it is not an autonomous contract or requirements approval system.

| Traditional AI summary | BriefReady workflow |
| --- | --- |
| Fluent summary of the request | Structured requirements with evidence and uncertainty |
| Missing decisions can be hidden | Explicit blockers and prioritized questions |
| Suggestions may look like commitments | Contextual review followed by human approval |
| A static output document | Recalculated report, editable brief and deliverables |

## Round 2 vs Round 3

**Round 2 established a working requirements intelligence product. Round 3 strengthens the quality of decisions made before development begins.** The original release remains available at [`v1.0.3-round2`](https://github.com/sujithmalladi/BriefReady/tree/v1.0.3-round2) (`646b40f`). The core Round 3 implementation was pushed in [`2f8d9c9`](https://github.com/sujithmalladi/BriefReady/commit/2f8d9c9), followed by the webmail navigation fix and documentation.

### Release lineage — two distinct Round 2 references

| Reference | Commit | Test count reported | Purpose |
| --- | --- | --- | --- |
| `v1.0.2-round2` | `5465e0c` | 79 backend + 12 frontend = 91 | Earlier Round 2 report reference, as identified by the team review |
| [`v1.0.3-round2`](https://github.com/sujithmalladi/BriefReady/tree/v1.0.3-round2) | `646b40f` | 85 backend + 12 frontend = 97 | Later documented Round 2 verification baseline used in the comparative benchmark |
| Round 3 core | `2f8d9c9` | 361 backend + 79 frontend = 440; 64 subtests | Core implementation, before the final webmail fix |

The later Round 2 README documents provider fallback, budget template and deadline-validation corrections, including rejection of past dates. The exact code changes between the two tags have not been independently checked here; the team should verify `git diff v1.0.2-round2 v1.0.3-round2` before attributing individual changes or the six additional backend tests to that interval. The later tag is used because it is the recorded benchmark baseline, not to replace the version cited in the earlier report. Neither tag should be moved. The organizer must confirm which baseline is eligible for scoring.

### A. The three promised improvements

| Round 2 commitment | Round 2 baseline | What Round 3 delivers | Implementation status |
| --- | --- | --- | --- |
| **01 · Semantic EvidenceGuard** | Original-source matching, basic ambiguity and deterministic validation | Context-aware source verification, numeric/currency consistency, conservative negation/conditional checks, optional local ONNX entailment and explicit uncertainty reasons | Implemented; local benchmarked; production NLI not yet verified |
| **02 · Risk-aware ScopeRadar** | Raw completeness, template/contextual gaps and basic priorities | Category-weighted readiness, critical-blocker gates, tracked coverage, impact/dependency/urgency scoring | Implemented; risk-consistency checks completed |
| **03 · Advanced ClarifyLoop** | Basic answer-format checks, suggestions and human approval | Contextual answer relevance and conflict review, concrete-value validation, coordinated answers, all-or-nothing approved updates and history | Implemented; comparative and locked holdout evaluated |

### B. Product completeness and usability

| Capability | Round 2 | Round 3 |
| --- | --- | --- |
| Access | Public workspace without login | Google or email/password personal workspace; isolated sample demo with no credentials |
| Evidence review | Status filters and source highlighting | Combined search and selection, clearer review explanations and expandable technical details |
| Dashboard | Requirement counts, completeness and blockers | Live status charts, raw and weighted readiness, risk priorities and coverage |
| Clarifications | Individual decisions and approval history | Contextual review of individual and coordinated decisions; conflict warnings and approval safeguards |
| Onboarding | Help guide and example input | Replayable guided walkthrough, judge-access notice and animated homepage |
| Project recovery | Temporary project state | Tab-scoped refresh recovery while the server session remains valid; expired reports can be exported rather than revived |
| Sharing | Copy, PDF, Markdown and TXT | Existing exports plus Gmail, Outlook and default mail compose; long draft clipboard support |
| Authentication and storage | No account database | Server-issued workspace tokens, ownership checks, salted password hashes and SQLite account records; durable hosting still required |
| Reliability | Provider fallback and basic safeguards | Expanded regression tests, fail-closed contextual review, fallback tests and coordinated update safeguards |
| Automated test coverage | 97 primary tests in the selected Round 2 verification suite | 440 primary tests and 64 subtests in the full local Round 3 suite before the webmail fix |

The test suites differ in scope; their counts demonstrate expanded coverage, not a direct measure of defect reduction. The Round 2 baseline is described in its [original README](https://github.com/sujithmalladi/BriefReady/blob/v1.0.3-round2/README.md).

### C. Measured changes at a glance

![Round 2 and Round 3 comparison of original benchmark metrics](docs/round3/round-comparison.png)

*Original module-level comparison on 60 synthetic cases per system, with draft labels. The chart shows initial Round 3 results before known-case corrections; it is not a real-world accuracy or production performance claim.*

| Metric | Round 2 | Round 3 (initial) | Change |
| --- | ---: | ---: | --- |
| EvidenceGuard accuracy | 75% (15/20) | 90% (18/20) | +15 percentage points |
| EvidenceGuard false confirmations | 5/10 negative cases | 0/10 | Five unsupported confirmations avoided |
| EvidenceGuard recall | 100% | 80% | −20 percentage points; conservative verification missed two positives |
| ScopeRadar gap recall | 98% | 98% | Unchanged |
| ScopeRadar critical-gap recall | 89.29% | 89.29% | Unchanged |
| ClarifyLoop accuracy | 60% (12/20) | 95% (19/20) | +35 percentage points |
| ClarifyLoop incorrect approvals | 8/10 negative cases | 0/10 | Eight invalid approvals avoided |
| Conflicting answers blocked | 0/2 | 2/2 | Both tested conflicts blocked |

Round 3 subsequently corrected the three known false negatives: EvidenceGuard and ClarifyLoop each achieved 20/20 on their original cases. **These are regression checks, not fresh accuracy estimates.** A separate locked holdout exposed four missed valid evidence interpretations and two missed critical gaps, while ClarifyLoop scored 10/10. See [Evaluation and testing](#evaluation-and-testing) for the complete three-system comparison, holdout and latency trade-offs.

> **Round 3 conclusion:** The strongest measured gains are in avoiding unsupported confirmation and invalid answer approval. Risk-aware readiness adds a new decision policy rather than demonstrating a higher aggregate gap-detection score. Production resource limits and preliminary evaluation eligibility remain open checks.

---

## Three committed Round 3 improvements

### 01 · Semantic EvidenceGuard

Verifies the source quotation and interpretation separately. Numerical and currency mismatches, negation, conditional language and unsupported scope are handled conservatively. Optional NLI model: `Xenova/mobilebert-uncased-mnli` (ONNX). The provisional score and margin thresholds are 0.85 and 0.20; scores are not calibrated truth probabilities. When the local model is disabled, missing or inconclusive, uncertain interpretations require review. Confirmation means the source supports a requirement, not that the requirement is factually correct or feasible.

**Why this matters:** a source quotation can be real while the extracted interpretation changes the amount, actor, condition or scope. Round 3 separates evidence location from interpretation support. On the initial benchmark the five false confirmations observed in Round 2 were eliminated, at the cost of two false negatives. The later holdout makes the remaining recall problem explicit.

### 02 · Risk-aware ScopeRadar

Category weights: scope/constraints 25%, functional/other 20%, budget 15%, deadline 15%, acceptance 10%, responsibility 10%, design 5%. Weighted readiness is computed over tracked categories; missing category coverage remains visible and prevents a ready gate. Critical blockers override a high completeness score. Within critical/noncritical groups, questions are ranked by `P = 0.5I + 0.3D + 0.2U`, with impact, downstream dependency and urgency each on a 1–5 scale. These are transparent planning heuristics, not calibrated risk predictions.

**Recorded example — same completeness, different risk:**

| Synthetic scenario | Raw completeness | Weighted readiness | Gate |
| --- | ---: | ---: | --- |
| R03 · Visual preferences unclear | 85.71% | 95% | Review required |
| R04 · Project boundaries missing | 85.71% | 75% | Blocked |
| R02 · Maximum expenditure missing | 93.33% | 85% | Blocked |

Source: [`risk_system_outputs.csv`](tests/risk_benchmark/results/risk_system_outputs.csv). These are actual Round 3 fixture outputs; no matching Round 2 gate comparison is claimed. High raw completeness no longer overrides a critical blocker.

### 03 · Advanced ClarifyLoop

Contextual review uses the question, answer, original request, linked requirement, confirmed decisions and relevant prior or coordinated answers. It distinguishes relevant, incomplete, irrelevant, conflicting and uncertain responses. AI-assisted review fails closed when verification is unavailable; rule-only review retains deterministic safeguards. Explicit human approval is required before updating scope, and coordinated updates are validated before being applied together. Decisions are recorded in clarification history.

**Why this matters:** a fluent answer may still be irrelevant, incomplete or contradictory. Round 3 checks the answer against the selected question and prior decisions, not just its format. For example, a proposed budget without a currency remains unresolved, and conflicting related answers cannot be applied automatically. The initial comparative suite blocked 2/2 conflict cases compared with 0/2 in Round 2.

## Evaluation and testing

> **Eligibility notice:** The benchmark figures in this section are preliminary historical evidence, not claimed as eligible Round 3 work. Written organizer confirmation is outstanding. See the evaluation eligibility note below.
### Evaluation design and evidence levels

| Evaluation | Scope | Completed evaluations | Interpretation |
| --- | --- | ---: | --- |
| Original comparative benchmark | 60 cases × LLM-only, Round 2, initial Round 3 | 180 | Matched comparison with draft synthetic labels |
| Corrected regression | 20 evidence + 20 clarification cases | 40 | Known-case regression, not independent generalization |
| Risk-aware readiness | 18 synthetic scenarios | 18 | Functional consistency with draft expectations |
| Locked holdout | 30 additional cases, corrected Round 3 only | 30 | Two reviewer sheets, adjudicated labels; no Round 2 holdout comparison |
| **Total** | Repeated evaluations across systems and stages | **268** | Not 268 unique samples |

### Local regression verification

The full suite before the final webmail navigation fix passed **361 backend tests + 64 subtests**, and **79 frontend tests** (440 tests in total, excluding subtests). The 25 authentication tests were rerun with authentication enabled and passed; they are already included in the backend count. The Vite production build succeeded (1.67 seconds). After the final Gmail/Outlook link fix, the user confirmed working navigation; a full post-fix suite and all live production workflows are not independently verified here. Earlier API smoke tests passed 12/12 in rule-only, pre-authentication mode; nine mocked provider-fallback tests are part of the backend regression suite. Mocked outages are not evidence of real provider uptime.

```cmd
cd backend
set BR_NLI_ENABLED=1
set BR_AUTH_REQUIRED=0
python -m pytest -q
set BR_AUTH_REQUIRED=1
python -m pytest -q test_workspace_auth.py
```

The authentication opt-out is **only** for legacy regression tests. Keep it enabled when running the application or deploying.

```cmd
cd ..\frontend
node --test tests/*.test.mjs
npm run build
```

### Final-release verification status

The 440 primary tests and 64 subtests are historical local results from before the webmail fix, not a fresh-clone final-release result. The post-fix full suite, dependency audit and final commit hash remain to be recorded. Follow [the release verification checklist](docs/round3/release-verification.md); retain the actual timestamped output and commit ID, then update the counts only if the new results support them.

### Comparative module benchmark (60 synthetic cases × 3 systems)

Original comparison: 20 EvidenceGuard, 20 ScopeRadar and 20 ClarifyLoop cases per system. Results use draft synthetic labels, not independently verified real-client ground truth. All 180 final case evaluations completed; 15 historical failed evaluations were recovered. LLM-only and live Round 3 clarification used Groq `openai/gpt-oss-20b`. Local module checks and provider calls measure different execution paths, not full application latency.

| Metric | LLM-only | Round 2 | Round 3 (initial) |
|---|---:|---:|---:|
| EvidenceGuard accuracy | 100% | 75% | 90% |
| EvidenceGuard precision | 100% | 66.67% | 100% |
| EvidenceGuard recall | 100% | 100% | 80% |
| False confirmations (10 negative cases) | 0 | 5 | 0 |
| Scope gap precision / recall | 100% / 100% | 100% / 98% | 100% / 98% |
| Critical-gap precision / recall | 67.50% / 96.43% | 100% / 89.29% | 100% / 89.29% |
| ClarifyLoop accuracy | 85% | 60% | 95% |
| Incorrect answer approvals (10 negative cases) | 1 | 8 | 0 |
| Provider attempts across benchmark | 73 | 0 | 16 |

### Reliability and latency trade-offs

| Mean successful module evaluation | LLM-only | Round 2 | Round 3 (initial) |
| --- | ---: | ---: | ---: |
| EvidenceGuard | 1,451.74 ms | 30.19 ms | 155.73 ms |
| ScopeRadar | 1,578.84 ms | 2.02 ms | 1.94 ms |
| ClarifyLoop | 1,239.74 ms | 1.41 ms | 1,282.06 ms |

Round 3's stronger semantic and contextual checks take longer than the simpler Round 2 checks. The original comparison completed all 180 cases after retries; 15 historical failed evaluations are retained in the logs. EvidenceGuard and ScopeRadar used no external provider calls in the Round 3 module benchmark. ClarifyLoop used contextual provider calls when required. These are module timings, not page-load or production service timings.

The initial Round 3 ScopeRadar aggregate metrics match Round 2 on this benchmark; this does not demonstrate improved critical-gap accuracy. Risk-aware behavior was checked separately. Initial Round 3 used 78.08% fewer provider attempts than LLM-only in this module-level experiment (including retries), not a measured end-to-end cost saving.

### Why a hybrid architecture instead of LLM-only?

LLM-only won the original evidence-accuracy comparison (20/20 versus 18/20) and the current evidence holdout has poor recall (1/5 supported interpretations confirmed). There is no basis to claim superior semantic accuracy. The design objective is different: auditable deterministic checks, explicit uncertainty and human approval, risk-gated readiness, and fewer external calls. The original three-module experiment recorded **16 versus 73 provider attempts (78.08% fewer, including retries)**. This is a preliminary module-level observation, not a measured end-to-end cost reduction or production result. The hybrid can be valuable where unsupported confirmations are costly, but missed valid requirements still impose review effort. A larger, independently labelled comparison is needed.

### Corrected regression and risk checks

After investigating known failures, the corrected EvidenceGuard and ClarifyLoop each scored 20/20 on their original cases (zero false positives). These are regression results on known cases, not holdout accuracy. The separate 18-case risk consistency suite matched 18/18 draft gate expectations, 8/8 dependency precedence pairs and 4/4 readiness pairs without provider calls. Risk labels were not independently reviewed, so these counts are not validated predictive accuracy.

### Locked 30-case holdout (corrected Round 3 only)

Two reviewer label sheets agreed on 29/30 cases; one disagreement was adjudicated before evaluation. The lock manifest preserves hashes; independence is procedural, not verified by software. Results:

| Module | Holdout outcome |
|---|---|
| EvidenceGuard (10) | Accuracy 60%; precision 100%; recall 20%; 4 false negatives, 0 false confirmations. |
| ScopeRadar (10) | Gap precision/recall 100%/100%; critical precision/recall 100%/80%; two critical gaps missed. |
| ClarifyLoop (10) | Accuracy, precision and recall 100%; both conflict cases blocked. |

The holdout reveals a meaningful EvidenceGuard recall limitation and remaining critical-gap misses. No comparative holdout was run for LLM-only or Round 2. Results are small synthetic samples and cannot establish real-world accuracy. **268 completed scenario evaluations** = 180 comparison + 40 corrected regression + 18 risk consistency + 30 holdout; this is not 268 unique cases. The original and risk labels still await independent review. A temporary testing credential change occurred during live benchmarking; the provider model was retained. Original records and timestamps are preserved in the repository.



### Evaluation transparency

The benchmark datasets, evaluation methodology, execution records and regression results are available in the repository for transparency and reproducibility. All reported results should be interpreted within their documented experimental conditions. Competition eligibility and scoring remain subject to the organizers' rules and confirmation.

### Reproduce / inspect

| Location | Contents |
|---|---|
| [`tests/README.md`](tests/README.md) | Comparative benchmark instructions and methodology |
| [`tests/results/summary.json`](tests/results/summary.json) | Original three-system comparison |
| [`tests/results_corrected_v1/summary.json`](tests/results_corrected_v1/summary.json) | Corrected evidence regression |
| [`tests/results_corrected_clarify_v1/summary.json`](tests/results_corrected_clarify_v1/summary.json) | Corrected clarification regression |
| [`tests/risk_benchmark/`](tests/risk_benchmark/) | Risk consistency cases and results |
| [`tests/holdout/`](tests/holdout/) | Holdout inputs, review sheets, label lock and evaluation |
| [`tests/e2e/`](tests/e2e/) | Earlier rule-only API smoke suite |

Use `v1.0.3-round2` as the baseline and follow the benchmark READMEs for matching systems, models and case sets. Live benchmarks consume provider quotas. Do not publish credentials or private requests.

## Post-build feedback
Nine form responses (4 freelancers, 4 students and 1 developer) were collected after deployment. All nine responses, including a uniformly negative response, are included. This small self-reported sample is exploratory, not a controlled benchmark or an evaluation of the final deadline validation.

| Evaluation parameter | Mean / 5 | Median / 5 |
| --- | ---: | ---: |
| Navigation | 3.89 | 4 |
| Classification clarity | 4.11 | 4 |
| EvidenceGuard usefulness | 4.11 | 4 |
| ScopeRadar question relevance | 4.11 | 5 |
| ClarifyLoop usefulness | 4.00 | 4 |
| Project brief usefulness | 4.00 | 4 |
| **Overall (54 ratings)** | **4.04** | **4** |

| Willingness to use for a real project | Count | Share |
| --- | ---: | ---: |
| Yes | 6 | 66.67% |
| Maybe | 2 | 22.22% |
| No | 1 | 11.11% |

ScopeRadar has the highest median and navigation has the lowest mean. The results support further exploration of onboarding and workflow clarity, not a claim of broad market validation.

### Feedback to implementation

| Round 2 feedback | Round 3 response |
| --- | --- |
| First-time guidance and easier navigation | Replayable guided walkthrough and simplified demo entry |
| Clearer verification and decisions | Combined evidence search, plain-language explanations and contextual answer review |
| More useful prioritization | Risk-weighted readiness and explicit blocker gates |
| Improved export discovery and sharing | Compose links, automatic copying of long drafts and existing export controls |
| Better multi-project management and document support | Tab-scoped recovery implemented; persistent project management and uploads remain roadmap work |

The original nine responses are not a new Round 3 satisfaction survey; no post-upgrade satisfaction improvement is claimed.

---

---

## Try it as a judge
Open the live application and choose **Try an example**. No demo credentials are needed. Select a built-in request and run an analysis. Open EvidenceGuard to inspect source evidence, ScopeRadar to identify blockers, and ClarifyLoop to review answers. Export the resulting brief from Project Brief. Sign in or register to analyse your own request. The demo is isolated and limited to built-in sample requests; AI-assisted analysis is subject to provider availability and quotas. Rule-only mode is available as an alternative.

**Cold-start and guest access:** On Render Free, the service can spin down after inactivity and local SQLite changes are lost when the service restarts, redeploys or spins down ([Render documentation](https://render.com/docs/free)). Before a scheduled demonstration, open the [backend health endpoint](https://briefready-backend-gupo.onrender.com/health) and [proxied health endpoint](https://briefready-kappa-sage.vercel.app/api/health); confirm successful responses, then test Try an example in a clean private browser. Do not share account credentials. A health response alone does not verify NLI or guest access. No continuous uptime or account persistence is promised.

### Recommended judge demonstration

| Step | Action | What to observe |
| --- | --- | --- |
| 1 | Select Try an example, then Analyse requirements. | Guest access without credentials. |
| 2 | Inspect EvidenceGuard and ScopeRadar. | Source evidence, uncertainty and high-impact blockers. |
| 3 | Enter a vague or conflicting sample answer, then a concrete answer. | Contextual review, validation and human approval. |
| 4 | Review the updated brief and export it. | Traceable decisions, downloadable report and checklist. |
| 5 | Repeat in rule-only mode. | A limited fallback workflow without AI provider calls. |

## Explore the website — step-by-step user guide
<div align="center">

![Four-stage illustrated workflow](docs/round3/workflow-preview.png)

*Rendered preview of the animated How it works section; illustrative, not a live execution capture.*

</div>

### 1. Homepage and workspace

Open [BriefReady](https://briefready-kappa-sage.vercel.app). Select **Try an example** to enter the isolated demo without credentials, or **Start analysing** to sign in and use your own request. Google sign-in and email/password registration are supported. The demo is intended for built-in sample requests. Loading an example does not itself trigger an AI analysis.

Choose **AI-assisted analysis** or **Rule-only analysis**, then click **Analyse requirements**. Read the actual mode and any provider notices in the returned report. The homepage includes animated illustrations, a guided workflow and a clear judge-access notice. Use fictional requests on the public demo.

### 2. Navigate the dashboard

Use the hamburger menu beside the BriefReady logo to open the workspace sidebar. The seven destinations provide separate views of the same project report.

| Workspace | What to explore |
| --- | --- |
| **Overview** | Requirement counts, status charts, completeness, risk-aware readiness and recommended next steps. |
| **EvidenceGuard** | Search and filter requirements; inspect source quotations and verification reasons. |
| **ScopeRadar** | Review critical blockers, weighted readiness, category coverage and prioritized client questions. |
| **ClarifyLoop** | Review individual or coordinated answers, approve decisions and inspect history. |
| **Project brief** | Review and edit the brief, export documents or open an email draft. |
| **Deliverables** | Track confirmed implementation tasks and download the checklist. |
| **Settings** | Theme, session checks, help and account/logout controls. |

The first-time guide can be replayed using the flag icon; the TT button introduces Team TechTitans.

### 3. Overview — understand readiness

Review **Confirmed**, **Unclear** and **Missing** counts. Completeness measures the fraction of tracked requirements that are confirmed, while risk-aware readiness accounts for category weights and blocker gates. Neither is a guarantee of project feasibility. Follow the recommended action to inspect evidence or clarify unresolved decisions.

### 4. EvidenceGuard — verify the original request

Use the combined search and selection controls to find a requirement. Read the source quotation and plain-language review explanation; open **How was this checked?** for the technical details. An exact source match alone is not proof of entailment. Unsupported or uncertain interpretations should remain under review. An NLI model score is not a calibrated confidence guarantee.

### 5. ScopeRadar — prioritize what remains unresolved

Compare raw completeness, weighted readiness and tracked category coverage. Inspect critical blockers even when the percentage looks high. Read question priorities and reasons, and copy the questions or open ClarifyLoop. Risk ordering is a heuristic and can miss contractual or contextual dependencies.

### 6. ClarifyLoop — resolve uncertainty with approval

Select an unresolved question, optionally explore AI suggestions and enter the actual client's answer. Provide concrete values (for a budget, include amount and currency) and resolve conflicts with prior decisions. Review the answer and warnings before explicitly approving. Coordinated clarification allows related answers to be checked and applied together, subject to approval. An incomplete, conflicting or unverified answer does not become confirmed merely because it was typed. After a successful approval, inspect the updated report and clarification history.

### 7. Project brief — review, export and share

Review the generated brief, including evidence, unresolved decisions and approved answers. Edit the text if needed; editing prose does not independently verify or update the underlying requirements. Use the export controls for TXT, Markdown or browser-print PDF. **Email brief** opens Gmail, Outlook or the default mail application. Short messages can be prefilled; longer drafts are copied for pasting. Attach files manually and review the recipient and message before sending. No email is sent automatically by BriefReady.

### 8. Deliverables and settings

Track confirmed implementation tasks separately from requirements completeness. Use the theme toggle, session check and guided help as needed. Active tab-scoped recovery may restore permitted project data after refresh, but expired or lost server sessions cannot be revived by browser storage. Export before logging out, clearing the project or leaving the workspace.

> **Screenshot status:** The walkthrough intentionally omits earlier module captures rather than represent them as the final production UI. The workflow illustration above is a rendered preview. Final live screenshots have not yet been supplied. See the [live application](https://briefready-kappa-sage.vercel.app) and the [release checklist](docs/round3/release-verification.md) for capture and Git verification instructions.

---

## Features
| Capability | What it does |
|---|---|
| AI-assisted and rule-only analysis | Extracts candidate requirements with a configurable Groq/Gemini fallback, or uses deterministic analysis without AI provider calls. |
| EvidenceGuard | Links evidence to the original request; verifies spans and interpretation; checks quantitative and semantic consistency; retains uncertain cases for human review. |
| ScopeRadar | Reports raw completeness, weighted readiness, tracked category coverage, critical blockers, dependencies and prioritized clarification questions. |
| ClarifyLoop | Reviews answer relevance, specificity and consistency; detects conflicts; supports suggestions, individual and coordinated approvals, and clarification history. |
| Workspace | Google sign-in, email/password registration and login, and isolated demo access; server-side session ownership checks. |
| User experience | Guided tour, responsive light/dark interface, searchable evidence, status charts, animated onboarding and tab-scoped recovery. |
| Deliverables | Editable project brief and checklist; PDF, Markdown and TXT export; Gmail, Outlook and default mail compose links. Long drafts can be copied for pasting, and PDFs are attached manually. BriefReady does not send email automatically. |

---

## Architecture
![BriefReady system architecture](docs/architecture.svg)

The React/Vite frontend is hosted on Vercel. A FastAPI backend on Render validates requests and workspace access. The backend extracts candidate requirements, verifies them, computes scope risks and accepts clarification answers only through a human-approved workflow. Approved changes refresh the report and brief. The optional local NLI verifier uses a CPU ONNX MobileBERT MNLI model; it does not call an external AI provider. AI extraction and contextual answer review use protected provider calls. Workspace tokens and project reports are held in memory; email/password account records use SQLite. The browser can restore permitted tab-scoped state during an active session.

### Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, custom CSS, SVG |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| AI providers | Groq primary, Google Gemini fallback |
| Semantic model | MobileBERT MNLI, ONNX Runtime, Tokenizers |
| Account storage | SQLite; persistent storage required for durability |
| Deployment | Vercel frontend, Render backend, GitHub |
| Testing | pytest, Node test runner, module benchmarks and API smoke tests |

### Repository structure

```text
BriefReady/
├── backend/
│   ├── main.py                  # API and session orchestration
│   ├── ai_engine.py             # Provider integration and fallback
│   ├── evidence_guard.py        # Source and interpretation checks
│   ├── semantic_verifier.py     # Optional local NLI
│   ├── scope_radar.py            # Scope and gap detection
│   ├── risk_readiness.py         # Weighted readiness and gates
│   ├── clarify_loop.py           # Approved requirement updates
│   ├── answer_review.py          # Answer validation
│   ├── contextual_answer.py      # Contextual AI review
│   ├── workspace_auth.py        # Authentication and demo access
│   ├── account_store.py         # SQLite account storage
│   ├── requirements*.txt
│   └── test_*.py
├── frontend/
│   ├── src/                     # React UI, API and workspace helpers
│   └── tests/                   # Node regression tests
├── tests/                       # Comparative, corrected, risk and holdout evaluations
├── docs/                        # Architecture and walkthrough images
└── README.md
```

## Run locally (Windows CMD)
Prerequisites: Python 3.13 (tested), Node.js/npm, Git. Use the repository's existing dependency files.

```cmd
git clone https://github.com/sujithmalladi/BriefReady.git
cd BriefReady
py -3.13 -m venv backend\.venv313
backend\.venv313\Scripts\activate.bat
cd backend
python -m pip install -r requirements.txt -r requirements-workspace.txt
python -m pip install -r requirements-semantic.txt
python setup_semantic_model.py
```

Create `backend/.env` using the existing `.env.example` as a starting point. Add your own credentials locally; do not commit this file. Example configuration (placeholders only):

```dotenv
AI_PRIMARY_PROVIDER=groq
GROQ_API_KEY=YOUR_GROQ_KEY
GROQ_MODEL=openai/gpt-oss-20b
GEMINI_API_KEY=YOUR_GEMINI_KEY
GEMINI_MODEL=YOUR_AVAILABLE_GEMINI_MODEL
BR_AUTH_REQUIRED=1
BR_NLI_ENABLED=1
BR_GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID
```

NLI dependencies and model setup are optional; set `BR_NLI_ENABLED=0` if not installed. Rule-only analysis does not require AI provider credentials. Google sign-in requires an OAuth Web Client ID and authorized JavaScript origins for the actual frontend URL, including `http://localhost:5173` for development. No Google client secret or email-sending OAuth scope is needed in the frontend.

In the backend directory:

```cmd
set BR_AUTH_REQUIRED=1
set BR_NLI_ENABLED=1
python -m uvicorn main:app --reload --port 8000
```

Open a second CMD at the repository root:

```cmd
cd frontend
npm ci
npm run dev
```

Set `VITE_GOOGLE_CLIENT_ID` in `frontend/.env.local` to the same public Web Client ID. Restart Vite after changing it. Open the URL printed by Vite (normally `http://localhost:5173`). The frontend uses `/api` by default; retain the existing local proxy configuration. Use `VITE_API_BASE_URL` only if a different API base is needed and configure HTTPS/CORS accordingly.

## API reference
See the [live OpenAPI specification](https://briefready-backend-gupo.onrender.com/docs) for the complete current schema and authentication requirements. Requests to protected workspace endpoints require a valid server-issued bearer token; a session ID alone is not sufficient authorization when authentication is enabled.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Service health check |
| POST | `/analyse` | Create a project analysis |
| GET | `/session/{session_id}` | Retrieve the current report for an authorized workspace |
| POST | `/suggestions/{session_id}` | Generate or retrieve advisory answer options |
| POST | `/clarify/{session_id}` | Apply an approved clarification |
| POST | `/manual-evidence/{session_id}` | Submit approved manual evidence in rule-only mode |

Example request body for `/analyse` (personal workspace):

```json
{
  "request_text": "Build a restaurant website with menu viewing and table booking.",
  "manual_mode": false
}
```

Do not publish real session tokens, API credentials or private requests. Refer to Swagger for the authentication and coordinated-approval schemas.

## Deployment
- Frontend: Vercel, root `frontend`, production build `npm run build`, output `dist`; configure `VITE_GOOGLE_CLIENT_ID`, preserve the API rewrite and rebuild. Production origin: `https://briefready-kappa-sage.vercel.app`.
- Backend: Render, root `backend`; build `pip install -r requirements.txt -r requirements-semantic.txt && python setup_semantic_model.py`; start `python -m uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1 --no-access-log`. Use `/health` for health checks. Workspace dependencies must be included via `requirements.txt` (or explicitly installed).
- Set `BR_AUTH_REQUIRED=1`, backend provider keys and the Google Client ID on the backend. Enable NLI only when the model is available and runtime memory is sufficient. Never expose provider keys in `VITE_` variables.
- Use a private persistent volume and `BR_ACCOUNT_DB` pointing to a database file on that volume for durable account records. On an ephemeral filesystem, accounts may be lost on restart/redeployment. Current project and authentication sessions are in memory and require a single backend worker/instance; they expire or are lost on restart. Public production persistence and NLI performance are not established by the local test results.

---

## Limitations and roadmap
| Current limitation | Planned improvement |
|---|---|
| Conservative semantic verification can miss valid paraphrases and explicit prohibitions. | Improve sentence-context handling, negation and entailment; evaluate on newly labelled cases. |
| Criticality is driven by category heuristics; contractual dependencies can be missed. | Add contextual dependency and risk inference with independent review. |
| Account storage depends on durable hosting; project sessions are temporary. | Durable database, multi-project storage, version history and account recovery. |
| Email addresses for password registrations are not verified; no automatic reset workflow. | Verified registration, secure reset and account-management controls. |
| Request input is text-based; external providers process requests in AI mode. | Consent-aware document upload, secure client collaboration and private processing options. |
| Email sharing opens a compose window; the user sends and attaches files. | Optional consent-based integrations, templates, Jira/Notion export and collaboration. |

Do not treat the current prototype as a production-grade identity system or submit sensitive client information without authorization. The project brief remains subject to human review. Google sign-in was reported working on the deployed site; production NLI, account persistence, guest access after restart and remaining live smoke checks require separate verification.

## Development and third-party disclosures

### AI-assisted development and reuse

We used ChatGPT (OpenAI) to assist us with system architecture, code development, debugging, UI improvements, automated testing, benchmark design and project documentation.

Our application uses Groq and Gemini APIs for AI-assisted analysis and an optional third-party NLI model for semantic evidence verification. These are application components and are separate from the AI assistance used during development.

As a team, we reviewed and integrated the generated code, implemented improvements, conducted testing, evaluated results and managed deployment. Our Round 3 implementation builds upon the existing Round 2 codebase.

We acknowledge the third-party libraries, models, frameworks and external resources used throughout development. We take responsibility for the final implementation, technical decisions, evaluation results and submitted deliverables.

Any additional AI tools, reused code, templates or external assets will be disclosed following our final attribution and licence review.

### Third-party model and library notices

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for upstream attribution, licence status, and required verification. In particular, the Google MobileBERT parent is Apache-2.0, but the Typeform MNLI model card does not establish its own licence and the Xenova ONNX conversion does not display an explicit licence. Do not assume permission to redistribute or publicly deploy the derived model from the parent licence alone. Obtain clarification or use a verified appropriately licensed alternative before claiming compliance; disable the optional model if permission cannot be established. Any such change must be disclosed and re-tested and the existing NLI-on results must not be represented as the new production configuration.

## Team TechTitans
| Member | Agreed original contribution area | Associated modules |
| --- | --- | --- |
| Malladi Sujith Babu (leader) | Architecture, structured AI extraction, provider integration and system integration | `ai_engine.py`, `decision_assist.py`, `schemas.py` |
| Rajesh Kumar Reddy Kasireddy | Frontend, navigation, responsive UI/UX and export interface | `App.jsx`, `index.css`, `api.js` |
| S T Yeshwanth | Backend APIs, sessions, security and clarification workflow | `main.py`, `security.py`, `clarify_loop.py` |
| Akkala Vijay Kiran Reddy | Evidence verification, contextual scope analysis, regression testing and deployment | `evidence_guard.py`, `scope_radar.py`, `verify_release.py` |

All project files were uploaded to GitHub by our team leader, Malladi Sujith Babu, who managed the repository and committed changes on behalf of Team TechTitans. These are agreed responsibility areas and related modules, not claims of exclusive file authorship. Remaining integration, manual analysis, brief generation, domain templates, readiness and regression tests were shared work.

The Round 3 implementation was pushed in `2f8d9c9` and followed by the webmail navigation fix and documentation updates. See Git history for the latest revision. The original Round 2 tag is preserved.

### Final fresh-clone verification

The final implementation commit (`295050e`) was verified using
a fresh GitHub clone, a clean Python 3.13.3 virtual environment
and a clean npm installation.

All 440 primary automated tests and 64 additional subtests
passed successfully.

[Final Round 3 verification](docs/round3/verification.txt)

---

<div align="center">

**Understand first. Clarify next. Build with confidence.**

[Launch BriefReady](https://briefready-kappa-sage.vercel.app) · [Source repository](https://github.com/sujithmalladi/BriefReady) · [API documentation](https://briefready-backend-gupo.onrender.com/docs)

*Developed by Team TechTitans for the TryHackingMe Hackathon 2026.*

</div>

