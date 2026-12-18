// Presentation-only utilities; do not mutate the analysis report.
export function requirementMatches(requirements, search) {
  const query = String(search ?? '').trim().toLowerCase()
  return requirements.filter(item => [item.id, item.requirement, item.category, item.status, item.candidate_text]
    .filter(Boolean).join(' ').toLowerCase().includes(query))
}

export function requirementDistribution(requirements) {
  const total = requirements.length
  const counts = {Confirmed: 0, Unclear: 0, Missing: 0, Other: 0}
  for (const item of requirements) {
    const status = ['Confirmed', 'Unclear', 'Missing'].includes(item.status) ? item.status : 'Other'
    counts[status]++
  }
  let end = 0
  const rows = Object.entries(counts).filter(([status, count]) => status !== 'Other' || count > 0).map(([status, count]) => {
    const percentage = total ? count / total * 100 : 0
    const start = end
    end += percentage
    return {status, count, percentage, start, end}
  })
  return {total, rows}
}

export function createBriefEmailMessage(brief, stale) {
  return `Hello,\n\nPlease find the project brief below for your review.\n\n${stale ? 'Note: This is a saved or edited snapshot; please verify it against the latest requirements.\n\n' : ''}${brief}\n\nPlease confirm the requirements and any outstanding decisions.\n\nPrepared with BriefReady`
}

// Start clipboard writing inside the original user gesture; never wait before opening a compose link.
export function copyLongDraft(draft, message, clipboard) {
  if (draft.includesBody) return Promise.resolve('prefilled')
  try {
    if (typeof clipboard?.writeText !== 'function') return Promise.resolve('unavailable')
    return Promise.resolve(clipboard.writeText(message)).then(() => 'copied', () => 'unavailable')
  } catch { return Promise.resolve('unavailable') }
}
