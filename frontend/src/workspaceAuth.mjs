const API = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
export const GOOGLE_CLIENT_ID = (import.meta.env?.VITE_GOOGLE_CLIENT_ID || '').trim()
const TOKEN_KEY = 'briefready-workspace-token-v1'
const REMEMBER_KEY = 'briefready-remember-token-v1'
let token = ''
export function authHeaders() { return token ? {Authorization:`Bearer ${token}`} : {} }
function clearLegacyRemembered() {
  try { localStorage.removeItem(REMEMBER_KEY) } catch {}
}
export function setToken(value) {
  token=value||''
  clearLegacyRemembered()
  try { sessionStorage.removeItem(TOKEN_KEY); if(token)sessionStorage.setItem(TOKEN_KEY,token) } catch {}
}
export function storedToken() {
  clearLegacyRemembered()
  try { return sessionStorage.getItem(TOKEN_KEY)||'' } catch { return '' }
}
export function scopedStores(account) {
  // No previous anonymous snapshots or other account snapshots may be loaded.
  // Workspace snapshots are scoped to this temporary login and tab only.
  const memory = new Map()
  let store
  try { store = account ? window.sessionStorage : null } catch {}
  const scoped = {
    getItem(k) { return store ? store.getItem(`br-auth:${account.scope}:${k}`) : memory.get(k) ?? null },
    setItem(k,v) { if (store) store.setItem(`br-auth:${account.scope}:${k}`,v); else memory.set(k,v) },
    removeItem(k) { if (store) store.removeItem(`br-auth:${account.scope}:${k}`); else memory.delete(k) },
  }
  // Device recovery is deliberately disabled for authenticated workspaces.
  const empty = { getItem:()=>null, setItem:()=>{}, removeItem:()=>{} }
  return {tab:scoped,device:empty}
}
async function authFetch(path, body, pdf=false) {
  const res = await fetch(`${API}/auth/${path}`, {method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...authHeaders()},body:body===undefined?undefined:JSON.stringify(body), cache:'no-store',signal:AbortSignal.timeout(30000)})
  if (!res.ok) {
    let data;try {data=await res.json()}catch{}
    const err = new Error(typeof data?.detail==='string'?data.detail:`Workspace request failed (${res.status}).`)
    err.status=res.status;throw err
  }
  if(pdf){if(!res.headers.get('content-type')?.includes('application/pdf'))throw new Error('Unexpected PDF response.');return res.blob()}
  return res.json()
}
function validAccount(data) { return data && ['google','demo','password'].includes(data.kind) && typeof data.scope==='string' && data.scope.length>=20 && typeof data.name==='string' && typeof data.email==='string' }
export async function loginWorkspace(kind, credential) {
  const paths={demo:'demo',google:'google',login:'login',signup:'register'}
  if(!Object.hasOwn(paths,kind))throw new Error('Unknown sign-in method.')
  const body=kind==='demo'?{}:kind==='google'?{credential,stay_signed_in:false}:{...credential,stay_signed_in:false}
  const data=await authFetch(paths[kind],body)
  if(!validAccount(data)||typeof data.token!=='string'||data.token.length<40)throw new Error('Invalid workspace response.')
  setToken(data.token);const {token:ignored,remembered,...account}=data;return account
}
export async function restoreWorkspace() {
  const value=storedToken();if(!value)return null
  token=value
  try {const data=await authFetch('me');if(!validAccount(data))throw new Error('Invalid workspace response.');return data}
  catch(err){if(err.status===401){setToken('');return null}throw err}
}
export async function logoutWorkspace(){try{if(token)await authFetch('logout',{})}finally{setToken('')}}
export async function prepareShareFile(brief,warning='') {
  const blob=await authFetch('pdf',{brief,warning},true)
  if(!blob.size||blob.size>15*1024*1024)throw new Error('PDF is unavailable or too large to share.')
  return new File([blob],'BriefReady-Project-Brief.pdf',{type:'application/pdf'})
}
export function supportsFileShare(file, nav=globalThis.navigator) {
  try{return Boolean(file&&typeof nav?.share==='function'&&typeof nav?.canShare==='function'&&nav.canShare({files:[file]}))}catch{return false}
}
export function shareFile(file, nav=globalThis.navigator) {
  if(!supportsFileShare(file,nav))throw new Error('This browser cannot share PDF files directly.')
  // Invoke synchronously from the user click to preserve transient activation.
  return nav.share({files:[file],title:'Project brief — BriefReady',text:'Hello, please find the attached project brief for your review.'})
}
export function downloadShareFile(file) {
  const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
