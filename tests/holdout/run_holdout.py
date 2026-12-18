"""Separate evaluation wrapper; does not modify the existing runner or backend."""
import argparse,json,os,sys
from pathlib import Path
from collections import Counter
import benchmark_core as core
from lock_labels import sha
HERE=Path(__file__).resolve().parent

def validate_lock(root=HERE):
    manifest=json.loads((root/'label_lock.json').read_text(encoding='utf-8'))
    for file,key in [('inputs.json','inputs_sha256'),('cases.json','cases_sha256'),('frozen_backend.json','backend_manifest_sha256'),('benchmark_core.py','runner_sha256'),('run_holdout.py','wrapper_sha256')]:
        if sha(root/file)!=manifest[key]:raise ValueError(f'Locked file changed: {file}. Do not reuse holdout results.')
    cases=json.loads((root/'cases.json').read_text(encoding='utf-8'))
    if len(cases)!=30 or len({c['id'] for c in cases})!=30 or Counter(c['module'] for c in cases)!=dict(evidence=10,scope=10,clarify=10):raise ValueError('Invalid locked dataset.')
    return cases

def main():
    p=argparse.ArgumentParser();p.add_argument('--module',choices=['evidence','scope','clarify','summary'],required=True);p.add_argument('--backend',type=Path,default=HERE.parent.parent/'backend');p.add_argument('--max-live',type=int,default=5);p.add_argument('--daily-cap',type=int,default=20);a=p.parse_args()
    try:cases=validate_lock()
    except (ValueError,OSError,KeyError) as exc:raise SystemExit(f'Lock verification failed: {exc}. Complete independent review and label lock first.')
    root=a.backend.resolve();out=HERE/'results';core.CASES=HERE/'cases.json';core.read_cases=lambda:cases
    if a.module=='summary':
        if not out.is_dir():raise SystemExit('No holdout results yet.')
        core.summarize(out);return
    expected=json.loads((HERE/'frozen_backend.json').read_text(encoding='utf-8'))
    if core.digest(root)!=expected:raise SystemExit('Backend source hashes differ from corrected R3. Do not evaluate a changed implementation under this holdout.')
    if os.getenv('BR_NLI_ENABLED')!='1':raise SystemExit('Set BR_NLI_ENABLED=1 first; retain the same NLI configuration for all modules.')
    if a.module=='clarify':
        from dotenv import load_dotenv
        load_dotenv(root/'.env')
        if os.getenv('GROQ_MODEL','openai/gpt-oss-20b')!='openai/gpt-oss-20b':raise SystemExit('Groq model differs from original benchmark.')
    args=['run_holdout.py','--system','r3','--backend',str(root),'--label','r3-holdout-v1','--module',a.module,'--out',str(out),'--retry-errors']
    if a.module=='clarify':args+=['--live','--provider','groq','--max-live',str(a.max_live),'--daily-cap',str(a.daily_cap)]
    sys.argv=args;core.main()
if __name__=='__main__':main()
