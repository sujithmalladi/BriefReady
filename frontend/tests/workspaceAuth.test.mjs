import {test} from 'node:test'
import assert from 'node:assert/strict'
import {supportsFileShare,shareFile,scopedStores,authHeaders,setToken,loginWorkspace,restoreWorkspace,logoutWorkspace,prepareShareFile} from '../src/workspaceAuth.mjs'
const file = new File(['%PDF-example'],'BriefReady-Project-Brief.pdf',{type:'application/pdf'})
const data={scope:'scope-long-enough-for-testing',kind:'demo',name:'Demo',email:'',token:'a'.repeat(43)}
function storage(){let m=new Map;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
test('native share requires canShare support',()=>{assert.equal(supportsFileShare(file,{}),false);assert.equal(supportsFileShare(file,{share(){},canShare(){return false}}),false);assert.equal(supportsFileShare(file,{share(){},canShare(){throw Error()}}),false)})
test('native share receives an actual PDF file synchronously',async()=>{let called=false;const nav={canShare:({files})=>files[0]===file,share(value){called=true;assert.equal(value.files[0].name,file.name);return Promise.resolve()}};const promise=shareFile(file,nav);assert.equal(called,true);await promise})
test('unsupported share rejects without sending',()=>assert.throws(()=>shareFile(file,{})))
test('workspace storage is isolated by scope',()=>{globalThis.window={sessionStorage:storage()};const a=scopedStores({scope:'a'}),b=scopedStores({scope:'b'});a.tab.setItem('report','private');assert.equal(b.tab.getItem('report'),null);assert.equal(a.tab.getItem('report'),'private');assert.equal(a.device.getItem('report'),null)})
test('guest does not restore prior workspace content',()=>{globalThis.window={sessionStorage:storage()};scopedStores({scope:'a'}).tab.setItem('report','private');assert.equal(scopedStores(null).tab.getItem('report'),null)})
test('server-issued bearer token is stored in tab only and revoked on logout',async()=>{globalThis.sessionStorage=storage();globalThis.fetch=async(url,options)=>{if(url.endsWith('/demo'))return Response.json(data);if(url.endsWith('/me')){assert.equal(options.headers.Authorization,'Bearer '+data.token);return Response.json(data)}if(url.endsWith('/logout'))return Response.json({status:'signed_out'});throw Error(url)};const account=await loginWorkspace('demo');assert.equal(account.token,undefined);assert.equal(authHeaders().Authorization,'Bearer '+data.token);assert.equal((await restoreWorkspace()).kind,'demo');await logoutWorkspace();assert.deepEqual(authHeaders(),{});assert.equal(await restoreWorkspace(),null)})
test('expired auth is cleared',async()=>{globalThis.sessionStorage=storage();setToken(data.token);globalThis.fetch=async()=>Response.json({detail:'expired'},{status:401});assert.equal(await restoreWorkspace(),null);assert.deepEqual(authHeaders(),{})})
test('PDF preparation returns a named File from backend bytes',async()=>{globalThis.fetch=async(url,options)=>{assert.ok(url.endsWith('/auth/pdf'));assert.equal(JSON.parse(options.body).brief,'Test');return new Response('%PDF-example',{headers:{'content-type':'application/pdf'}})};const f=await prepareShareFile('Test');assert.equal(f.name,'BriefReady-Project-Brief.pdf');assert.equal(f.type,'application/pdf')})
test('non-PDF response fails closed',async()=>{globalThis.fetch=async()=>Response.json({wrong:true});await assert.rejects(prepareShareFile('Test'),/Unexpected PDF/)})

test('registration ignores legacy remember argument and stores only tab token',async()=>{
  globalThis.sessionStorage=storage();globalThis.localStorage=storage()
  const personal={...data,kind:'password',email:'student@example.com',remembered:true}
  globalThis.fetch=async(url,options)=>{assert.ok(url.endsWith('/auth/register'));const body=JSON.parse(options.body);assert.equal(body.stay_signed_in,false);assert.equal(body.first_name,'Test');assert.equal(body.password,'some-long-password');return Response.json(personal)}
  const a=await loginWorkspace('signup',{first_name:'Test',last_name:'User',phone:'',email:personal.email,password:'some-long-password',confirm_password:'some-long-password'},true)
  assert.equal(a.kind,'password');assert.equal(a.token,undefined);assert.equal(sessionStorage.getItem('briefready-workspace-token-v1'),personal.token);assert.equal(localStorage.getItem('briefready-remember-token-v1'),null)
})
test('old remembered token is cleared and not restored',async()=>{
  globalThis.sessionStorage=storage();globalThis.localStorage=storage();setToken('');localStorage.setItem('briefready-remember-token-v1',data.token)
  globalThis.fetch=async()=>{throw Error('No remembered-token request should occur')}
  assert.equal(await restoreWorkspace(),null);assert.equal(localStorage.getItem('briefready-remember-token-v1'),null)
})
test('password login without remember stays in tab only',async()=>{
  globalThis.sessionStorage=storage();globalThis.localStorage=storage()
  globalThis.fetch=async(url,options)=>{assert.ok(url.endsWith('/auth/login'));assert.equal(JSON.parse(options.body).stay_signed_in,false);return Response.json({...data,kind:'password'})}
  await loginWorkspace('login',{email:'student@example.com',password:'test'})
  assert.equal(sessionStorage.getItem('briefready-workspace-token-v1'),data.token);assert.equal(localStorage.getItem('briefready-remember-token-v1'),null)
})
test('demo is never remembered',async()=>{
  globalThis.sessionStorage=storage();globalThis.localStorage=storage();globalThis.fetch=async()=>Response.json({...data,remembered:true})
  await loginWorkspace('demo',null,true);assert.equal(localStorage.getItem('briefready-remember-token-v1'),null)
})
