import test from 'node:test'
import assert from 'node:assert/strict'
import {requirementMatches, requirementDistribution, createBriefEmailMessage, copyLongDraft} from '../src/reviewPolish.mjs'
import {makeWebEmailDraft} from '../src/briefSharing.mjs'
const requirements = [{id:'BR-1',requirement:'Book appointments',status:'Confirmed',category:'functional'}, {id:'BR-2',requirement:'Modern design',status:'Unclear',category:'design'}, {id:'BR-3',requirement:'Hosting and domain details',status:'Missing',category:'scope'}, {id:'BR-4',requirement:'Budget',status:'Missing',category:'budget'}]
test('combined search supports requirement, category and status without mutation', () => {
  const before = structuredClone(requirements)
  assert.deepEqual(requirementMatches(requirements, ' MISSING ').map(x=>x.id), ['BR-3','BR-4'])
  assert.deepEqual(requirementMatches(requirements,'hosting').map(x=>x.id), ['BR-3'])
  assert.deepEqual(requirementMatches(requirements,'functional').map(x=>x.id), ['BR-1'])
  assert.deepEqual(requirements,before)
})
test('empty and unmatched searches are safe', () => {assert.equal(requirementMatches(requirements,'').length,4);assert.deepEqual(requirementMatches(requirements,'unknown'),[])})
test('chart counts and percentages come from report, and update after approval', () => {
  const d=requirementDistribution(requirements)
  assert.equal(d.total,4);assert.deepEqual(d.rows.map(x=>x.count),[1,1,2]);assert.deepEqual(d.rows.map(x=>x.percentage),[25,25,50]);assert.equal(d.rows.at(-1).end,100)
  const updated=requirements.map(x=>x.id==='BR-3'?{...x,status:'Confirmed'}:x)
  assert.deepEqual(requirementDistribution(updated).rows.map(x=>x.count),[2,1,1]);assert.equal(requirements[2].status,'Missing')
})
test('chart does not imply readiness for empty or unknown status',()=>{assert.equal(requirementDistribution([]).total,0);assert.ok(requirementDistribution([]).rows.every(x=>x.percentage===0));assert.equal(requirementDistribution([{status:'other'}]).rows.at(-1).status,'Other')})
test('email message contains real newlines and complete edited brief',()=>{const text='Hello ₹\nSecond line';const body=createBriefEmailMessage(text,true);assert.ok(body.includes('\n\n'+text+'\n\n'));assert.ok(body.includes('saved or edited snapshot'));assert.ok(!body.includes('\\n'))})
test('long draft copies complete text automatically for every provider',async()=>{for(const provider of ['gmail','outlook','default']){const body='₹ long\n'.repeat(1000);let copied;const draft=makeWebEmailDraft(provider,{recipient:'client@example.com',subject:'Brief',body});assert.equal(draft.includesBody,false);const p=copyLongDraft(draft,body,{writeText: value=>{copied=value;return Promise.resolve()}});assert.equal(copied,body);assert.equal(await p,'copied')}})
test('short draft prefills body without touching clipboard',async()=>{const draft=makeWebEmailDraft('gmail',{recipient:'client@example.com',subject:'Brief',body:'Hello'});assert.equal(await copyLongDraft(draft,'Hello',{writeText:()=>{assert.fail('should not copy')}}),'prefilled')})
test('clipboard denial or absence is reported honestly',async()=>{for(const c of [undefined,{writeText:()=>Promise.reject(new Error('Denied'))},{writeText:()=>{throw new Error('Denied')}}])assert.equal(await copyLongDraft({includesBody:false},'text',c),'unavailable')})
