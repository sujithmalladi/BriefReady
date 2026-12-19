# Final release verification — pending team execution

Do not overwrite the earlier logs. Record the actual date, final commit, test outputs and any failures. This is new verification, not proof that implementation occurred within the allowed window. First obtain a written organizer ruling about pre-window work and baseline selection.

## 1. Fresh clone (Windows CMD)

Choose a new directory, not the current working copy. Do not copy your production SQLite database or secrets into it.

```cmd
cd /d C:\Users\DELL
git clone https://github.com/sujithmalladi/BriefReady.git BriefReady-Final-Check
cd BriefReady-Final-Check
git rev-parse HEAD
git status --short
git log -1 --format=fuller
git log --oneline v1.0.2-round2..v1.0.3-round2
git diff --stat v1.0.2-round2 v1.0.3-round2
git diff v1.0.2-round2 v1.0.3-round2 -- backend frontend
py -3.13 -m venv backend\.venv313
backend\.venv313\Scripts\activate.bat
cd backend
python -m pip install -r requirements.txt -r requirements-workspace.txt -r requirements-semantic.txt
python -m pip install pytest pytest-subtests
python setup_semantic_model.py
python -m pip check
set BR_NLI_ENABLED=1
set BR_AUTH_REQUIRED=0
python -m pytest -q
set BR_AUTH_REQUIRED=1
python -m pytest -q test_workspace_auth.py
cd ..\frontend
npm ci
node --test tests/*.test.mjs
npm run build
cd ..
git status --short
```

Only fetch or run the optional model if permission has been established. If not, omit model setup, set `BR_NLI_ENABLED=0`, and report that the resulting test configuration differs. Test auth opt-out is local only. If a test requires provider credentials, use an appropriate private test configuration, never paste keys into logs. Save console outputs, including commit and timestamps, to a sanitized transcript; do not count auth reruns twice. If the older tag is missing, check `git tag --list` and the submitted report instead of creating a substitute tag.

## 2. Production verification

- Confirm latest Render and Vercel deployments refer to the intended source revision. Record the backend plan and storage status; check `/health` and `/api/health`. Check semantic-model initialization and inference logs with a benign sample if licensed and enabled, not just health.
- In an incognito browser, open the production URL, click Try an example, and run a built-in sample without credentials. Check AI-assisted and rule-only results, EvidenceGuard, risk readiness, clarification rejection/approval, export, and all three email compose options. Never expose personal info or API keys in screenshots.
- Repeat guest access after a normal cold start. Before a scheduled judge demo, open the health endpoint and manually test once. Do not rely on permanent free-tier sessions or database persistence; export before leaving.
- Verify Google/password login and logout using a disposable test account; record actual outcomes. Do not create real client records. If persistent storage is not configured, report that fact.

## 3. Final screenshots and assets

Capture actual production pages using built-in demo content: `homepage.png`, `workspace.png`, `overview.png`, `evidence-review.png`, `risk-readiness.png`, `coordinated-clarification.png`, `project-brief.png`, `deliverables.png`, `settings.png`. Save them under `docs/round3/live/`. Record production revision and date. Only insert Markdown image links after each file exists; do not label previews as live screenshots. Architecture remains an illustrative diagram.

```cmd
git add README.md THIRD_PARTY_NOTICES.md docs/round3/ docs/architecture.svg docs/architecture.png docs/architecture.dot
git ls-files docs/round3/ docs/architecture.svg docs/architecture.png
git diff --cached --check
```

Review staged files for private data, verify each README image path is tracked, then commit/push and verify the rendered GitHub README. Update historical counts only with actual results. Keep organizer communication privately unless organizers authorize public disclosure.
