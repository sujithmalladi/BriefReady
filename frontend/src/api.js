import { authHeaders } from "./workspaceAuth.mjs"
const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const REQUEST_TIMEOUT_MS = 150000

export class ApiError extends Error {
  constructor(message, code, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export function isUncertainWrite(error) {
  return ['NETWORK_ERROR', 'TIMEOUT', 'INVALID_RESPONSE'].includes(error?.code) || error?.status >= 500
}

const isText = value => typeof value === 'string'
const isRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value))
export function validateReport(data) {
  const report = data?.report
  const counts = ['confirmed_count', 'unclear_count', 'missing_count']
  const valid = isRecord(data) && ['session_id', 'project_name', 'project_type', 'original_text', 'brief', 'questions_text'].every(k => isText(data[k])) && data.session_id.length > 0 && ['AI', 'Manual'].includes(data.mode) && isRecord(report) && counts.every(k => Number.isInteger(report[k]) && report[k] >= 0) && Number.isFinite(report.completeness_score) && report.completeness_score >= 0 && report.completeness_score <= 100 && isText(report.readiness_status) && Array.isArray(report.requirements) && report.requirements.every(r => isRecord(r) && ['id','category','requirement','reason'].every(k => isText(r[k])) && ['Confirmed','Unclear','Missing'].includes(r.status)) && Array.isArray(report.questions) && report.questions.every(q => isRecord(q) && ['id','requirement_id','question','reason','priority'].every(k => isText(q[k])) && ['High','Medium','Low'].includes(q.priority) && typeof q.critical === 'boolean') && Array.isArray(report.clarification_history) && report.clarification_history.every(h => isRecord(h) && ['question_id','requirement_id','question','previous_requirement','previous_status','client_answer'].every(k => isText(h[k])) && typeof h.approved === 'boolean') && Array.isArray(report.critical_blockers) && report.critical_blockers.every(isText) && (report.rejected_suggestions == null || (Array.isArray(report.rejected_suggestions) && report.rejected_suggestions.every(isRecord))) && Array.isArray(data.checklist) && data.checklist.every(t => isRecord(t) && isText(t.id) && isText(t.task))
  if (!valid) throw new ApiError('The server returned an incomplete report. Existing work was preserved.', 'INVALID_RESPONSE')
  if (counts.reduce((sum,k) => sum + report[k],0) !== report.requirements.length) throw new ApiError('The server returned inconsistent requirement counts.', 'INVALID_RESPONSE')
  return data
}

async function request(path, options = {}, reportResponse = false, expectedSession = null) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {'Content-Type': 'application/json', ...authHeaders(), ...options.headers},
      signal: controller.signal,
      cache: 'no-store',
    })
    let data
    try {
      data = await response.json()
    } catch (error) {
      if (controller.signal.aborted || error?.name === 'AbortError') throw error
      if (response.ok) throw new ApiError('The server returned an unreadable response. Existing work was preserved.', 'INVALID_RESPONSE', response.status)
    }
    if (!response.ok) {
      const detail = data?.detail
      if (response.status === 404 && detail?.code === 'SESSION_UNAVAILABLE') {
        throw new ApiError('Analysis session expired or was not found. Export your existing work before starting a new analysis.', 'SESSION_UNAVAILABLE', 404)
      }
      const fallback = response.status === 429 ? 'Request limit reached. Try later or use rule-only analysis.'
        : response.status === 503 || response.status === 502 || response.status === 504 ? 'Service temporarily unavailable. Check your connection or try again later.'
        : response.status === 422 || response.status === 400 ? 'Invalid request. Check your input.'
        : response.status === 413 ? 'Request is too large.'
        : 'The request could not be processed. Please try again.'
      const message = typeof detail === 'string' && detail.trim() && detail.length <= 500 ? detail : fallback
      throw new ApiError(message, response.status === 429 ? 'RATE_LIMIT' : 'HTTP_ERROR', response.status)
    }
    if (!isRecord(data)) throw new ApiError('The server returned an unexpected response.', 'INVALID_RESPONSE', response.status)
    if (reportResponse) {
      validateReport(data)
      if (expectedSession && data.session_id !== expectedSession) throw new ApiError('The server returned a different session. Existing work was preserved.', 'INVALID_RESPONSE')
    }
    return data
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (controller.signal.aborted || error?.name === 'AbortError') throw new ApiError('The request timed out. The server may still be processing it. Check the session before retrying an update.', 'TIMEOUT')
    throw new ApiError('Could not reach the server. Check your connection and backend. Existing work was preserved.', 'NETWORK_ERROR')
  } finally {
    clearTimeout(timer)
  }
}

export function analyseProject(requestText, manualMode) {
  return request('/analyse', {method: 'POST', body: JSON.stringify({request_text: requestText, manual_mode: manualMode})}, true)
}
export function clarifyProject(sessionId, questionId, answer) {
  return request(`/clarify/${encodeURIComponent(sessionId)}`, {method: 'POST', body: JSON.stringify({question_id: questionId, answer, approved: true})}, true, sessionId)
}
export function addManualEvidence(sessionId, data) {
  return request(`/manual-evidence/${encodeURIComponent(sessionId)}`, {method: 'POST', body: JSON.stringify(data)}, true, sessionId)
}
export function generateSuggestions(sessionId, questionId) {
  return request(`/suggestions/${encodeURIComponent(sessionId)}`, {method: 'POST', body: JSON.stringify({question_id: questionId})})
}
export function getSession(sessionId) {
  return request(`/session/${encodeURIComponent(sessionId)}`, {method: 'GET'}, true, sessionId)
}
export const suggestAnswers = generateSuggestions


export async function reviewClarification(sessionId, questionId, answer) {
  const data = await request(`/clarify-review/${encodeURIComponent(sessionId)}`, {method: 'POST', body: JSON.stringify({question_id: questionId, answer, approved: false})})
  if (!['passed', 'review', 'blocked'].includes(data.status) || typeof data.reason !== 'string' || !Array.isArray(data.conflicts) || !data.conflicts.every(isText) || !Array.isArray(data.affected_categories) || !data.affected_categories.every(isText) || (data.follow_up != null && !isText(data.follow_up))) throw new ApiError('The server returned an incomplete answer review.', 'INVALID_RESPONSE')
  return data
}

export function clarifyBatch(sessionId, answers) {
  return request(`/clarify-batch/${encodeURIComponent(sessionId)}`, {method: 'POST', body: JSON.stringify({answers})}, true, sessionId)
}
