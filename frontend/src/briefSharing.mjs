// Presentation-only risk labels. Never use these for backend ordering or gating.
export function questionPriority(question) {
  const score = question?.risk?.score
  const valid = Number.isFinite(score) && score >= 1 && score <= 5
  if (question?.critical === true) return {level: 'High', label: 'High risk priority', reason: 'Critical gate override'}
  if (valid) {
    const level = score >= 4 ? 'High' : score >= 2.5 ? 'Medium' : 'Low'
    return {level, label: `${level} risk priority`, reason: 'Display threshold only'}
  }
  const level = ['High', 'Medium', 'Low'].includes(question?.priority) ? question.priority : 'Unknown'
  return {level, label: level === 'Unknown' ? 'Priority unavailable' : `${level} priority`, reason: 'Original priority; risk score unavailable'}
}

export function cleanSubject(subject) {
  return String(subject ?? '').replace(/[\r\n\u0000-\u001f\u007f]+/g, ' ').trim()
}

// A single conventional ASCII address; no list, mailto URI or header injection.
export function validRecipient(value) {
  const s = String(value ?? '').trim()
  if (s.length > 254 || /[\r\n\s]/.test(s)) return false
  const at = s.lastIndexOf('@')
  if (at < 1 || at > 64) return false
  const local = s.slice(0, at), domain = s.slice(at + 1)
  return /^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]+(?:\.[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]+)*$/.test(local) &&
    domain.split('.').length >= 2 && domain.split('.').every(part => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(part))
}

// Conservative URI length limit for mail clients. Never silently truncate a brief.
export const MAILTO_LIMIT = 1800
export function makeEmailDraft({recipient, subject, body}) {
  if (!validRecipient(recipient)) throw new Error('Enter one valid recipient email address.')
  const to = String(recipient).trim()
  const title = cleanSubject(subject)
  if (!title || title.length > 180) throw new Error('Enter a subject of 1–180 characters.')
  if (!String(body ?? '').trim()) throw new Error('Enter an email message.')
  const text = String(body).replace(/\r\n|\r|\n/g, '\r\n')
  const base = `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(title)}`
  const full = `${base}&body=${encodeURIComponent(text)}`
  return {href: full.length <= MAILTO_LIMIT ? full : base, includesBody: full.length <= MAILTO_LIMIT}
}

// Only fixed, trusted compose destinations are permitted. No OAuth or sending API.
export function makeWebEmailDraft(provider, data) {
  const draft = makeEmailDraft(data) // reuse recipient, subject and message validation
  const to = String(data.recipient).trim()
  const subject = cleanSubject(data.subject)
  const body = String(data.body).replace(/\r\n|\r|\n/g, '\r\n')
  let base
  if (provider === 'gmail') {
    base = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}`
  } else if (provider === 'outlook') {
    base = `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(to)}&subject=${encodeURIComponent(subject)}`
  } else if (provider === 'default') {
    return draft
  } else {
    throw new Error('Unsupported email application.')
  }
  const full = `${base}&body=${encodeURIComponent(body)}`
  // Use the same conservative limit for all compose links.
  return {href: full.length <= MAILTO_LIMIT ? full : base, includesBody: full.length <= MAILTO_LIMIT}
}
