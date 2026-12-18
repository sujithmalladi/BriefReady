const CATEGORY_LABELS = {
  scope: 'Project scope', functional: 'Functional requirements', design: 'Design and usability',
  budget: 'Budget', deadline: 'Delivery timeline', responsibility: 'Responsibilities',
  acceptance: 'Acceptance criteria', constraint: 'Constraints and security', other: 'Other requirements',
}

export function deriveReadiness(report, originalText) {
  const requirements = report.requirements
  const history = report.clarification_history.filter(item => item.approved === true)
  const source = Array.from(originalText)
  const groups = new Map(Object.entries(CATEGORY_LABELS).map(([key, label]) => [key, {key, label, confirmed: 0, unclear: 0, missing: 0, total: 0}]))
  let original = 0
  let approved = 0
  for (const item of requirements) {
    const key = groups.has(item.category) ? item.category : 'other'
    const group = groups.get(key)
    group.total += 1
    if (item.status === 'Confirmed') group.confirmed += 1
    else if (item.status === 'Unclear') group.unclear += 1
    else group.missing += 1
    if (!item.evidence || item.status === 'Missing') continue
    if (item.evidence_source === 'original' && Number.isInteger(item.source_start) && Number.isInteger(item.source_end) && item.source_start >= 0 && item.source_end > item.source_start && item.source_end <= source.length && source.slice(item.source_start, item.source_end).join('') === item.evidence) original += 1
    else if (item.evidence_source === 'client_answer' && history.some(entry => entry.requirement_id === item.id && entry.client_answer === item.evidence)) approved += 1
  }
  const categories = [...groups.values()].map(group => ({...group, status: !group.total ? 'Not tracked' : group.confirmed === group.total ? 'Confirmed' : group.missing ? 'Missing' : 'Unclear'}))
  const pending = report.questions.length
  const resolved = history.length
  const critical = report.questions.filter(item => item.critical).length
  const priority = {High: 3, Medium: 2, Low: 1}
  const nextQuestion = [...report.questions].sort((a,b) => Number(Boolean(b.critical)) - Number(Boolean(a.critical)) || (b.risk?.score ?? 0) - (a.risk?.score ?? 0) || (priority[b.priority] || 0) - (priority[a.priority] || 0))[0] || null
  const covered = original + approved
  const total = requirements.length
  const percent = (n,d) => d ? Math.round(n / d * 1000) / 10 : 0
  return {categories, total, original, approved, covered, coverage: percent(covered,total), pending, resolved, critical, progress: percent(resolved,resolved + pending), rejected: (report.rejected_suggestions || []).length, nextQuestion}
}
