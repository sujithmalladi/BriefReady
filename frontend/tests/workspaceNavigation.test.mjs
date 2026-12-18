import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialWorkspaceRoute, initialManualMode, hashNavigation, exitConfirmation } from '../src/workspaceNavigation.mjs'
const demo={kind:'demo'}, personal={kind:'password'}
const workspaceRoutes=['workspace','overview','evidence','settings']
const event=(overrides={})=>hashNavigation({account:demo,currentRoute:'workspace',currentHash:'#workspace',newHash:'#workspace',oldHash:'#home',workspaceRoutes,...overrides})
test('fresh demo opens AI-assisted by default',()=>{assert.equal(initialManualMode(undefined),false);assert.equal(initialManualMode(null),false)})
test('refresh preserves an explicitly selected analysis mode',()=>{assert.equal(initialManualMode({manualMode:true}),true);assert.equal(initialManualMode({manualMode:false}),false)})
test('fresh login opens workspace even from empty or home hash',()=>{for(const account of [demo,personal])for(const hash of ['', '#home','#unknown','#workspace'])assert.equal(initialWorkspaceRoute(account,hash,null,workspaceRoutes),'workspace')})
test('guest cannot navigate to workspace through hash',()=>{assert.equal(initialWorkspaceRoute(null,'#workspace',null,workspaceRoutes),'home');assert.deepEqual(event({account:null}),{action:'restore',route:'home'})})
test('valid saved report route is restored',()=>{assert.equal(initialWorkspaceRoute(personal,'#home',{result:{},route:'evidence'},workspaceRoutes),'evidence');assert.equal(initialWorkspaceRoute(personal,'#overview',null,workspaceRoutes),'workspace')})
test('entering a demo is navigation not logout',()=>assert.deepEqual(event(),{action:'navigate',route:'workspace'}))
test('stale home hashchange queued before login is ignored',()=>assert.deepEqual(event({newHash:'#home',oldHash:'#overview'}),{action:'ignore'}))
test('unknown and empty hashes never count as logout',()=>{for(const hash of ['', '#invalid'])assert.deepEqual(event({currentHash:hash,newHash:hash,oldHash:'#workspace'}),{action:'restore',route:'workspace'})})
test('unrelated home transition restores active route',()=>assert.deepEqual(event({currentHash:'#home',newHash:'#home',oldHash:'#evidence'}),{action:'restore',route:'workspace'}))
test('real browser back from workspace to home is an exit',()=>assert.deepEqual(event({currentHash:'#home',newHash:'#home',oldHash:'#workspace'}),{action:'exit',route:'workspace'}))
test('unused demo exits without logout confirmation; analysed demo gets distinct warning',()=>{assert.equal(exitConfirmation(demo,false),null);assert.match(exitConfirmation(demo,true),/^Exit demo\?/);assert.doesNotMatch(exitConfirmation(demo,true),/log out/)})
test('personal accounts retain confirmation even without a report',()=>{assert.match(exitConfirmation(personal,false),/Are you sure you want to log out/);assert.match(exitConfirmation({kind:'google'},true),/Are you sure you want to log out/);assert.equal(exitConfirmation(null,false),null)})
