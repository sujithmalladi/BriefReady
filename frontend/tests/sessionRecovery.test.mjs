import {test} from 'node:test'
import assert from 'node:assert/strict'
import {KEY, MODE_KEY, MAX_AGE, readRecovery, saveRecovery, clearRecovery, chooseRecoveryMode} from "../src/sessionRecovery.mjs"
class Store {
  m=new Map()
  getItem(k){return this.m.get(k)??null}
  setItem(k,v){this.m.set(k,v)}
  removeItem(k){this.m.delete(k)}
}
const stores=()=>({tab:new Store(),device:new Store()})
const validate=r=>{if(!r?.session_id||!Array.isArray(r?.report?.questions)||!Array.isArray(r?.report?.requirements)||!Array.isArray(r?.checklist))throw Error('invalid')}
const fixture=()=>({result:{session_id:'abc',report:{requirements:[{id:'R1'}],questions:[{id:'Q1'}]},checklist:[{id:'T1'}]},requestText:'Build a hospital website.',sampleName:'',manualMode:false,reportCapturedAt:'now',brief:'Edited brief',briefStale:true,checkedTasks:{T1:true,T2:true},selectedId:'R1',questionId:'Q1',answer:'Client provides assets.',route:'brief'})
const now=1000000000
const read=(s,t=now)=>readRecovery(s,validate,t)
test('default tab mode and no saved project',()=>assert.deepEqual(read(stores()),{mode:'tab',state:null}))
test('tab refresh preserves report edits and draft without device storage',()=>{const s=stores();assert.equal(saveRecovery(s,'tab',fixture(),now),true);assert.equal(s.device.getItem(KEY),null);const r=read(s);assert.equal(r.state.brief,'Edited brief');assert.equal(r.state.answer,'Client provides assets.');assert.deepEqual(r.state.checkedTasks,{T1:true});assert.equal(r.state.route,'brief')})
test('device opt-in supports new tab or browser restart',()=>{const s=stores();chooseRecoveryMode(s,'device');saveRecovery(s,'device',fixture(),now);assert.equal(read({tab:new Store(),device:s.device}).mode,'device');assert.equal(read({tab:new Store(),device:s.device}).state.result.session_id,'abc')})
test('disable removes both copies and prevents restoration',()=>{const s=stores();saveRecovery(s,'device',fixture(),now);assert.equal(chooseRecoveryMode(s,'off'),true);assert.equal(s.tab.getItem(KEY),null);assert.equal(s.device.getItem(KEY),null);assert.deepEqual(read(s),{mode:'off',state:null})})
test('clear project removes both stored copies',()=>{const s=stores();saveRecovery(s,'device',fixture(),now);assert.equal(clearRecovery(s),true);assert.equal(read(s).state,null)})
test('snapshot expiration on read',()=>{const s=stores();saveRecovery(s,'device',fixture(),now);assert.equal(read(s,now+MAX_AGE+1).state,null);assert.equal(s.device.getItem(KEY),null);assert.equal(s.tab.getItem(KEY),null)})
test('corrupted or incompatible snapshot discarded',()=>{const s=stores();s.tab.setItem(KEY,'{');assert.equal(read(s).state,null);s.tab.setItem(KEY,JSON.stringify({version:99}));assert.equal(read(s).state,null)})
test('invalid report discarded',()=>{const s=stores();saveRecovery(s,'tab',{...fixture(),result:{}},now);assert.equal(read(s).state,null)})
test('stale draft question removed',()=>{const s=stores();saveRecovery(s,'tab',{...fixture(),questionId:'gone'},now);assert.equal(read(s).state.answer,'');assert.equal(read(s).state.questionId,'')})
test('request draft before analysis survives',()=>{const s=stores();saveRecovery(s,'tab',{...fixture(),result:null,brief:'',checkedTasks:{},route:'workspace'},now);assert.equal(read(s).state.requestText,'Build a hospital website.');assert.equal(read(s).state.result,null)})
test('blocked storage does not crash and reports failure',()=>{const s={tab:{getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}},device:new Store()};assert.equal(saveRecovery(s,'tab',fixture(),now),false);assert.equal(read(s).state,null)})
test('oversized snapshot fails without keeping stale copy',()=>{const s=stores();saveRecovery(s,'tab',fixture(),now);assert.equal(saveRecovery(s,'tab',{...fixture(),brief:'x'.repeat(2*1024*1024)},now),false);assert.equal(s.tab.getItem(KEY),null)})
test('switching to tab clears remembered device snapshot',()=>{const s=stores();saveRecovery(s,'device',fixture(),now);chooseRecoveryMode(s,'tab');assert.equal(s.device.getItem(KEY),null);assert.equal(read(s).mode,'tab')})
test('empty project is not retained',()=>{const s=stores();saveRecovery(s,'tab',fixture(),now);saveRecovery(s,'tab',{...fixture(),result:null,requestText:''},now);assert.equal(read(s).state,null)})
