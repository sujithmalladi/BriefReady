import test from 'node:test'
import assert from 'node:assert/strict'
import {questionPriority, validRecipient, cleanSubject, makeEmailDraft, makeWebEmailDraft, MAILTO_LIMIT} from '../src/briefSharing.mjs'

test('high score overrides medium display but does not mutate backend data', () => {
  const question = {priority:'Medium', critical:false, risk:{score:4.8}}
  const old = structuredClone(question)
  assert.equal(questionPriority(question).level, 'High')
  assert.deepEqual(question, old)
})
test('critical override even with lower score', () => assert.equal(questionPriority({priority:'Medium',critical:true,risk:{score:3.3}}).level,'High'))
test('threshold boundaries', () => { for (const [score,level] of [[1,'Low'],[2.49,'Low'],[2.5,'Medium'],[3.99,'Medium'],[4,'High'],[5,'High']]) assert.equal(questionPriority({risk:{score}}).level,level) })
test('missing or invalid scores preserve original priority', () => { for (const risk of [undefined,{}, {score:NaN},{score:'4.8'},{score:9}]) assert.equal(questionPriority({priority:'Medium',risk}).level,'Medium') })
test('unknown priority fallback', () => assert.equal(questionPriority({}).level,'Unknown'))
test('valid conventional recipient addresses', () => {for(const a of ['client@example.com','a.b+tag@sub.example.org','a%tag@example.com']) assert.equal(validRecipient(a),true)})
test('reject address lists, header injection and malformed addresses', () => {for(const a of ['','a','x@example.com,y@example.com','x@example.com\r\nBcc:y@example.com','x..y@example.com','x@-example.com','mailto:x@example.com','x@example','x@ex ample.com']) assert.equal(validRecipient(a),false,a)})
test('subject cleans header controls', () => assert.equal(cleanSubject('Hello\r\nBcc: test'),'Hello Bcc: test'))
test('short message correctly encodes Unicode and reserved characters', () => {const r=makeEmailDraft({recipient:'a+tag@example.com',subject:'Brief & notes',body:'Hello ₹\nA&B?'});assert.equal(r.includesBody,true);assert.match(r.href,/^mailto:a%2Btag@example\.com\?/);assert.equal(new URL(r.href).searchParams.get('body'),'Hello ₹\r\nA&B?');assert.equal(new URL(r.href).searchParams.get('subject'),'Brief & notes')})
test('long message opens recipient and subject only, no truncation', () => {const r=makeEmailDraft({recipient:'a@example.com',subject:'Brief',body:'₹'.repeat(2500)});assert.equal(r.includesBody,false);assert.ok(r.href.length<=MAILTO_LIMIT);assert.equal(new URL(r.href).searchParams.has('body'),false)})
test('invalid email inputs fail closed', () => {for (const data of [{recipient:'invalid',subject:'x',body:'x'},{recipient:'a@example.com',subject:'',body:'x'},{recipient:'a@example.com',subject:'x',body:' '},{recipient:'a@example.com',subject:'x'.repeat(181),body:'x'}]) assert.throws(()=>makeEmailDraft(data))})

test('Gmail compose uses fixed origin and encodes all fields', () => {const d=makeWebEmailDraft('gmail',{recipient:'a+tag@example.com',subject:'A & B',body:'Hi ₹\nA&B'}); const u=new URL(d.href);assert.equal(u.origin,'https://mail.google.com');assert.equal(u.searchParams.get('to'),'a+tag@example.com');assert.equal(u.searchParams.get('su'),'A & B');assert.equal(u.searchParams.get('body'),'Hi ₹\r\nA&B');assert.equal(d.includesBody,true)})
test('Outlook compose uses fixed origin and correct subject', () => {const d=makeWebEmailDraft('outlook',{recipient:'a@example.com',subject:'Brief #1',body:'Message'});const u=new URL(d.href);assert.equal(u.origin,'https://outlook.live.com');assert.equal(u.searchParams.get('subject'),'Brief #1');assert.equal(u.searchParams.get('body'),'Message')})
test('default mail app retains mailto behavior', () => {const data={recipient:'a@example.com',subject:'Brief',body:'Message'};assert.deepEqual(makeWebEmailDraft('default',data),makeEmailDraft(data))})
test('long drafts retain recipient and subject but omit full body for every provider', () => {for(const provider of ['gmail','outlook','default']){const d=makeWebEmailDraft(provider,{recipient:'a@example.com',subject:'Brief',body:'₹'.repeat(2500)});assert.equal(d.includesBody,false);assert.equal(new URL(d.href).searchParams.has('body'),false);assert.ok(d.href.length<=MAILTO_LIMIT)}})
test('untrusted providers and invalid recipients rejected', () => {assert.throws(()=>makeWebEmailDraft('https://evil.example',{recipient:'a@example.com',subject:'Brief',body:'x'}));for(const provider of ['gmail','outlook','default'])assert.throws(()=>makeWebEmailDraft(provider,{recipient:'x@example.com,y@example.com',subject:'Brief',body:'x'}))})
