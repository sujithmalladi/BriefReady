"""Local BriefReady HTTP smoke checks. Standard library only; no live AI."""
import argparse
import json
import sys
import time
import uuid
from pathlib import Path
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

BASE = 'http://127.0.0.1:8000'
SAMPLE = 'Build a community library website. Members can search the book catalogue.'


def request(method, path, data=None):
    body = None if data is None else json.dumps(data).encode('utf-8')
    req = Request(BASE + path, data=body, method=method,
                  headers={'Content-Type': 'application/json', 'Accept': 'application/json'})
    try:
        response = urlopen(req, timeout=30)
    except HTTPError as exc:
        response = exc
    with response:
        status = response.code
        raw = response.read()
    try:
        result = json.loads(raw)
    except ValueError:
        raise AssertionError(f'HTTP {status}: expected JSON') from None
    if status == 429:
        raise RuntimeError('HTTP 429: local request limit; respect reset before retrying')
    return status, result


def need(condition, message):
    if not condition:
        raise AssertionError(message)


def expect(method, path, code, data=None):
    status, result = request(method, path, data)
    need(status == code, f'Expected HTTP {code}, got HTTP {status}')
    return result


def validate_report(payload):
    report = payload['report']
    reqs = report['requirements']
    questions = report['questions']
    for status, field in [('Confirmed','confirmed_count'),('Unclear','unclear_count'),('Missing','missing_count')]:
        need(sum(r['status'] == status for r in reqs) == report[field], f'Incorrect {field}')
    need(len({r['id'] for r in reqs}) == len(reqs), 'Duplicate requirement ID')
    need(len({q['id'] for q in questions}) == len(questions), 'Duplicate question ID')
    ids = {r['id'] for r in reqs if r['status'] != 'Confirmed'}
    need(all(q['requirement_id'] in ids for q in questions), 'Question points to missing or confirmed requirement')
    need(0 <= report['completeness_score'] <= 100, 'Completeness out of range')
    need(isinstance(payload['brief'], str) and bool(payload['brief'].strip()), 'Missing brief')
    need(isinstance(payload['checklist'], list), 'Missing checklist')
    need(isinstance(report['clarification_history'], list), 'Missing history')
    return report


def run():
    rows = []
    state = {}
    def check(name, fn, requires=()):
        if any(k not in state for k in requires):
            rows.append({'test':name,'status':'SKIP','reason':'Prerequisite not available'})
            print('SKIP', name)
            return
        start = time.monotonic()
        try:
            fn()
            status, reason = 'PASS', ''
        except (AssertionError, KeyError, TypeError, ValueError, RuntimeError, OSError) as exc:
            status, reason = 'FAIL', str(exc)[:240]
        rows.append({'test':name,'status':status,'reason':reason,'ms':round((time.monotonic()-start)*1000,2)})
        print(status, name, ('-- '+reason) if reason else '')
    def health():
        need(expect('GET','/health',200).get('status') == 'healthy','Health is not healthy')
        state['healthy'] = True
    def invalid():
        code,_ = request('POST','/analyse',{'request_text':'x','manual_mode':True})
        need(code in (400,422),f'Invalid request accepted or unexpected HTTP {code}')
    def unknown():
        data=expect('GET','/session/'+uuid.uuid4().hex,404)
        need(data.get('detail',{}).get('code') == 'SESSION_UNAVAILABLE','Incorrect expired-session response')
    def analyse():
        data=expect('POST','/analyse',200,{'request_text':SAMPLE,'manual_mode':True})
        need(data['mode']=='Manual','Expected rule-only mode')
        need(not data.get('provider'),'Unexpected provider in rule-only mode')
        need(data['original_text']==SAMPLE,'Original input changed')
        report=validate_report(data)
        need(bool(data['session_id']),'No session ID')
        state.update(sid=data['session_id'],report=report)
    def current():
        data=expect('GET','/session/'+state['sid'],200)
        need(data['session_id']==state['sid'],'Session ID changed')
        return validate_report(data)
    def unchanged():
        need(current()==state['report'],'Report changed unexpectedly')
    def choose():
        report=state['report']
        q=next((q for q in report['questions'] if 'maximum project budget' in q['question'].lower()),None)
        need(q is not None,'No maximum-budget question generated; inspect manual report')
        state['qid']=q['id']; state['rid']=q['requirement_id']
    def payload(answer='INR 85000',approved=True):
        return {'question_id':state['qid'],'answer':answer,'approved':approved}
    def rejected(answer,approved=True):
        expect('POST','/clarify/'+state['sid'],400,payload(answer,approved))
        unchanged()
    def review():
        res=expect('POST','/clarify-review/'+state['sid'],200,payload(approved=False))
        need(res.get('status') in ('passed','review'),'Valid budget preview blocked')
        unchanged()
    def batch():
        other=next((q for q in state['report']['questions'] if q['id']!=state['qid']),None)
        need(other is not None,'Need a second unresolved question for rollback check')
        expect('POST','/clarify-batch/'+state['sid'],400,{'answers':[payload(),{'question_id':other['id'],'answer':'hello','approved':True}]})
        unchanged()
    def approve():
        data=expect('POST','/clarify/'+state['sid'],200,payload())
        report=validate_report(data)
        need(data['session_id']==state['sid'],'Session changed')
        req=next(r for r in report['requirements'] if r['id']==state['rid'])
        need(req['status']=='Confirmed','Budget not confirmed')
        need(not any(q['id']==state['qid'] for q in report['questions']),'Resolved question still present')
        need(len(report['clarification_history'])==len(state['report']['clarification_history'])+1,'Missing or duplicate history entry')
        need(report['completeness_score']>=state['report']['completeness_score'],'Completeness decreased after approval')
        state['report']=report; state['applied']=True
        unchanged()
    def duplicate():
        expect('POST','/clarify/'+state['sid'],400,payload())
        unchanged()
    check('Health endpoint',health)
    check('Invalid analysis rejected',invalid,('healthy',))
    check('Unknown session handled',unknown,('healthy',))
    check('Rule-only analysis and report invariants',analyse,('healthy',))
    check('Session retrieval preserves report',unchanged,('sid',))
    check('Missing budget question generated',choose,('sid',))
    check('Approval required; no mutation',lambda:rejected('INR 85000',False),('qid',))
    check('Budget without currency rejected; no mutation',lambda:rejected('85000'),('qid',))
    check('Preview is non-mutating',review,('qid',))
    check('Invalid coordinated batch rolls back',batch,('qid',))
    check('Valid approval updates report and history',approve,('qid',))
    check('Duplicate approval rejected; no mutation',duplicate,('applied',))
    counts={s:sum(r['status']==s for r in rows) for s in ('PASS','FAIL','SKIP')}
    out=Path(__file__).resolve().parent/'results'; out.mkdir(exist_ok=True)
    path=out/'api_smoke.json'
    path.write_text(json.dumps({'timestamp_utc':datetime.now(timezone.utc).isoformat(),'base':BASE,'mode':'rule-only','counts':counts,'tests':rows},indent=2),encoding='utf-8')
    print(counts,'\nResults:',path)
    return 0 if counts['FAIL']==counts['SKIP']==0 else 1

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__); parser.parse_args()
    sys.exit(run())
