<div align="center">

# BriefReady

**Great projects begin with clarity.**

AI-powered requirements intelligence that transforms vague client requests into evidence-linked, human-reviewed project briefs.

[**Launch BriefReady**](https://briefready-kappa-sage.vercel.app) · [API documentation](https://briefready-backend-gupo.onrender.com/docs) · [Source repository](https://github.com/sujithmalladi/BriefReady)

![Round](https://img.shields.io/badge/TryHackingMe-Round%202-4338CA)
![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-2563EB)
![Backend](https://img.shields.io/badge/Backend-FastAPI-047857)
![Review](https://img.shields.io/badge/Human%20approval-Required-475569)

**Team TechTitans · TryHackingMe Hackathon 2026**

**Final release:** [`v1.0.3-round2`](https://github.com/sujithmalladi/BriefReady/tree/v1.0.3-round2) · `646b40f` · 97 automated tests passed


</div>

## Contents

[Overview](#overview) · [Live demo](#try-the-application) · [Website walkthrough](#explore-the-website--step-by-step-user-guide) · [Core modules](#core-modules) · [Architecture](#architecture) · [Local setup](#run-locally) · [API](#api-reference) · [Deployment](#deployment) · [Testing](#testing) · [Limitations](#security-privacy-and-operational-limitations) · [Round 3 roadmap](#round-3-roadmap--proposed-not-implemented) · [Team](#team-techtitans)

## Overview

A client request can sound clear while leaving important decisions unresolved. Developers may begin implementation without agreed requirements, measurable acceptance criteria, budgets or delivery timelines. This creates avoidable rework, scope creep and disagreements.

BriefReady helps clients and development teams identify these gaps before implementation. It combines structured AI extraction with rule-based verification, domain-aware scope checks and explicit human approval. The result is an actionable project brief, with traceability to the original client request and subsequent approved clarifications.

BriefReady is a decision-support tool, not an autonomous contract or requirements approval system.

### Round 2 reliability corrections

The tested release uses Groq (`openai/gpt-oss-20b`) as primary and Gemini (`gemini-3.5-flash-lite`) as fallback. The previous Gemini 3.8 Flash configuration returned HTTP 503 even for a simple prompt; the replacement passed local extraction, contextual gap and simulated-Groq-failure tests. If both providers fail, extraction can fall back to rules and other decisions can be clarified manually. The fixed maximum-budget question now uses two deterministic editable templates rather than invented AI estimates. Common non-answers, unfilled standard placeholders and unrecognised or invalid date formats for the fixed delivery/launch question are rejected before approval. Deadline validation also rejects recognised past dates and common past-relative expressions, using the current date in IST (UTC+05:30). These are limited deterministic checks, not complete semantic verification.

## Try the application

**Live website:** [briefready-kappa-sage.vercel.app](https://briefready-kappa-sage.vercel.app)

No account is required. Select **Try an example** to populate a sample request, or select **Start analysing** to enter your own. On free-tier hosting, the first request after inactivity can take longer while the backend starts. If AI services or quotas are unavailable, rule-only analysis remains available.

Example input:

> Build a portfolio website with a project gallery, contact form and downloadable resume. It should have a modern design.

The following is an illustrative classification, not a recorded benchmark result:

| Requirement or decision | Classification | Reason |
| --- | --- | --- |
| Portfolio website | Confirmed | Explicitly requested scope |
| Project gallery | Confirmed | Explicitly requested functionality |
| Contact form | Confirmed | Explicitly requested functionality |
| Downloadable resume | Confirmed | Explicitly requested functionality |
| Modern design | Unclear | Subjective preference without measurable criteria |
| Maximum budget | Missing | No budget supplied |
| Delivery deadline | Missing | No launch date supplied |
| Acceptance criteria | Missing | Decision not supplied |

Actual results depend on the request, the extraction output and the subsequent validation checks.

## Explore the website — step-by-step user guide

You do not need to clone the repository, install software or supply your own API key to explore the public demo. Open [BriefReady](https://briefready-kappa-sage.vercel.app) in a browser. Use fictional client requests only.

### 1. Homepage and analysis workspace

![BriefReady homepage in dark mode](docs/screenshots/homepage-dark.png)

*Figure 1. The Round 2 landing page, with direct access to the workspace and a sample request. The preview below the hero is labelled illustrative in the application.*

![Project workspace with analysis mode selection](docs/screenshots/workspace.png)

*Figure 2. The workspace before entering a request. The example selector, input area and two analysis modes are visible.*


1. Select **Start analysing** to enter your own project request, or **Try an example** to load a sample into the workspace. Loading a sample does not itself submit an AI request.
2. In the **Client project request** panel, describe the project in plain language. Include features, restrictions, budget and timeline when known. The sample selector provides additional project types.

3. Choose **AI-assisted analysis** for structured AI extraction and contextual questions, or **Rule-only analysis** for a limited non-AI workflow.
4. Click **Analyse requirements**. The processing screen shows actual response states. After a successful report is received, three completion checkmarks appear and Overview opens.
5. Check whether the dashboard says AI-assisted or Manual/rule-only. Read any notice: a quota or provider failure can cause partial AI analysis or rule-only fallback.

### 2. Open the hamburger menu

After an analysis, click the three-horizontal-line menu (☰) beside the BriefReady logo to reveal the workspace sidebar. Select any module to navigate; the menu closes after selection. The breadcrumb identifies the active module. The sidebar contains the following seven destinations:

![Expanded workspace navigation menu](docs/screenshots/navigation-menu.png)

*Figure 3. The final collapsible navigation drawer, showing all seven dashboard sections and the pending-question badge.*

| Menu item | What to explore | What you can do |
| --- | --- | --- |
| **Overview** | Project readiness at a glance | Review classifications, completeness, evidence coverage, blockers and next actions. |
| **EvidenceGuard** | Original request and extracted requirements | Filter by status and inspect exact supporting quotations or approved answers. |
| **ScopeRadar** | Missing decisions and unresolved scope | Review priorities, critical blockers and client questions; copy questions or open clarification. |
| **ClarifyLoop** | Human-approved decision workflow | Explore optional AI answer suggestions, enter actual client answers and approve updates. |
| **Project brief** | Editable project specification | Review, edit, copy, restore and export the brief/report. |
| **Deliverables** | Confirmed implementation tasks | Check off completed tasks, copy or download the checklist. |
| **Settings** | Appearance, session and help | Switch themes, check session, access exports, review privacy guidance and clear the project. |

### 3. Overview — understand project readiness

![Overview dashboard for a portfolio website analysis](docs/screenshots/overview.png)

*Figure 4. Actual portfolio website analysis using Groq (`openai/gpt-oss-20b`): 4 confirmed, 1 unclear and 10 missing requirements, 26.67% completeness, 5 critical blockers and 11 pending clarifications. These are results for this sample, not a performance benchmark.*

- Review the four summary cards: **Confirmed**, **Unclear**, **Missing** and **Completeness**.
- Read the readiness status, critical blocker count and pending clarification count.
- Inspect category readiness, evidence coverage and clarification progress. These are complementary measures, not a guarantee that a project is safe or ready to implement.
- Follow the recommended next step or open the relevant module card. The counts and completeness update when an approved clarification changes the report.

### 4. EvidenceGuard — inspect the supporting evidence

![EvidenceGuard with original source quotation highlighted](docs/screenshots/evidenceguard.png)

*Figure 5. Selecting the portfolio website requirement highlights its exact quotation in the original client request and displays the evidence source and review reason.*

1. Open **EvidenceGuard** from the menu.
2. Inspect the **Original client request** and **Extracted requirements** panels.
3. Use **All**, **Confirmed**, **Unclear** or **Missing** to filter requirements.
4. Select a requirement to inspect its source quotation and review reason. Original-source evidence can be highlighted in the client request. A missing decision has no original evidence confirming it; a contextual quote may establish relevance only.
5. Review excluded AI extractions when present. These are audit information, not actionable scope or part of the completeness score. Exact quotation matching does not establish semantic correctness.
6. In rule-only mode, manual evidence selection is available subject to the interface's approval and session restrictions (before clarification begins). Select real original text rather than inventing evidence.

### 5. ScopeRadar — identify what the client has not decided

![ScopeRadar completeness, critical blockers and client questions](docs/screenshots/scoperadar.png)

*Figure 6. ScopeRadar displays the portfolio project's 26.67% completeness and five critical blockers, including budget, deadline, acceptance criteria, branding and hosting decisions.*

1. Open **ScopeRadar**. Check **Requirement completeness** and **Critical blockers**.
2. Read **Client questions**, their priorities and the reasons for asking. Typical decisions include budget, deadline, acceptance criteria, responsibilities, security and domain-specific functionality.
3. Distinguish unclear stated requirements from missing decisions. Questions are not additional approved requirements.
4. Use **Copy questions** to share the questions with the client, or select a question's clarification action to continue in ClarifyLoop.

ScopeRadar combines domain templates with optional contextual AI gap detection. If contextual generation is unavailable, template-based questions remain usable.

### 6. ClarifyLoop — resolve questions with human approval

![ClarifyLoop pending questions and progress](docs/screenshots/clarifyloop.png)

*Figure 7. Updated ClarifyLoop before approval: 11 questions pending, with an expandable read-only original client request above the progress panel.*

1. Open **ClarifyLoop** and select an item in **Pending questions**. Read the question, its reason and priority. Expand **Original client request** to review the source without switching tabs.
2. For AI-assisted sessions, optionally select **Generate AI suggestions** under **Explore possible answers**. Compare the options, advantages and trade-offs. Cached suggestions may be reused until the report context changes.
3. Use a suitable option as a draft or type your own answer in **Client answer**. Replace any placeholders with the actual client's decision. Suggestions are not approved automatically.
4. Tick **Human approval required** only after confirming the answer is accurate and represents the client's decision.
5. Select **Approve and update brief** to apply the answer, or **Approve & next** to apply it and move to the next pending question. The final question offers **Approve & finish**. Previous/Next navigation alone does not approve an answer.
6. Check the updated **Clarification history** and return to Overview to review the new requirement counts and completeness. If AI suggestions fail, you can still enter an actual answer manually.

For the standard maximum-budget question, provide a concrete amount and currency. In the corrected demonstration, `my maximum budget is 25000` was rejected and `my maximum budget is 25000 rupees` was accepted after explicit approval. The format check is not full semantic validation.

![Budget format validation](docs/screenshots/budget-validation.png)

*Budget without a currency is rejected, leaving the question unresolved.*

<details>
<summary>Historical budget suggestion failure — development example</summary>

![Earlier budget suggestion failure](docs/screenshots/budget-suggestions.png)

*Earlier capture: generated options were rejected when they lacked the required literal placeholders. Subsequent direct tests reproduced this mismatch. This screenshot is historical, not the current behaviour.*

</details>

The fixed maximum-budget question provides two predefined options: a fixed budget ceiling and a budget including contingency. Both use `[amount] [currency]` and make no provider call to generate the templates. Other questions retain optional AI assistance. Replace placeholders before approval. Common non-answers such as `idk lol` and `not sure` are rejected. For the fixed delivery/launch question, enter a recognisable date or duration (for example, `31 January 2027` or `Within 3 weeks`); invalid calendar dates such as `31 February 2027` are rejected. Leave undecided questions unresolved.

Deadline validation rejects recognised dates before today, expired month/year targets and common past-relative expressions such as `Yesterday` and `3 weeks ago`. Today and future dates, as well as positive delivery durations, remain valid. Dates without a year use the current calendar year in IST. Rejected answers leave the requirement, history and completeness unchanged. This is not general natural-language date interpretation.

<details>
<summary>Clarification history — actual approval test and current validation limitation</summary>

![Clarification history with a recorded human-approved answer](docs/screenshots/clarification-history.png)

*Figure 8. The corrected approval test records the previous Missing budget decision and the human-approved answer of 25,000 rupees. Round 2 includes a basic monetary-format check, not full semantic validation.*

</details>

### 7. Project brief — review and export the specification

![Project brief editor and export controls](docs/screenshots/project-brief.png)

*Figure 9. Updated brief with the expandable original request and Copy, TXT, Markdown and Save as PDF controls. The valid budget answer is confirmed and completeness rises to 33.33%.*

1. Open **Project brief** to review the generated document, including confirmed requirements, unresolved decisions, questions and approved clarifications. Unclear and Missing entries explicitly say **To be confirmed**. Expand the read-only original request for reference.
2. Edit the text as necessary. Text edits do not independently verify requirements or change the underlying analysis. Use **Restore generated brief** to return to the generated version. If the report changes after custom edits, review any stale-brief warning.
3. Select **Copy**, **TXT**, **Markdown** or **Save as PDF**. TXT saves the editable brief; Markdown and PDF include the analysis snapshot, evidence, outstanding questions, approved history and checklist.
4. For PDF, select **Save as PDF** in the browser print dialog and save the document. The report uses a light print layout with Indigo section headings. Browser print settings can affect margins and headers/footers.

### 8. Deliverables — track agreed implementation work

1. Open **Deliverables** and review **Confirmed deliverables**. The checklist is generated from confirmed scope and functional requirements, not missing or unclear features.
2. Mark tasks completed as work progresses. **Task completion** reflects checklist progress, which is separate from requirement completeness.
3. Use **Copy** or **Download** to save the checklist. Export before clearing or leaving a project.

### 9. Settings, navigation and session controls

![Project settings and session controls](docs/screenshots/settings.png)

*Figure 10. Settings includes appearance, analysis mode, session status, document exports and privacy controls.*

- The gear icon beside the theme toggle is available on every page. Before an analysis it opens general settings; within the dashboard it opens full project settings. Settings is also available from the hamburger menu.
- Switch between light and dark mode. The theme preference is saved in the browser; project data is temporary.
- Use **Check session** to verify the current server-side report. If the session is unavailable, preserve the local report with an export and start a new analysis if needed.
- **Help & guide** provides a quick route through request submission, evidence, scope, clarification and export. The **Team TechTitans** header button opens a dropdown with the team details.
- **New analysis**, **Clear project**, returning home or selecting the **Workspace** breadcrumb from the dashboard can clear the current local analysis. Review any confirmation carefully; cancel to preserve the current project, and export first if you want to keep it.

![BriefReady homepage in light mode](docs/screenshots/homepage-light.png)

*Figure 11. The same landing page in the light theme.*

### Recommended demonstration for judges

| Step | Action | What to observe |
| --- | --- | --- |
| 1 | Open the public site and start a new analysis with the example portfolio request above. | No sign-in required; the processing screen precedes the report. |
| 2 | Inspect Overview and EvidenceGuard. | Confirmed functionality, vague preferences and missing decisions are separated; inspect their supporting evidence. |
| 3 | Open ScopeRadar. | Prioritized questions expose gaps before development begins. |
| 4 | Open ClarifyLoop and choose an unresolved question. | Compare optional AI suggestions or provide an actual sample answer. |
| 5 | Approve the answer and review the dashboard again. | The approved answer is recorded; the report and completeness are recalculated. |
| 6 | Review Project brief and Deliverables. | Export a PDF/Markdown report and the checklist. |
| 7 | Try rule-only analysis with a fresh request. | A limited non-AI path remains available even without provider access. |

**Screenshot note:** All 11 images are the latest actual application captures supplied by the team on December 12, 2026. No generated mockups or older development screenshots are included. The portfolio analysis is a single demonstration, and AI outputs may vary. Deliverables and generated answer-option cards are explained in text because separate screenshots were not supplied. The live website is the authoritative view of the interface.

## Core modules

| Module | Purpose | Round 2 implementation |
| --- | --- | --- |
| **EvidenceGuard** | Establish traceability | Checks extracted quotations against the original request, identifies ambiguous statements and excludes unsupported extractions from actionable scope. |
| **ScopeRadar** | Discover unresolved decisions | Uses domain templates and optional AI-assisted contextual questions to identify missing decisions, priorities and critical blockers. |
| **ClarifyLoop** | Resolve uncertainty | Offers optional AI-generated answer suggestions with advantages and trade-offs, plus deterministic editable templates for the fixed maximum-budget question. A user must provide or edit and explicitly approve the actual clarification before it updates the requirements. |

### Additional implemented features

- Overview dashboard with requirement counts, completeness, evidence coverage, category readiness, blockers and recommended next action.
- Interactive source highlighting and an audit view for excluded AI extractions.
- Domain-aware clarification questions and a human-approved clarification history.
- AI answer suggestion caching, with invalidation when confirmed context changes.
- Editable project brief, deliverables checklist and PDF (browser print), Markdown and plain-text exports.
- Rule-only analysis and manual evidence selection when AI is unavailable or deliberately disabled.
- Responsive homepage and workspace, collapsible navigation, light/dark themes, settings and guarded project-reset navigation.
- Temporary sessions, request-size and rate limits, AI-provider fallback and explicit error notices.

## Architecture

```mermaid
flowchart TD
    U[Client or developer] --> F[React frontend on Vercel]
    F -->|Same-origin /api proxy| B[FastAPI on Render]
    B --> S[Request protection and AI quotas]
    S --> M{Analysis mode}
    M -->|AI-assisted| A[Structured requirement extraction]
    M -->|Rule-only| R[Rule-based extraction]
    A --> G[Groq primary provider]
    A -. Provider failure .-> J[Gemini fallback provider]
    A -. AI unavailable .-> R
    A --> E[EvidenceGuard]
    R --> E
    E --> C[ScopeRadar: templates and optional contextual gaps]
    C --> D[Readiness report and temporary session]
    D --> L[ClarifyLoop]
    L --> H{Human approval}
    H -->|Approved clarification| D
    H -->|Not approved| L
    D --> P[Brief and deliverables]
    P --> F
    F --> X[PDF / Markdown / TXT]
```

The diagram is a logical overview. Optional contextual gap detection and AI-generated answer suggestions also use the protected provider layer. The fixed maximum-budget templates do not require an AI generation request. AI-generated suggestions are not automatically approved requirements.

### Requirement lifecycle

```mermaid
flowchart LR
    A[Original request] --> B[Extract and verify]
    B --> C[Confirmed]
    B --> D[Unclear]
    B --> E[Missing decisions]
    B --> F[Excluded extraction audit]
    D --> G[Clarification question]
    E --> G
    G --> H[Actual client answer]
    H --> I{Human approved?}
    I -->|Yes| C
    I -->|No| G
    C --> J[Updated brief and checklist]
```

## Readiness and completeness

- **Confirmed:** an explicitly stated, sufficiently clear requirement or a human-approved clarification.
- **Unclear:** a stated requirement that needs further clarification, such as a subjective preference or unresolved constraint.
- **Missing:** an important project decision that has not yet been specified.

The dashboard calculates completeness as:

```text
Completeness (%) = 100 × Confirmed / (Confirmed + Unclear + Missing)
```

For example, 6 confirmed, 1 unclear and 5 missing tracked requirements produce 50% completeness. Unsupported extractions are excluded from this calculation. A high completeness score is not proof of semantic correctness, project feasibility or absence of risk. Critical blockers and human review remain important independently of the score.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, custom CSS and SVG |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| AI providers | Groq (`openai/gpt-oss-20b` by default), Google Gemini fallback (`gemini-3.5-flash-lite`, locally tested) |
| Verification | Exact quotation matching, conservative ambiguity handling and domain-based rules |
| State | Temporary in-memory backend sessions; no database required |
| Deployment | Vercel frontend, Render backend, GitHub source control |
| Testing | Python unittest and pytest (85 selected backend regression tests), Node test runner, ESLint and Vite build |

## Repository structure

```text
BriefReady/
├── backend/
│   ├── main.py                 # API and session orchestration
│   ├── schemas.py              # Structured data models
│   ├── ai_engine.py            # Requirement extraction and provider fallback
│   ├── evidence_guard.py       # Evidence verification
│   ├── scope_radar.py          # Scope and contextual gap checks
│   ├── domain_templates.py     # Domain-specific decision templates
│   ├── clarify_loop.py         # Human-approved requirement updates
│   ├── decision_assist.py      # Contextual questions and answer suggestions
│   ├── brief_generator.py      # Project brief and deliverables
│   ├── manual_engine.py        # Rule-only extraction
│   ├── manual_evidence.py      # Manual evidence handling
│   ├── security.py             # Request and quota protection
│   ├── requirements.txt
│   ├── .env.example
│   ├── test_*.py
│   └── verify_release.py
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── api.js
│   │   ├── readiness.js
│   │   └── ManualEvidence.jsx
│   ├── public/
│   ├── tests/release.test.mjs
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── vercel.json
├── docs/screenshots/          # Website walkthrough images
├── .gitignore
└── README.md
```

## Run locally

These commands use Windows Command Prompt, matching the team's development environment. Use a Python and Node.js version compatible with the committed dependencies and deployment configuration. Do not replace the pinned requirements or lockfile unnecessarily.

### 1. Clone the repository

```cmd
git clone https://github.com/sujithmalladi/BriefReady.git
cd BriefReady
git checkout --detach v1.0.3-round2
```

This checks out the final Round 2 release. Detached HEAD is normal when checking out a tag.

### 2. Start the backend

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r requirements.txt
copy .env.example .env
notepad .env
```

On macOS/Linux, use `python3 -m venv .venv`, `source .venv/bin/activate` and `cp .env.example .env`; use your preferred editor instead of Notepad.

Enter your own provider credentials and valid model names. The `.env.example` template is public; `.env` is private and must not be committed. For AI-assisted mode, configure at least one working AI provider. Rule-only mode does not require a live AI call.

Recommended deployment configuration (placeholders only):

```dotenv
AI_PRIMARY_PROVIDER=groq
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-20b
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
AI_REQUESTS_PER_MINUTE=10
AI_REQUESTS_PER_DAY=200
GROQ_REQUESTS_PER_MINUTE=15
GROQ_REQUESTS_PER_DAY=300
GEMINI_REQUESTS_PER_MINUTE=5
GEMINI_REQUESTS_PER_DAY=30
POST_REQUESTS_PER_MINUTE=60
AI_SUGGESTIONS_PER_SESSION=16
AI_REQUESTS_PER_CLIENT_PER_DAY=0
```

Use the actual model available to your account. The displayed limits are application configuration choices, not guaranteed provider allowances. Keep any required environment variables from the repository template.

```cmd
python -m uvicorn main:app --reload --no-access-log
```

Backend health: <http://127.0.0.1:8000/health>  
Local API documentation: <http://127.0.0.1:8000/docs>

### 3. Start the frontend

Open another terminal from the cloned repository:

```cmd
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. The Vite development proxy forwards `/api` to the local backend. The production Vercel rewrite forwards `/api` to the deployed Render service.

## API reference

Interactive API specification: [FastAPI Swagger UI](https://briefready-backend-gupo.onrender.com/docs).

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/` | Service information |
| GET | `/health` | Backend health check |
| POST | `/analyse` | Create a project analysis |
| GET | `/session/{session_id}` | Retrieve the current temporary report |
| POST | `/suggestions/{session_id}` | Generate or retrieve advisory answer options |
| POST | `/clarify/{session_id}` | Apply a human-approved clarification |
| POST | `/manual-evidence/{session_id}` | Submit approved manual evidence in rule-only mode |

Example analysis request:

```json
{
  "request_text": "Build a restaurant website with menu viewing and table booking. It should be affordable.",
  "manual_mode": false
}
```

Example clarification body (replace the example identifier with an unresolved question ID returned by the API):

```json
{
  "question_id": "<actual_question_id>",
  "answer": "The maximum project budget is INR 30000.",
  "approved": true
}
```

Submit this only for a budget-related question and only if the answer reflects the actual client's decision. The session ID is a bearer-like capability; avoid sharing it publicly.

## Deployment

| Component | Public endpoint |
| --- | --- |
| Frontend | [Vercel](https://briefready-kappa-sage.vercel.app) |
| Backend | [Render](https://briefready-backend-gupo.onrender.com) |
| Proxied health endpoint | [Frontend /api/health](https://briefready-kappa-sage.vercel.app/api/health) |

The frontend and backend are deployed on free-tier hosting. Deployment and public operation were confirmed by the team during Round 2 testing.

- **Render:** root directory `backend`, build command `pip install -r requirements.txt`, health path `/health`.
- **Render start command:** `python -m uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1 --no-access-log`.
- **Vercel:** root directory `frontend`, Vite preset, install `npm ci`, build `npm run build`, output directory `dist`.
- Provider credentials belong in Render environment variables only. The frontend does not need provider keys.
- The single backend worker is intentional because sessions and application counters are stored in memory.

## Testing

From `backend/`, with the virtual environment active:

```cmd
python -m pip check
python -m unittest -v verify_release test_evidence_recovery test_contextual_scope test_quota_protection test_round2_corrections
```

From `frontend/`:

```cmd
node --test tests/release.test.mjs
npm run lint
npm run build
```

### Verified backend regression results

| Suite | Passed |
| --- | ---: |
| Core backend and integration (`verify_release`) | 27/27 |
| Evidence recovery | 17/17 |
| Contextual scope | 9/9 |
| Quota protection | 14/14 |
| Round 2 corrections, including past-date validation | 18/18 |
| **Total** | **85/85** |

We verified the application from a fresh clone using a fresh virtual environment and `npm ci`:

| Check | Result |
| --- | --- |
| Backend pytest | 85 passed (3.03 s) |
| Backend subtests | 68 passed |
| Frontend Node tests | 12 passed |
| **Distinct primary tests** | **97 passed** |
| ESLint | No reported errors |
| Vite production build | Passed (344 ms) |
| Dependency check | No broken requirements |
| npm audit | 0 reported vulnerabilities |
| Final Git working tree | Clean |

Evidence: [fresh-clone verification transcript](docs/fresh-clone-verification.txt). These are team-run verification results. Test execution times are not live AI latency. The transcript records the actual tested implementation commit `09cda1c`; the final release tag includes the submission documentation. These results are not a separate rerun of the tagged documentation commit. Provider-failure warnings during mocked tests are expected.

Optional pytest reproduction (install pytest in the development environment if needed):

```cmd
python -m pip install pytest
python -m pytest --collect-only -q verify_release.py test_evidence_recovery.py test_contextual_scope.py test_quota_protection.py test_round2_corrections.py test_gemini.py test_pipeline.py
python -m pytest -q verify_release.py test_evidence_recovery.py test_contextual_scope.py test_quota_protection.py test_round2_corrections.py test_gemini.py test_pipeline.py
```

The two standalone live scripts now have guarded entry points; importing them during collection does not call providers. Run `python test_gemini.py` or `python test_pipeline.py` only when deliberately testing live connectivity with your own credentials. They are not counted as additional offline tests. The 85-test result covers the named suite, not every possible test file in the repository.

### Provider and production checks

- The old Gemini model returned HTTP 503 (high demand) after successful metadata retrieval. The API key and model ID were recognised.
- Gemini 3.5 Flash-Lite successfully returned structured extraction and contextual gaps; live Gemini calls also succeeded when Groq extraction and decision assistance were deliberately made to fail locally.
- Offline regression tests cover rule-only analysis and graceful decision-assistance failure. Provider availability remains variable; these checks are not an uptime guarantee.
- The team reported successful live application checks for analysis, budget templates, approval validation, other suggestions and brief/PDF exports. The team confirmed deployment of the corrected backend on Render and successful live past-date validation. These are team checks, not an independent production fallback audit.

Manual acceptance checks cover analysis, evidence inspection, contextual gaps, suggestion caching, approval, score updates, exports, navigation, responsiveness and public frontend/backend connectivity. The team reported successful local and deployed application testing. This README does not claim an independently measured extraction accuracy or a benchmark score.

## Security, privacy and operational limitations

- Do not enter confidential or personal client information in the public demo. In AI mode, request content may be sent to external AI providers, including a fallback provider.
- Provider credentials are stored server-side and excluded from Git through `.gitignore`.
- Request-size limits, application-wide rate limits, provider-request limits and restricted AI concurrency reduce excessive usage. Optional per-client limiting is disabled in the initial proxy-based deployment configuration.
- Application counters, caches and sessions are in memory. Restarts, redeployments, inactivity expiry or session eviction may clear them; the demo is not permanent project storage. Export reports before leaving.
- Provider token quotas and service availability can still limit AI operation. The application supports rule-only analysis or manual clarification when AI functionality cannot run.
- Exact evidence matching is not semantic entailment. AI can omit requirements, misunderstand context or suggest unsuitable options. The standard maximum-budget question has a basic amount/currency check, and the standard delivery/launch question checks common date/duration formats and rejects recognised past deadlines using IST. Common non-answers and standard unfilled placeholders are rejected. Human approval records a decision but does not guarantee that the answer resolves the selected question; check answer relevance and concrete values before approving. Review evidence and all proposed decisions.
- Completeness is based on tracked requirements, not a calibrated risk score. Domain templates do not cover every possible project decision.
- No authentication is required for the demo; it is not designed for confidential multi-user project management.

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

Feedback highlights first-time guidance, visual consistency, mobile layout, clearer editing/approval, context-aware questions, improved exports and client collaboration. Round 3 will address these through guided onboarding, interactive labelled previews, streamlined interface and copy, better source/assumption distinctions, customizable templates and export discovery. Shareable client links, project management, versions, change tracking and approvals require appropriate privacy and persistent-state design and may extend beyond the round. Two additional respondents requested a separate sample-demo workspace and supporting-document uploads (PDF, DOCX, XLSX, Markdown and images). Round 3 will assess these requests, including safe file processing and source traceability; full document support may extend beyond the round. The implemented corrections address the observed budget-template failure and replace the Gemini configuration that was unavailable during generation tests; ongoing provider reliability and broader answer relevance remain evaluation priorities.

## Round 3 roadmap — proposed, not implemented

| Improvement | Proposed direction | Evaluation goal |
| --- | --- | --- |
| **Semantic evidence verification** | Extend exact matching with semantic entailment, numeric consistency and negation/conditional checks. | Measure supported versus unsupported extractions on labeled examples. |
| **Risk-aware readiness** | Add transparent weighted blockers, category-specific readiness and improved domain coverage alongside the existing completeness metric. | Evaluate whether high-impact unresolved decisions receive appropriate priority. |
| **Advanced clarification management** | Detect conflicting answers, model dependencies and support coordinated clarification of related requirements while retaining human approval. | Measure conflict detection, consistency and clarification efficiency. |

A proposed evaluation benchmark will use labeled synthetic client requests to compare Round 2 and Round 3 behaviour. These are future development plans, not capabilities of the current public release.

## Team TechTitans

| Member | Agreed contribution area | Associated modules |
| --- | --- | --- |
| Malladi Sujith Babu (leader) | Architecture, structured AI extraction, provider integration and system integration | `ai_engine.py`, `decision_assist.py`, `schemas.py` |
| Rajesh Kumar Reddy Kasireddy | Frontend, navigation, responsive UI/UX and export interface | `App.jsx`, `index.css`, `api.js` |
| S T Yeshwanth | Backend APIs, sessions, security and clarification workflow | `main.py`, `security.py`, `clarify_loop.py` |
| Akkala Vijay Kiran Reddy | Evidence verification, contextual scope analysis, regression testing and deployment | `evidence_guard.py`, `scope_radar.py`, `verify_release.py` |

All project files were uploaded to GitHub by our team leader, Malladi Sujith Babu, who managed the repository and committed changes on behalf of Team TechTitans. These are agreed responsibility areas and related modules, not claims of exclusive file authorship. Remaining integration, manual analysis, brief generation, domain templates, readiness and regression tests were shared work.

Developed for the TryHackingMe Hackathon 2026.

---

<div align="center">

**Understand first. Clarify next. Build with confidence.**

[Open BriefReady](https://briefready-kappa-sage.vercel.app)

</div>
