// Local recovery only: never a source of authorization for server writes.
export const KEY = 'briefready-project-recovery-v1'
export const MODE_KEY = 'briefready-recovery-mode-v1'
export const MAX_AGE = 24 * 60 * 60 * 1000
const MAX_SIZE = 2 * 1024 * 1024
const modes = ['off', 'tab', 'device']
const routes = ['home','workspace','overview','evidence','scope','clarify','brief','deliverables','settings']
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v, max) => typeof v === 'string' && v.length <= max
const get = (s, k) => { try { return s?.getItem(k) ?? null } catch { return null } }
const remove = (s, k) => { try { s?.removeItem(k); return Boolean(s) } catch { return false } }
const put = (s,k,v) => { try { if (!s) return false; s.setItem(k,v); return true } catch { return false } }
export function browserStores() {
  let tab, device
  try { tab = window.sessionStorage } catch {}
  try { device = window.localStorage } catch {}
  return {tab,device}
}
export function clearRecovery(stores) {
  const tab = remove(stores.tab, KEY), device = remove(stores.device, KEY)
  return tab && device
}
export function chooseRecoveryMode(stores, mode) {
  if (!modes.includes(mode)) return false
  const saved = put(stores.tab, MODE_KEY, mode)
  const cleared = mode === 'device' ? true : remove(stores.device, KEY)
  const tabCleared = mode === 'off' ? remove(stores.tab, KEY) : true
  return saved && cleared && tabCleared
}
function decode(raw, validateReport, now) {
  if (!raw || raw.length > MAX_SIZE) return null
  try {
    const x = JSON.parse(raw)
    if (!object(x) || x.version !== 1 || !Number.isFinite(x.savedAt) || x.savedAt > now || now - x.savedAt > MAX_AGE || !['tab','device'].includes(x.mode)) return null
    const s = x.state
    if (!object(s) || !str(s.requestText,10000) || !str(s.brief,MAX_SIZE) || !str(s.answer,3000) || typeof s.manualMode !== 'boolean' || typeof s.briefStale !== 'boolean' || !object(s.checkedTasks)) return null
    if (s.result !== null) validateReport(s.result)
    if (!s.result && !s.requestText.trim()) return null
    const validQuestion = s.result?.report.questions.some(q => q.id === s.questionId)
    const checkedTasks = Object.fromEntries((s.result?.checklist || []).filter(t => Object.hasOwn(s.checkedTasks,t.id) && s.checkedTasks[t.id] === true).map(t => [t.id,true]))
    return {...x, state:{...s, route:routes.includes(s.route)?s.route:'workspace', sampleName:str(s.sampleName,100)?s.sampleName:'', reportCapturedAt:str(s.reportCapturedAt,100)?s.reportCapturedAt:'', questionId:validQuestion?s.questionId:'', answer:validQuestion?s.answer:'', selectedId:s.result?.report.requirements.some(r=>r.id===s.selectedId)?s.selectedId:null, checkedTasks}}
  } catch { return null }
}
export function readRecovery(stores, validateReport, now=Date.now()) {
  const preference = get(stores.tab, MODE_KEY)
  if (preference === 'off') return {mode:'off',state:null}
  const rawTab = get(stores.tab, KEY)
  const tab = decode(rawTab, validateReport, now)
  if (rawTab && !tab) remove(stores.tab, KEY)
  if (tab) return {mode:preference === 'tab'?'tab':tab.mode,state:tab.state}
  if (preference !== 'tab') {
    const rawDevice = get(stores.device, KEY)
    const device = decode(rawDevice, validateReport, now)
    if (rawDevice && (!device || device.mode !== 'device')) remove(stores.device, KEY)
    if (device?.mode === 'device') return {mode:'device',state:device.state}
  }
  return {mode:preference === 'device'?'device':'tab',state:null}
}
export function saveRecovery(stores, mode, state, now=Date.now()) {
  if (mode === 'off') return remove(stores.tab, KEY)
  if (!['tab','device'].includes(mode)) return false
  if (!state.result && !state.requestText.trim()) return mode === 'device' ? clearRecovery(stores) : remove(stores.tab,KEY)
  let raw
  try { raw=JSON.stringify({version:1,mode,savedAt:now,state}) } catch { return false }
  if (raw.length > MAX_SIZE) { remove(stores.tab,KEY); if(mode==='device')remove(stores.device,KEY); return false }
  const tab = put(stores.tab, KEY, raw)
  if (!tab) remove(stores.tab, KEY)
  if (mode !== 'device') return tab
  const device = put(stores.device,KEY,raw)
  if (!device) remove(stores.device,KEY)
  return tab && device
}
