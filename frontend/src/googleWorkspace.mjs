// Google Identity Services for basic identity only.
export const GOOGLE_CLIENT_ID = (import.meta.env?.VITE_GOOGLE_CLIENT_ID || '').trim()
let loader = null
let configured = null
let active = null
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (loader) return loader
  loader = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.referrerPolicy = 'strict-origin-when-cross-origin'
    const fail = () => { clearTimeout(timer); script.remove(); reject(new Error('Google sign-in unavailable. Try demo access.')) }
    const timer = setTimeout(fail, 15000)
    script.onload = () => { clearTimeout(timer); if (window.google?.accounts?.id) resolve(window.google.accounts.id); else fail() }
    script.onerror = fail
    document.head.appendChild(script)
  }).catch(error => { loader = null; throw error })
  return loader
}
export function mountGoogleButton(node, onCredential, onError, mode = "login") {
  let cancelled = false
  const handler = response => { if (!cancelled && typeof response?.credential === 'string') onCredential(response.credential) }
  loadGoogle().then(gis => {
    if (cancelled) return
    if (configured !== GOOGLE_CLIENT_ID) {
      gis.initialize({client_id: GOOGLE_CLIENT_ID, callback: response => active?.(response), ux_mode:'popup', auto_select:false})
      configured = GOOGLE_CLIENT_ID
    }
    active = handler
    node.replaceChildren()
    gis.renderButton(node, {type:'standard', theme:'outline', size:'large', text:mode === "signup" ? "signup_with" : "signin_with", width:Math.min(280, node.clientWidth || 280)})
  }).catch(error => { if (!cancelled) onError(error.message || 'Google sign-in unavailable.') })
  return () => { cancelled = true; if (active === handler) active = null; node.replaceChildren() }
}
