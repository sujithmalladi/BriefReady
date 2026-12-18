"""Patch the current main.py without replacing unrelated Round 3 code."""
from pathlib import Path
import re
import ast
import shutil

root = Path(__file__).resolve().parent
path = root/'backend'/'main.py'
src = path.read_text(encoding='utf-8')
marker = '# BriefReady workspace authentication'
if marker in src:
    print('Workspace auth is already installed. No changes made.')
    raise SystemExit(0)
if 'email_brief_router' in src or 'from email_brief import' in src:
    raise SystemExit('Remove the abandoned email router before installing this update.')
# Match the actual known routes; refuse incompatible sources rather than partially patching.
needle='def analyse_project(data: AnalyseInput):'
if src.count(needle)!=1 or src.count('    original_text = data.request_text')!=1 or src.count('    session_id = secrets.token_urlsafe(24)')!=1 or src.count('    session = {\n        "project_name": extraction.project_name,')!=1:
    raise SystemExit('Unexpected main.py layout. No files changed. Share your current main.py for a merge.')
if src.count('from fastapi import FastAPI, HTTPException')!=1:
    raise SystemExit('Unexpected FastAPI import. No files changed.')
src=src.replace('from fastapi import FastAPI, HTTPException','from fastapi import FastAPI, HTTPException, Request, Depends\nfrom workspace_auth import router as workspace_auth_router, owner_for_analysis, check_owned')
src=src.replace(needle,'def analyse_project(data: AnalyseInput, request: Request = None):')
src=src.replace('    original_text = data.request_text','    original_text = data.request_text\n    auth_owner = owner_for_analysis(request, original_text)',1)
src=src.replace('    session = {\n        "project_name": extraction.project_name,','    session = {\n        "auth_owner": auth_owner,\n        "project_name": extraction.project_name,',1)
for method, name in [('post','suggestions'),('post','clarify'),('post','clarify-review'),('post','clarify-batch'),('get','session'),('post','manual-evidence')]:
    old=f'@app.{method}("/{name}/{{session_id}}")'
    if src.count(old)!=1:
        raise SystemExit(f'Expected one route {old}. No files changed.')
    src=src.replace(old,old[:-1]+', dependencies=[Depends(require_owned_workspace)])')
anchor='@app.post("/analyse")'
if src.count(anchor)!=1: raise SystemExit('Analysis route not found. No files changed.')
src=src.replace(anchor,marker+'\napp.include_router(workspace_auth_router)\n\ndef require_owned_workspace(session_id: str, request: Request):\n    with session_lock:\n        check_owned(request, sessions.get(session_id))\n\n'+anchor,1)
ast.parse(src)
backup=path.with_name('main.py.pre_workspace_auth.bak')
if not backup.exists(): shutil.copy2(path,backup)
path.write_text(src,encoding='utf-8')
print('Workspace auth installed. Backup:',backup.name)
