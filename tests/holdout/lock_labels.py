"""Lock independent reviewer judgments BEFORE any model evaluation."""
import argparse, csv, hashlib, json
from datetime import datetime, timezone
from pathlib import Path
from collections import Counter

HERE = Path(__file__).resolve().parent

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def load_inputs(root=HERE):
    cases=json.loads((root/'inputs.json').read_text(encoding='utf-8'))
    if len(cases)!=30 or len({c['id'] for c in cases})!=30 or Counter(c['module'] for c in cases)!=dict(evidence=10,scope=10,clarify=10):
        raise ValueError('Expected 30 unique cases, 10 per module.')
    return cases

def parse_keys(raw, allowed):
    raw=raw.strip()
    if raw.upper()=='NONE': return []
    if not raw: raise ValueError('Use NONE for an empty set, not a blank cell.')
    items=[x.strip() for x in raw.split(';')]
    if len(set(items))!=len(items) or not set(items)<=set(allowed):
        raise ValueError(f'Invalid or duplicate key(s): {raw}; allowed: {allowed}')
    return sorted(items)

def read_review(path, cases):
    with path.open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
    ids=[r.get('id') for r in rows]
    if len(ids)!=len(cases) or set(ids)!={c['id'] for c in cases}: raise ValueError(f'{path.name}: missing, duplicate or unexpected case IDs')
    out={}; by_id={r['id']:r for r in rows}
    for c in cases:
        r=by_id[c['id']]; rationale=r.get('rationale','').strip()
        if not rationale: raise ValueError(f'{path.name}: {c["id"]} requires a rationale')
        # Inputs are immutable. Match the presented context to the canonical data.
        for k in ('module','source','quote','claim','question','answer','category','project_type','confirmed','prior','decision_keys'):
            expected=c.get(k,''); expected=json.dumps(expected,ensure_ascii=False) if isinstance(expected,list) else expected
            if r.get(k,'')!=expected: raise ValueError(f'{path.name}: {c["id"]} input column {k} changed')
        if c['module']=='scope':
            if r.get('approve','').strip(): raise ValueError(f'{c["id"]}: leave approve blank for scope')
            gaps=parse_keys(r.get('gaps',''),c['decision_keys']); critical=parse_keys(r.get('critical',''),c['decision_keys'])
            if not set(critical)<=set(gaps): raise ValueError(f'{c["id"]}: critical must be a subset of gaps')
            labels={'gold_gaps':gaps,'gold_critical':critical}
        else:
            if r.get('gaps','').strip() or r.get('critical','').strip(): raise ValueError(f'{c["id"]}: leave gaps/critical blank')
            val=r.get('approve','').strip().upper()
            if val not in ('YES','NO'): raise ValueError(f'{c["id"]}: approve must be YES or NO')
            labels={'gold':val=='YES'}
        out[c['id']]=(labels,rationale)
    return out

def lock(root, first, second, adjudicator=None):
    target=root/'cases.json'; manifest=root/'label_lock.json'
    if target.exists() or manifest.exists() or (root/'results').exists(): raise ValueError('A lock or results already exist; do not overwrite. Preserve this evaluation.')
    if first.resolve()==second.resolve() or first.read_bytes()==second.read_bytes(): raise ValueError('Provide two distinct independently completed review files, including each reviewer’s own rationale.')
    cases=load_inputs(root); a=read_review(first,cases); b=read_review(second,cases)
    disagreements=[c['id'] for c in cases if a[c['id']][0]!=b[c['id']][0]]
    print(f'Exact case-level agreement: {len(cases)-len(disagreements)}/{len(cases)}')
    if disagreements and adjudicator is None:
        print('Resolve these disagreements BEFORE evaluation: '+', '.join(disagreements))
        print('Create adjudicated.csv from one review; fill disputed rows with final labels and reasons. Re-run with --adjudicated adjudicated.csv.')
        return False
    d=read_review(adjudicator,cases) if adjudicator else None
    for c in cases:
        i=c['id']; selected=d[i] if i in disagreements else a[i]
        if d and i not in disagreements and d[i][0]!=a[i][0]: raise ValueError(f'Adjudication changed agreed label {i}')
        c.update(selected[0],rationale=selected[1] if i in disagreements else f'Reviewer 1: {a[i][1]} | Reviewer 2: {b[i][1]}')
    target.write_text(json.dumps(cases,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    record=dict(locked_at_utc=datetime.now(timezone.utc).isoformat(),case_count=len(cases),agreement_cases=len(cases)-len(disagreements),disagreements=disagreements,inputs_sha256=sha(root/'inputs.json'),cases_sha256=sha(target),reviewer1_sha256=sha(first),reviewer2_sha256=sha(second),adjudicated_sha256=sha(adjudicator) if adjudicator else None,backend_manifest_sha256=sha(root/'frozen_backend.json'),runner_sha256=sha(root/'benchmark_core.py'),wrapper_sha256=sha(root/'run_holdout.py'),note='Human review independence is procedural, not verified by software.')
    manifest.write_text(json.dumps(record,indent=2)+'\n',encoding='utf-8')
    print('Locked cases.json and label_lock.json. Retain original reviewer files.');return True

def main():
    p=argparse.ArgumentParser();p.add_argument('--reviewer1',type=Path,default=HERE/'reviewer1.csv');p.add_argument('--reviewer2',type=Path,default=HERE/'reviewer2.csv');p.add_argument('--adjudicated',type=Path);a=p.parse_args()
    try:
        if not lock(HERE,a.reviewer1,a.reviewer2,a.adjudicated):raise SystemExit(2)
    except (ValueError,OSError,KeyError) as exc:raise SystemExit(str(exc))
if __name__=='__main__':main()
