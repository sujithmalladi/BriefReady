BriefReady local API smoke test (12 checks)
Extract the e2e folder to C:\Users\DELL\BriefReady\tests.
Start backend from backend directory: python -m uvicorn main:app --port 8000
From another CMD: cd /d C:\Users\DELL\BriefReady\tests\e2e
Run: python api_smoke.py
Upload results\api_smoke.json and terminal output. This script creates a temporary synthetic rule-only project and writes a local JSON result. It does not modify application files, benchmark labels or provider settings. It does not test live AI or browser behaviour. It expects the contextual ClarifyLoop endpoints and a missing maximum-budget question. Any failure or skip requires investigation, not a change to expected labels. If rate-limited, respect the configured reset period. Run only on local development instance, in permitted evaluation window. The script was syntax-checked but not run against your local backend.
