import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyseProject, clarifyProject, getSession, generateSuggestions, isUncertainWrite} from '../src/api.js'
import {deriveReadiness} from '../src/readiness.js'

const report = {
  requirements: [], questions: [], clarification_history: [], critical_blockers: [], rejected_suggestions: [],
  confirmed_count: 0, unclear_count: 0, missing_count: 0, completeness_score: 0, readiness_status: 'Review required',
}
const project = {session_id:'test-id', project_name:'Test project', project_type:'website', original_text:'Build a website.', mode:'Manual', brief:'Draft', questions_text:'', report, checklist:[]}
const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json'}})
function mockFetch(t, implementation) {
  t.mock.method(globalThis, 'fetch', implementation)
}

test('analysis accepts valid report and sends correct mode', async t => {
  mockFetch(t, async (url, options) => {
    assert.equal(url, '/api/analyse')
    assert.deepEqual(JSON.parse(options.body), {request_text:'Build a website.',manual_mode:true})
    return json(project)
  })
  assert.deepEqual(await analyseProject('Build a website.', true),project)
})
test('session unavailable is distinct from ordinary missing question', async t => {
  mockFetch(t, async () => json({detail:{code:'SESSION_UNAVAILABLE',message:'Expired'}},404))
  await assert.rejects(getSession('test-id'), e => e.code === 'SESSION_UNAVAILABLE' && e.status === 404 && !isUncertainWrite(e))
  t.mock.restoreAll()
  mockFetch(t, async () => json({detail:'Question was not found.'},404))
  await assert.rejects(generateSuggestions('test-id','missing'), e => e.code === 'HTTP_ERROR' && e.status === 404)
})
test('network failures do not retry a write automatically', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {throw new TypeError('Network failure')})
  await assert.rejects(clarifyProject('test-id','q','Answer'), e => e.code === 'NETWORK_ERROR' && isUncertainWrite(e))
  assert.equal(fetchMock.mock.callCount(),1)
})
test('non-JSON gateway errors retain status and mark a write uncertain', async t => {
  mockFetch(t, async () => new Response('<html>Gateway error</html>',{status:504}))
  await assert.rejects(clarifyProject('test-id','q','Answer'), e => e.status === 504 && isUncertainWrite(e) && !e.message.includes('<html>'))
})
test('non-JSON success is rejected', async t => {
  mockFetch(t, async () => new Response('<html>Not a report</html>',{status:200}))
  await assert.rejects(analyseProject('Build a website.',false), {code:'INVALID_RESPONSE'})
})
test('incomplete report is rejected before updating state', async t => {
  mockFetch(t, async () => json({...project,report:{}}))
  await assert.rejects(getSession('test-id'), {code:'INVALID_RESPONSE'})
})
test('wrong session ID is rejected', async t => {
  mockFetch(t, async () => json({...project,session_id:'different'}))
  await assert.rejects(clarifyProject('test-id','q','Answer'), {code:'INVALID_RESPONSE'})
})
test('quota message is preserved without retrying', async t => {
  mockFetch(t, async () => json({detail:'Daily application AI limit reached.'},429))
  await assert.rejects(generateSuggestions('test-id','q'), e => e.code === 'RATE_LIMIT' && e.status === 429 && e.message.includes('Daily') && !isUncertainWrite(e))
})
test('abort is treated as an uncertain timeout', async t => {
  mockFetch(t, async () => {throw new DOMException('Aborted','AbortError')})
  await assert.rejects(clarifyProject('test-id','q','Answer'), e => e.code === 'TIMEOUT' && isUncertainWrite(e))
})
test('inconsistent counts are rejected', async t => {
  mockFetch(t, async () => json({...project,report:{...report,confirmed_count:1}}))
  await assert.rejects(getSession('test-id'), {code:'INVALID_RESPONSE'})
})
test('readiness uses real Unicode offsets, approved answers and excludes context-only gaps', () => {
  const original = '📋 Book appointments. Secure.'
  const r = {...report, requirements:[
    {id:'a',category:'functional',status:'Confirmed',evidence_source:'original',source_start:2,source_end:19,evidence:'Book appointments'},
    {id:'b',category:'budget',status:'Confirmed',evidence_source:'client_answer',evidence:'INR 25000'},
    {id:'c',category:'constraint',status:'Unclear',evidence_source:'original',source_start:21,source_end:27,evidence:'Secure'},
    {id:'d',category:'functional',status:'Missing',context_quote:'Book appointments'},
    {id:'e',category:'design',status:'Unclear',evidence_source:'original',source_start:1,source_end:4,evidence:'fake'},
    {id:'f',category:'acceptance',status:'Unclear',evidence_source:'client_answer',evidence:'Unapproved'},
  ], clarification_history:[{approved:true,requirement_id:'b',client_answer:'INR 25000'},{approved:false,requirement_id:'f',client_answer:'Unapproved'}], questions:[{id:'low',priority:'Low',critical:false},{id:'medium',priority:'Medium',critical:true},{id:'high',priority:'High',critical:true}], rejected_suggestions:[{candidate_text:'Invented'}]}
  const result = deriveReadiness(r,original)
  assert.equal(result.total,6)
  assert.equal(result.original,2)
  assert.equal(result.approved,1)
  assert.equal(result.coverage,50)
  assert.equal(result.resolved,1)
  assert.equal(result.progress,25)
  assert.equal(result.rejected,1)
  assert.equal(result.nextQuestion.id,'high')
  assert.equal(result.categories.find(c=>c.key==='functional').status,'Missing')
  assert.equal(result.categories.find(c=>c.key==='scope').status,'Not tracked')
  assert.equal(r.questions[0].id,'low')
})
test('empty report does not imply readiness or 100% evidence coverage', () => {
  const result = deriveReadiness(report,'')
  assert.equal(result.coverage,0)
  assert.equal(result.progress,0)
  assert.equal(result.nextQuestion,null)
  assert.ok(result.categories.every(c=>c.status==='Not tracked'))
})
