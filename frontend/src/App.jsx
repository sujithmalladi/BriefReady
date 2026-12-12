import { useState, useEffect, useRef, useId } from 'react'

import {
  analyseProject,
  clarifyProject,
  addManualEvidence,
  generateSuggestions,
  getSession,
  isUncertainWrite,
} from './api'

import ManualEvidence from './ManualEvidence'
import { deriveReadiness } from './readiness'


// =====================================================
// TEAM INFORMATION
// =====================================================

const TEAM_MEMBERS = [
  'Malladi Sujith Babu',
  'Kasireddy Rajesh Kumar Reddy',
  'S T Yeshwanth',
  'Akkala Vijay Kiran Reddy',
]


// =====================================================
// SAMPLE PROJECTS
// =====================================================

const SAMPLES = {
  Restaurant:
    'Build a modern restaurant website. Customers should be able to view the menu and book tables. I need it quickly and within a reasonable budget.',

  'E-commerce':
    'Build an e-commerce website with product search, shopping cart and order placement. My budget is INR 50,000. Complete it within 30 days. Do not include online payments.',

  'Mobile application':
    'Develop a fitness tracking mobile application with workout logging and daily step tracking. It should be affordable and user-friendly.',

  'AI/ML project':
    'Develop a wind power forecasting system using historical weather data. Predict generation for the next 24 hours and detect manipulated sensor readings.',

  Portfolio:
    'Build a portfolio website with a project gallery, contact form and downloadable resume. It should have a modern design.',

  'College event management':
    'Build a college event management website where students can browse upcoming events, register for competitions and download participation certificates. Administrators should be able to create events and view registered participants. The website should look modern, be affordable and be completed quickly.',
}


// =====================================================
// DASHBOARD CONFIGURATION
// =====================================================

const TABS = [
  ['overview', 'Overview'],
  ['evidence', 'EvidenceGuard'],
  ['scope', 'ScopeRadar'],
  ['clarify', 'ClarifyLoop'],
  ['brief', 'Project brief'],
  ['deliverables', 'Deliverables'],
  ['settings', 'Settings'],
]

const NAV_ICONS = {
  overview: 'dashboard', evidence: 'shield', scope: 'radar',
  clarify: 'message', brief: 'document', deliverables: 'checklist',
  settings: 'settings',
}

const FEATURES = [
  {
    name: 'EvidenceGuard',
    icon: 'shield',
    title: 'Trust the evidence',
    description:
      'Trace extracted requirements back to their original client quotations.',
  },
  {
    name: 'ScopeRadar',
    icon: 'radar',
    title: 'Discover what is missing',
    description:
      'Identify unresolved decisions and critical project blockers.',
  },
  {
    name: 'ClarifyLoop',
    icon: 'message',
    title: 'Resolve uncertainty',
    description:
      'Explore AI-assisted options and turn actual client answers into human-approved requirements.',
  },
]

const PANEL = 'br-panel'
const BUTTON = 'br-button'
const SECONDARY = 'br-secondary'
const INPUT = 'br-input'

// Matches the backend's known editable placeholders.
const ANSWER_PLACEHOLDER = /\[\s*(?:amount|currency|target date|date|duration|number of days|number of weeks|budget|deadline)\s*\]/i

const STATUS = {
  Confirmed: 'status-confirmed',
  Unclear: 'status-unclear',
  Missing: 'status-missing',
}

const PRIORITY = {
  High: 'status-missing',
  Medium: 'status-unclear',
  Low: 'status-neutral',
}


// =====================================================
// SVG ICONS
// =====================================================

const ICONS = {
  dashboard: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
  document: (<><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6" /></>),
  checklist: (<><path d="m3 6 2 2 3-4m-5 8 2 2 3-4m-5 8 2 2 3-4M11 6h10m-10 6h10m-10 6h10" /></>),
  settings: (<><circle cx="12" cy="12" r="3" /><path d="M10 3h4l1 3 3 1 3 3-1 3 1 3-3 3-3-1-1 3h-4l-1-3-3 1-3-3 1-3-1-3 3-3 3-1z" /></>),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  more: (<><circle cx="12" cy="5" r="1.5" fill="currentColor" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /><circle cx="12" cy="19" r="1.5" fill="currentColor" /></>),
  layers: (
    <>
      <path d="m12 2 10 5-10 5L2 7z" />
      <path d="m2 12 10 5 10-5" />
      <path d="m2 17 10 5 10-5" />
    </>
  ),

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),

  back: (
    <path d="M20 12H4m6-6-6 6 6 6" />
  ),

  shield: (
    <>
      <path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),

  radar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <path d="m12 12 7-7" />
    </>
  ),

  message: (
    <path d="M4 4h16v12H9l-5 4zM8 8h8M8 12h5" />
  ),

  download: (
    <path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" />
  ),

  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V4H4v12h4" />
    </>
  ),

  check: (
    <path d="m5 12 4 4L19 6" />
  ),

  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),

  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
      <path d="M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42" />
      <path d="M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
    </>
  ),

  moon: (
    <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z" />
  ),

  users: (
    <>
      <circle cx="9" cy="7" r="4" />
      <path d="M2 21v-2a7 7 0 0 1 14 0v2M17 4a4 4 0 0 1 0 8M22 21v-2a7 7 0 0 0-4-6" />
    </>
  ),

  close: (
    <path d="m6 6 12 12M18 6 6 18" />
  ),

  sparkles: (
    <>
      <path d="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3z" />
      <path d="M19 2v4M17 4h4" />
    </>
  ),

  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),
}


function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {ICONS[name]}
    </svg>
  )
}


// =====================================================
// ROUTING AND REUSABLE COMPONENTS
// =====================================================

function readRoute() {
  const route = window.location.hash.slice(1)

  const valid = [
    'home',
    'workspace',
    ...TABS.map(([id]) => id),
  ]

  return valid.includes(route) ? route : 'home'
}


function Badge({ status }) {
  return (
    <span
      className={`br-status ${
        STATUS[status] || 'status-neutral'
      }`}
    >
      {status}
    </span>
  )
}


function Spinner() {
  return (
    <span
      className="br-spinner"
      aria-hidden="true"
    />
  )
}


function Metric({ label, value, color }) {
  return (
    <div
      className="br-metric"
      data-color={color}
    >
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}


function Heading({ title, description, children }) {
  return (
    <div className="br-section-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>

      {children}
    </div>
  )
}


function OriginalRequestPreview({ text }) {
  return (
    <details className={`${PANEL} br-original-preview`}>
      <summary>Original client request</summary>
      <p className="br-muted mt-3">Read-only original wording. Review it before approving answers or editing the brief.</p>
      <div className="br-source mt-3">{text}</div>
    </details>
  )
}


function HighlightedText({ text, requirement }) {
  const chars = Array.from(text)

  if (
    !requirement ||
    requirement.evidence_source !== 'original' ||
    requirement.source_start == null ||
    requirement.source_end == null
  ) {
    return <span>{text}</span>
  }

  const start = requirement.source_start
  const end = requirement.source_end

  const quote = chars
    .slice(start, end)
    .join('')

  if (
    start < 0 ||
    end <= start ||
    end > chars.length ||
    quote !== requirement.evidence
  ) {
    return <span>{text}</span>
  }

  return (
    <>
      {chars.slice(0, start).join('')}

      <mark>{quote}</mark>

      {chars.slice(end).join('')}
    </>
  )
}


function Distribution({ report }) {
  const total =
    report.confirmed_count +
    report.unclear_count +
    report.missing_count

  const segments = [
    ['Confirmed', report.confirmed_count, '#10b981'],
    ['Unclear', report.unclear_count, '#f59e0b'],
    ['Missing', report.missing_count, '#ef4444'],
  ]

  return (
    <div>

      <div
        className="br-distribution"
        aria-label="Requirement distribution"
      >
        {segments.map(([label, count, color]) => (
          <div
            key={label}
            title={`${label}: ${count}`}
            style={{
              background: color,
              width: total
                ? `${count / total * 100}%`
                : '0%',
            }}
          />
        ))}
      </div>

      <div className="br-legend">
        {segments.map(([label, count, color]) => (
          <span key={label}>
            <i style={{ background: color }} />
            {label}: {count}
          </span>
        ))}
      </div>

    </div>
  )
}


function ReadinessDashboard({ report, originalText, sessionBlocked, busy, onNavigate, onQuestion }) {
  const readiness = deriveReadiness(report, originalText)
  const score = Math.max(0, Math.min(100, report.completeness_score))
  const circumference = 2 * Math.PI * 57
  const next = readiness.nextQuestion
  const reviewExcluded = readiness.rejected > 0 && !next?.critical
  return (
    <>
      <section className={`${PANEL} br-readiness-hero`}>
        <div className="br-readiness-score">
          <svg viewBox="0 0 140 140" role="img" aria-label={`${report.completeness_score}% completeness`}>
            <circle cx="70" cy="70" r="57" className="br-ring-track" fill="none" strokeWidth="10" />
            <circle cx="70" cy="70" r="57" className="br-ring-value" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${score / 100 * circumference} ${circumference}`} transform="rotate(-90 70 70)" />
            <text x="70" y="70" textAnchor="middle" className="br-ring-number">{report.completeness_score}%</text>
            <text x="70" y="88" textAnchor="middle" className="br-ring-label">Completeness</text>
          </svg>
        </div>
        <div className="br-readiness-summary">
          <p className="br-kicker">CURRENT PROJECT READINESS</p>
          <h2>{report.readiness_status}</h2>
          <p className="br-muted">{report.critical_blockers.length} critical blocker(s) · {report.questions.length} pending clarification(s)</p>
          <Distribution report={report} />
          <p className="br-muted">Completeness measures confirmed requirements out of tracked requirements; it is not a risk score or a guarantee of project readiness.</p>
        </div>
      </section>
      <div className="br-insight-grid">
        <section className={PANEL}>
          <Heading title="Evidence coverage" description="Traceable original quotations or human-approved client answers; not semantic verification." />
          <strong className="br-readiness-large">{readiness.covered}/{readiness.total}</strong>
          <p className="br-muted">{readiness.original} source-linked · {readiness.approved} approved answers · {readiness.total - readiness.covered} without verified source links</p>
          <div className="br-progress" role="progressbar" aria-label="Evidence coverage" aria-valuenow={readiness.coverage} aria-valuemin={0} aria-valuemax={100}><div style={{width: `${readiness.coverage}%`}} /></div>
          <p className="br-muted mt-3">{readiness.rejected} unsupported extraction(s) excluded from scope and score.</p>
          <button className={`${SECONDARY} mt-3`} onClick={() => onNavigate('evidence')}>Review EvidenceGuard <Icon name="arrow" size={16} /></button>
        </section>
        <section className={PANEL}>
          <Heading title="Clarification progress" description="Approved answers versus approved plus currently pending questions." />
          <strong className="br-readiness-large">{readiness.resolved}/{readiness.resolved + readiness.pending}</strong>
          <p className="br-muted">{readiness.pending} pending · {readiness.critical} critical</p>
          <div className="br-progress green" role="progressbar" aria-label="Clarification progress" aria-valuenow={readiness.progress} aria-valuemin={0} aria-valuemax={100}><div style={{width: `${readiness.progress}%`}} /></div>
          <button className={`${SECONDARY} mt-3`} onClick={() => onNavigate('clarify')}>Open ClarifyLoop <Icon name="arrow" size={16} /></button>
        </section>
        <section className={PANEL}>
          <Heading title="Critical blockers" />
          {report.critical_blockers.length ? <ul className="br-blockers">{report.critical_blockers.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="br-muted">No critical blockers detected by the current rules.</p>}
          <button className={`${SECONDARY} mt-3`} onClick={() => onNavigate('scope')}>Review scope <Icon name="arrow" size={16} /></button>
        </section>
      </div>
      <section className={`${PANEL} br-category-panel`}>
        <Heading title="Category readiness" description="Current tracked requirements grouped by category. Untracked categories are not considered confirmed." />
        <div className="br-category-list">
          {readiness.categories.map(category => (
            <div className="br-category-row" key={category.key}>
              <div className="br-between"><strong>{category.label}</strong><span className={`br-status ${STATUS[category.status] || 'status-neutral'}`}>{category.status}</span></div>
              <div className="br-category-track" aria-label={`${category.confirmed} of ${category.total} confirmed`}>
                <span className="br-category-confirmed" style={{width: `${category.total ? category.confirmed / category.total * 100 : 0}%`}} />
                <span className="br-category-unclear" style={{width: `${category.total ? category.unclear / category.total * 100 : 0}%`}} />
                <span className="br-category-missing" style={{width: `${category.total ? category.missing / category.total * 100 : 0}%`}} />
              </div>
              <p className="br-muted">{category.confirmed} confirmed · {category.unclear} unclear · {category.missing} missing</p>
            </div>
          ))}
        </div>
      </section>
      <section className={`${PANEL} br-next-action`}>
        <div><p className="br-kicker">RECOMMENDED NEXT STEP</p>
          <h2>{sessionBlocked ? 'Preserve your existing report' : reviewExcluded ? 'Review excluded extractions' : next ? 'Resolve the next clarification' : report.critical_blockers.length ? 'Review remaining blockers' : 'Review the project brief'}</h2>
          <p className="br-muted">{sessionBlocked ? 'Export the current snapshot before starting a new analysis or checking the session.' : reviewExcluded ? 'Check the original request for genuine requirements that may have been omitted.' : next ? `${next.priority} priority: ${next.question}` : report.critical_blockers.length ? 'Check outstanding scope decisions before proceeding.' : 'No current questions remain. Human review is still required.'}</p>
        </div>
        <button className={BUTTON} disabled={busy} onClick={() => sessionBlocked ? onNavigate('brief') : reviewExcluded ? onNavigate('evidence') : next ? onQuestion(next) : onNavigate(report.critical_blockers.length ? 'scope' : 'brief')}>
          {sessionBlocked ? 'Export report' : reviewExcluded ? 'Inspect evidence' : next ? 'Open question' : report.critical_blockers.length ? 'Review scope' : 'Review brief'} <Icon name="arrow" size={17} />
        </button>
      </section>
    </>
  )
}


// =====================================================
// PHASE 13F.3 — CLIENT-SIDE DOCUMENT EXPORT
// =====================================================

function exportSnapshot(result, brief, briefStale, checkedTasks, capturedAt, sessionIssue = '') {
  const report = result.report
  const fields = (items) => items.filter(([, value]) => value != null && value !== '')
  const requirements = (status) => report.requirements
    .filter(item => item.status === status)
    .map(item => ({
      title: `${item.id} — ${item.requirement}${status === 'Confirmed' ? '' : ': To be confirmed'}`,
      fields: fields([
        ['Category', item.category],
        ['Evidence source', item.evidence ? (item.evidence_source === 'client_answer' ? 'Approved client answer' : 'Original request') : null],
        ['Evidence', item.evidence],
        ['Relevance context (not requirement evidence)', item.context_quote],
        ['Review reason', item.reason],
      ]),
    }))
  const history = report.clarification_history || []
  const rejected = report.rejected_suggestions || []
  const blockers = report.critical_blockers || []
  return {
    title: result.project_name || 'Untitled project',
    date: capturedAt,
    mode: result.mode === 'AI' ? 'AI-assisted' : 'Rule-only',
    provider: result.provider || '',
    model: result.model || '',
    notice: [result.notice, sessionIssue].filter(Boolean).join(' '),
    readiness: report.readiness_status,
    completeness: report.completeness_score,
    stats: [
      ['Confirmed', report.confirmed_count],
      ['Unclear', report.unclear_count],
      ['Missing', report.missing_count],
      ['Pending questions', report.questions.length],
    ],
    brief,
    briefLabel: briefStale
      ? 'Edited brief — may be out of date with the current analysis'
      : brief !== result.brief
        ? 'Edited brief — text edits are not verified requirements'
        : 'Generated brief — human review required',
    original: result.original_text,
    sections: [
      { title: 'Critical blockers', empty: 'No critical blockers reported.', entries: blockers.map((text, index) => ({title: `${index + 1}. ${text}`, fields: []})) },
      { title: 'Confirmed requirements', empty: 'No confirmed requirements.', entries: requirements('Confirmed') },
      { title: 'Unclear requirements', empty: 'No unclear requirements.', entries: requirements('Unclear') },
      { title: 'Missing decisions', empty: 'No missing decisions.', entries: requirements('Missing') },
      { title: 'Outstanding clarification questions', empty: 'No current questions remain.', entries: report.questions.map(question => ({
        title: `${question.id} — ${question.question}`,
        fields: fields([['Requirement', question.requirement_id], ['Priority', question.priority], ['Critical', question.critical ? 'Yes' : 'No'], ['Reason', question.reason]]),
      })) },
      { title: 'Human-approved clarification history', empty: 'No approved clarifications recorded.', entries: history.filter(record => record.approved === true).map(record => ({
        title: record.question,
        fields: fields([['Requirement', record.requirement_id], ['Previous requirement', record.previous_requirement], ['Previous status', record.previous_status], ['Approved client answer', record.client_answer]]),
      })) },
      { title: 'Confirmed deliverables', empty: 'No confirmed deliverables.', entries: (result.checklist || []).map(task => ({
        title: task.task, fields: [['Task status', checkedTasks[task.id] ? 'Completed' : 'Pending']],
      })) },
      { title: 'Excluded AI extractions (audit only)', empty: 'No excluded AI extractions.', entries: rejected.map(item => ({
        title: item.candidate_text || item.requirement,
        fields: fields([['Reason excluded', item.reason]]),
      })) },
    ],
  }
}

// Escape Markdown formatting and HTML in untrusted report text.
function markdownLiteral(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\\`*_{}[\]()#+.!|~-]/g, '\\$&')
}

function markdownInline(value) {
  return markdownLiteral(value).replace(/\r\n|\r|\n/g, ' ')
}

function markdownQuote(value) {
  return markdownLiteral(value).split(/\r\n|\r|\n/).map(line => `> ${line}`).join('\n')
}

// Keep the user's edited brief verbatim inside a fence longer than any
// backtick run in the content, preventing accidental Markdown execution.
function markdownVerbatim(value) {
  const text = String(value ?? '')
  const longest = (text.match(/`+/g) || []).reduce((max, run) => Math.max(max, run.length), 0)
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}text\n${text}\n${fence}`
}

function buildMarkdownExport(snapshot) {
  const lines = [
    '# BriefReady — Project report',
    '',
    `## ${markdownInline(snapshot.title)}`,
    '',
    `Prepared by BriefReady · Team TechTitans · Analysis updated: ${markdownInline(snapshot.date)}`,
    '',
    '**Analysis snapshot — human review required.**',
    '',
    `- Analysis mode: ${markdownInline(snapshot.mode)}`,
    ...(snapshot.provider ? [`- Extraction provider: ${markdownInline(snapshot.provider)} (${markdownInline(snapshot.model)})`] : []),
    `- Readiness: ${markdownInline(snapshot.readiness)}`,
    `- Completeness: ${markdownInline(snapshot.completeness)}%`,
    ...snapshot.stats.map(([label, count]) => `- ${label}: ${count}`),
    '',
  ]
  if (snapshot.notice) lines.push('### Analysis notice', '', markdownQuote(snapshot.notice), '')
  lines.push('## Project brief', '', `**${markdownInline(snapshot.briefLabel)}**`, '', markdownVerbatim(snapshot.brief), '', '## Original client request', '', markdownQuote(snapshot.original), '', '## Current verified analysis and outstanding decisions', '', 'The report below reflects the current analysis, not changes typed into the brief editor.', '')
  for (const section of snapshot.sections) {
    lines.push(`### ${section.title}`, '')
    if (!section.entries.length) lines.push(section.empty, '')
    for (const entry of section.entries) {
      lines.push(`#### ${markdownInline(entry.title)}`, '')
      for (const [label, value] of entry.fields) lines.push(`**${label}:**`, markdownQuote(value), '')
    }
  }
  lines.push('---', '', 'Exact evidence matching does not guarantee semantic correctness. Review the report and resolve uncertainty before treating it as a final specification.', '')
  return lines.join('\n')
}

function PrintReport({ snapshot }) {
  return (
    <article className="br-print-report" aria-label="Printable project report">
      <header className="br-print-header">
        <div className="br-print-brand">Brief<span>Ready</span></div>
        <div className="br-print-kicker">REQUIREMENTS INTELLIGENCE / PROJECT REPORT</div>
        <h1>{snapshot.title}</h1>
        <p>Team TechTitans · Analysis updated: {snapshot.date}</p>
      </header>
      <section className="br-print-summary">
        <h2>Analysis snapshot</h2>
        <p><strong>Readiness:</strong> {snapshot.readiness} · <strong>Completeness:</strong> {snapshot.completeness}%</p>
        <p><strong>Analysis mode:</strong> {snapshot.mode}{snapshot.provider && ` · Extraction: ${snapshot.provider} ${snapshot.model}`}</p>
        <div className="br-print-metrics">
          {snapshot.stats.map(([label, value]) => (
            <div key={label}><strong>{value}</strong><span>{label}</span></div>
          ))}
        </div>
        {snapshot.notice && <p className="br-print-notice">{snapshot.notice}</p>}
      </section>
      <section>
        <h2>01 — Project brief</h2>
        <p className="br-print-notice">{snapshot.briefLabel}</p>
        <div className="br-print-text">{snapshot.brief}</div>
      </section>
      <section>
        <h2>02 — Original client request</h2>
        <div className="br-print-text">{snapshot.original}</div>
      </section>
      <section>
        <h2>03 — Current analysis and outstanding decisions</h2>
        <p>The following analysis is independent of changes typed into the brief editor.</p>
        {snapshot.sections.map(section => (
          <div className="br-print-section" key={section.title}>
            <h3>{section.title}</h3>
            {!section.entries.length && <p>{section.empty}</p>}
            {section.entries.map((entry, index) => (
              <div className="br-print-entry" key={index}>
                <h4>{entry.title}</h4>
                {entry.fields.map(([label, value]) => (
                  <p key={label} className="br-print-field"><strong>{label}: </strong>{value}</p>
                ))}
              </div>
            ))}
          </div>
        ))}
      </section>
      <footer className="br-print-footer">BriefReady · Human review required. Exact quotation matching does not guarantee semantic correctness.</footer>
    </article>
  )
}


// =====================================================
// MAIN APPLICATION
// =====================================================

function TeamPopover({ label = 'Team TechTitans', buttonClass = 'br-team-button', showIcon = true }) {
  const id = useId()
  const root = useRef(null)
  const trigger = useRef(null)
  const [position, setPosition] = useState(null)

  useEffect(() => {
    if (!position) return
    function onOutside(event) {
      if (!root.current?.contains(event.target)) setPosition(null)
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setPosition(null)
        trigger.current?.focus()
      }
    }
    function close() { setPosition(null) }
    document.addEventListener('pointerdown', onOutside)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onOutside)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close)
    }
  }, [position])

  function toggle() {
    if (position) { setPosition(null); return }
    const rect = trigger.current?.getBoundingClientRect()
    if (!rect) return
    const width = Math.min(320, window.innerWidth - 24)
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
    const below = window.innerHeight - rect.bottom - 20
    const above = rect.top - 20
    const opensBelow = below >= 310 || below >= above
    setPosition({
      width,
      left,
      maxHeight: Math.max(0, opensBelow ? below : above),
      ...(opensBelow ? { top: rect.bottom + 8 } : { bottom: window.innerHeight - rect.top + 8 }),
    })
  }

  return (
    <div className="br-team-popover-anchor" ref={root}>
      <button type="button" ref={trigger} className={buttonClass}
        aria-expanded={Boolean(position)} aria-controls={id} onClick={toggle}>
        {showIcon && <Icon name="users" size={18} />}
        {label}
        {showIcon && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={position ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} /></svg>}
      </button>
      {position && (
        <section id={id} className="br-team-popover" style={position} aria-label="Team TechTitans members">
          <div className="br-team-popover-heading">
            <div><p className="br-kicker">MEET THE TEAM</p><h2>Team TechTitans</h2></div>
            <button type="button" className="br-team-popover-close" aria-label="Close team information" onClick={() => { setPosition(null); trigger.current?.focus() }}><Icon name="close" size={17} /></button>
          </div>
          <ul className="br-team-popover-list">
            {TEAM_MEMBERS.map(name => (
              <li key={name}>
                <span className="br-member-avatar" aria-hidden="true">{name.split(' ').slice(0, 2).map(part => part[0]).join('')}</span>
                <span>{name}</span>
              </li>
            ))}
          </ul>
          <p className="br-team-popover-footer">TryHackingMe Hackathon 2026</p>
        </section>
      )}
    </div>
  )
}


function App() {

  // Navigation and theme

  const [route, setRoute] = useState(readRoute)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const sidebarDialog = useRef(null)
  const settingsDialog = useRef(null)
  const analysisProgressPanel = useRef(null)

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('briefready-theme') === 'light'
        ? 'light'
        : 'dark'
    } catch {
      return 'dark'
    }
  })


  // Project state

  const [requestText, setRequestText] = useState('')
  const [sampleName, setSampleName] = useState('')
  const [manualMode, setManualMode] = useState(false)

  const [result, setResult] = useState(null)
  const [reportCapturedAt, setReportCapturedAt] = useState('')
  const [loading, setLoading] = useState('')
  const [sessionState, setSessionState] = useState('active')
  const requestInFlight = useRef(false)

  // Notification state

  const [toast, setToast] = useState(null)

  // EvidenceGuard state

  const [filter, setFilter] = useState('All')
  const [selectedId, setSelectedId] = useState(null)

  // ClarifyLoop state

  const [questionId, setQuestionId] = useState('')
  const [answer, setAnswer] = useState('')
  const [approved, setApproved] = useState(false)
  const [suggestions, setSuggestions] = useState(null)
  const [suggestionError, setSuggestionError] = useState('')

  // Project output state

  const [brief, setBrief] = useState('')
  const [briefStale, setBriefStale] = useState(false)
  const [checkedTasks, setCheckedTasks] = useState({})


  // =====================================================
  // EFFECTS
  // =====================================================

  // Browser navigation

  useEffect(() => {
    function handleNavigation() {
      sidebarDialog.current?.close()
      settingsDialog.current?.close()
      setSidebarOpen(false)
      setRoute(readRoute())
    }

    window.addEventListener(
      'hashchange',
      handleNavigation
    )

    return () => {
      window.removeEventListener(
        'hashchange',
        handleNavigation
      )
    }
  }, [])


  // Keep the browser identity consistent, without storing project content.
  useEffect(() => {
    document.title = 'BriefReady — AI Requirement Clarification'
    let icon = document.querySelector('link[rel="icon"]')
    if (!icon) {
      icon = document.createElement('link')
      icon.rel = 'icon'
      document.head.appendChild(icon)
    }
    icon.type = 'image/svg+xml'
    icon.removeAttribute('sizes')
    icon.href = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#6366f1"/><g fill="none" stroke="white" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="m24 10 15 8-15 8-15-8z"/><path d="m9 25 15 8 15-8M9 32l15 8 15-8"/></g></svg>')}`
  }, [])

  // Scroll to the top when changing pages

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])


  // The form button may be below the fold. Keep the real analysis status visible.
  useEffect(() => {
    if (loading === 'Analysing project requirements' || loading === 'Analysis complete') {
      analysisProgressPanel.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [loading])

  // Save the selected theme

  useEffect(() => {
    try {
      localStorage.setItem(
        'briefready-theme',
        theme
      )
    } catch {
      // Theme remains available during this session.
    }
  }, [theme])


  // All project data is intentionally kept in memory only.
  useEffect(() => {
    if (!result && !requestText.trim()) return
    function protectWork(event) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', protectWork)
    return () => window.removeEventListener('beforeunload', protectWork)
  }, [result, requestText])

  // Automatically dismiss notifications

  useEffect(() => {
    if (!toast) return

    const duration =
      toast.type === 'error'
        ? 7000
        : 4000

    const timer = window.setTimeout(() => {
      setToast(null)
    }, duration)

    return () => {
      window.clearTimeout(timer)
    }
  }, [toast])


  // =====================================================
  // DERIVED VALUES
  // =====================================================

  const report = result?.report

  const busy = Boolean(loading)
  const analysisComplete = loading === 'Analysis complete'
  const analysing = loading === 'Analysing project requirements' || analysisComplete
  const sessionBlocked = sessionState !== 'active'
  const sessionIssue = sessionState === 'expired'
    ? 'This analysis session is no longer available. The report below is the last locally received snapshot; export it before starting a new analysis.'
    : sessionState === 'uncertain'
      ? 'A previous update could not be verified. The report below is the last locally received snapshot. Check the server report before making another update.'
      : '' 
  const generatingSuggestions = loading === 'Generating AI suggestions'
  const hasPlaceholder = ANSWER_PLACEHOLDER.test(answer)

  // Prevent dashboard access without a valid analysis.

  const page =
    !result && TABS.some(([id]) => id === route)
      ? 'workspace'
      : route

  const isHome = page === 'home'

  const isDashboard =
    Boolean(result) &&
    TABS.some(([id]) => id === page)

  const selectedRequirement =
    report?.requirements.find(
      (item) => item.id === selectedId
    )

  const selectedQuestion =
    report?.questions.find(
      (question) => question.id === questionId
    )

  // Clarification progress is based on approved answers, not requirement scores.
  const pendingQuestions = report?.questions || []
  const resolvedQuestions = report?.clarification_history.length || 0
  const totalQuestions = pendingQuestions.length + resolvedQuestions
  const clarificationProgress = totalQuestions
    ? Math.round(resolvedQuestions / totalQuestions * 1000) / 10
    : 0
  const criticalQuestions = pendingQuestions.filter(question => question.critical).length

  const filteredRequirements =
    report?.requirements.filter(
      (item) =>
        filter === 'All' ||
        item.status === filter
    ) || []

  const tasks = result?.checklist || []

  const completedTasks = tasks.filter(
    (task) => checkedTasks[task.id]
  ).length

  const taskProgress = tasks.length
    ? Math.round(
        completedTasks /
        tasks.length * 100
      )
    : 0


  // =====================================================
  // APPLICATION FUNCTIONS
  // =====================================================

  function notify(text, type = 'success') {
    setToast({ text, type })
  }


  function navigate(nextPage) {
    // Home, the brand logo and Back to home all use this same guard.
    // Confirm before leaving, rather than after starting a fresh analysis.
    if (nextPage === 'home' && page !== 'home') {
      if (busy || requestInFlight.current) return

      if (result || requestText.trim()) {
        const message = result
          ? 'Return to Home? Your current project analysis, brief, clarification history and checklist will be cleared from this workspace. Export anything you want to keep before leaving.'
          : 'Return to Home? Your current project request will be cleared.'

        if (!window.confirm(message)) return

        resetProjectState()
        setToast(null)
      }
    }

    const dashboardPage = TABS.some(
      ([id]) => id === nextPage
    )

    const target =
      dashboardPage && !result
        ? 'workspace'
        : nextPage

    sidebarDialog.current?.close()
    setSidebarOpen(false)
    window.location.assign(`#${target}`)
    setRoute(target)
  }


  function handleTryExample() {
    if (busy || requestInFlight.current) return
    if (requestText.trim() && requestText !== SAMPLES.Restaurant && !window.confirm(
      'Replace your current request text with the restaurant example? Your existing analysis is kept until you start a new one.'
    )) return
    setSampleName('Restaurant')
    setRequestText(SAMPLES.Restaurant)
    navigate('workspace')
  }

  function toggleTheme() {
    setTheme((previous) =>
      previous === 'dark'
        ? 'light'
        : 'dark'
    )
  }


  function resetSuggestions() {
    setSuggestions(null)
    setSuggestionError('')
  }

  function resetClarification() {
    resetSuggestions()
    setQuestionId('')
    setAnswer('')
    setApproved(false)
  }


  function updateReport(data) {
    const customEdits =
      brief !== result.brief

    setResult(data)
    setReportCapturedAt(new Date().toLocaleString())

    if (customEdits) {
      setBriefStale(true)
    } else {
      setBrief(data.brief)
      setBriefStale(false)
    }

    // Retain completed tasks only when the
    // corresponding deliverable has not changed.

    setCheckedTasks((previous) => {
      const next = {}

      for (const task of data.checklist) {
        const oldTask = result.checklist.find(
          (item) => item.id === task.id
        )

        if (
          oldTask?.task === task.task &&
          previous[task.id]
        ) {
          next[task.id] = true
        }
      }

      return next
    })

    resetClarification()
    setFilter('All')
  }


  // Shared reset: clears the local project without changing theme or route.
  function resetProjectState() {
    setRequestText('')
    setSampleName('')
    setManualMode(false)

    setResult(null)
    setSessionState('active')
    setReportCapturedAt('')

    setFilter('All')
    setSelectedId(null)

    resetClarification()

    setBrief('')
    setBriefStale(false)
    setCheckedTasks({})
  }


  // Clear the entire current project.
  function handleClearProject() {
    if (busy || requestInFlight.current) return

    if (
      (result || requestText.trim()) &&
      !window.confirm(
        'Clear this project? Your current analysis, brief, clarification history and checklist will be removed.'
      )
    ) {
      return
    }

    resetProjectState()
    notify('Project cleared successfully.')
    navigate('workspace')
  }


  // The Workspace breadcrumb starts a fresh workspace only with approval.
  function handleReturnToWorkspace() {
    if (busy || requestInFlight.current) return
    if ((result || requestText.trim()) && !window.confirm(
      'Return to Workspace? Are you sure? Your current analysis, project brief, clarification history and checklist will be cleared. Export anything you want to keep before leaving.'
    )) return
    resetProjectState()
    setToast(null)
    navigate('workspace')
  }


  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text)

      notify('Copied to clipboard.')

    } catch {

      notify(
        'Clipboard unavailable. Select and copy the text manually.',
        'error'
      )
    }
  }


  function downloadText(text, filename, mimeType = 'text/plain;charset=utf-8') {
    const blob = new Blob(
      [text],
      {
        type: mimeType,
      }
    )

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url
    link.download = filename

    document.body.appendChild(link)

    link.click()
    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)

    notify('Download started.')
  }


  // =====================================================
  // ANALYSIS HANDLER
  // =====================================================

  async function handleAnalyse() {
    if (busy || requestInFlight.current) return

    if (requestText.trim().length < 10) {
      notify(
        'Enter at least 10 characters.',
        'error'
      )
      return
    }

    if (
      result &&
      !window.confirm(
        'Start a new analysis? Your current project results will be replaced.'
      )
    ) {
      return
    }

    requestInFlight.current = true
    setLoading('Analysing project requirements')
    setToast(null)

    try {
      const data = await analyseProject(
        requestText,
        manualMode
      )

      setResult(data)
      setSessionState('active')
      setReportCapturedAt(new Date().toLocaleString())

      setBrief(data.brief)
      setBriefStale(false)
      setCheckedTasks({})
      setFilter('All')

      setSelectedId(
        data.report.requirements.find(
          (item) => item.evidence
        )?.id || null
      )

      resetClarification()

      // Only a successful response and prepared report can complete all three steps.
      // Keep controls locked while the completion state is visible.
      setLoading('Analysis complete')
      await new Promise(resolve => window.setTimeout(resolve, 1500))
      notify('Project analysis completed.')

      window.location.assign('#overview')
      setRoute('overview')

    } catch (err) {

      notify(
        err.message || 'Analysis failed.',
        'error'
      )

    } finally {

      requestInFlight.current = false
      setLoading('')
    }
  }


  // =====================================================
  // CLARIFICATION HANDLER
  // =====================================================

  async function handleSuggestions() {
    if (busy || requestInFlight.current || sessionBlocked || !result || result.mode !== 'AI' || !selectedQuestion) return

    requestInFlight.current = true
    setLoading('Generating AI suggestions')
    setToast(null)
    resetSuggestions()

    try {
      const data = await generateSuggestions(
        result.session_id,
        selectedQuestion.id
      )

      if (
        data.question_id !== selectedQuestion.id ||
        !Array.isArray(data.options) ||
        data.options.length < 2 ||
        data.options.length > 3 ||
        !data.options.every(option =>
          ['title', 'description', 'advantage', 'tradeoff', 'suggested_answer']
            .every(field => typeof option[field] === 'string' && option[field].trim()) &&
          option.suggested_answer.length <= 3000
        )
      ) {
        throw new Error('No valid suggestions returned. Please enter your answer manually.')
      }

      setSuggestions(data)
    } catch (err) {
      if (err.code === 'SESSION_UNAVAILABLE') setSessionState('expired')
      setSuggestionError(
        err.message || 'AI suggestions are unavailable. You can still enter your answer manually.'
      )
    } finally {
      requestInFlight.current = false
      setLoading('')
    }
  }

  function handleUseSuggestion(option) {
    if (busy || suggestions?.question_id !== questionId) return
    setAnswer(option.suggested_answer)
    setApproved(false)
  }

  async function handleClarification(advance = false) {
    if (
      busy || requestInFlight.current || sessionBlocked ||
      !result ||
      !selectedQuestion ||
      !answer.trim() ||
      hasPlaceholder ||
      !approved
    ) {
      return
    }

    requestInFlight.current = true
    setLoading('Updating project requirements')
    setToast(null)

    try {
      const data = await clarifyProject(
        result.session_id,
        questionId,
        answer
      )

      // Only advance after a successful server update. Use the new question
      // list, not the stale report; the next draft remains empty/unapproved.
      const oldIndex = pendingQuestions.findIndex(q => q.id === questionId)
      const remaining = data.report.questions
      const following = pendingQuestions.slice(oldIndex + 1)
        .map(q => remaining.find(current => current.id === q.id))
        .find(Boolean)
      const next = advance ? (following || remaining[0]) : null

      updateReport(data)
      if (next) {
        setQuestionId(next.id)
        setSelectedId(next.requirement_id)
      }

      notify(next
        ? 'Clarification approved. Next question selected.'
        : 'Clarification approved and report updated.')

    } catch (err) {

      recordWriteFailure(err)
      notify(
        err.message || 'Clarification failed.',
        'error'
      )

    } finally {

      requestInFlight.current = false
      setLoading('')
    }
  }


  // =====================================================
  // MANUAL EVIDENCE HANDLER
  // =====================================================

  async function handleManualEvidence(payload) {
    if (!result || busy || requestInFlight.current || sessionBlocked) return false

    requestInFlight.current = true
    setLoading('Verifying selected evidence')
    setToast(null)

    try {
      const data = await addManualEvidence(
        result.session_id,
        payload
      )

      updateReport(data)
      setSelectedId(null)

      notify(
        'Manual evidence reviewed successfully.'
      )

      return true

    } catch (err) {

      recordWriteFailure(err)
      notify(
        err.message || 'Could not add evidence.',
        'error'
      )

      return false

    } finally {

      requestInFlight.current = false
      setLoading('')
    }
  }


  function recordWriteFailure(error) {
    if (error.code === 'SESSION_UNAVAILABLE') setSessionState('expired')
    else if (isUncertainWrite(error)) setSessionState('uncertain')
  }

  async function handleCheckSession() {
    if (!result || busy || requestInFlight.current || sessionState === 'expired') return
    requestInFlight.current = true
    setLoading('Checking server report')
    try {
      const data = await getSession(result.session_id)
      if (JSON.stringify(data.report) !== JSON.stringify(result.report)) {
        const preserveDraft = data.report.questions.some(q => q.id === questionId)
        updateReport(data)
        if (preserveDraft) {
          setQuestionId(questionId)
          setAnswer(answer)
        }
        notify('Server report recovered. Review the updated questions and approve any remaining answers again.')
      } else {
        setResult(data)
        setReportCapturedAt(new Date().toLocaleString())
        setApproved(false)
        notify('Server report checked. Review before retrying any update.')
      }
      setSessionState('active')
    } catch (err) {
      if (err.code === 'SESSION_UNAVAILABLE') setSessionState('expired')
      notify(err.message || 'Unable to check the session.', 'error')
    } finally {
      requestInFlight.current = false
      setLoading('')
    }
  }

  function selectQuestion(question) {
    if (busy) return

    if (question.id === questionId) {
      if (page !== 'clarify') navigate('clarify')
      return
    }

    if (answer.trim() && !window.confirm(
      'Switch questions? Your unapproved draft answer will be discarded.'
    )) return

    resetSuggestions()
    setQuestionId(question.id)
    setSelectedId(question.requirement_id)
    setAnswer('')
    setApproved(false)

    if (page !== 'clarify') navigate('clarify')
  }


  function checklistText() {
    return tasks.map(
      (task) =>
        `[${checkedTasks[task.id] ? 'x' : ' '}] ${task.task}`
    ).join('\n')
  }


  // =====================================================
  // WEBSITE INTERFACE
  // =====================================================

  return (

    <div
      className={`br-app ${isHome ? 'br-home' : ''} ${isDashboard ? 'br-dashboard-active' : ''}`}
      data-theme={theme}
    >


      {/* =========================================
          GLOBAL HEADER
      ========================================= */}

      <header className="br-header">

        <div className="br-header-inner">

          <div className="br-header-brand-group">
            {isDashboard && (
              <button
                  type="button"
                  className="br-menu-trigger"
                  aria-label="Open workspace menu"
                  title="Open workspace menu"
                  aria-haspopup="dialog"
                  aria-expanded={sidebarOpen}
                  aria-controls="br-workspace-menu"
                  disabled={busy}
                  onClick={() => {
                    const dialog = sidebarDialog.current
                    if (dialog && !dialog.open) {
                      dialog.showModal()
                      setSidebarOpen(true)
                    }
                  }}
                >
                  <Icon name="menu" size={20} />
                </button>
            )}
          <button
            className="br-brand"
            onClick={() => navigate('home')}
            disabled={busy}
            aria-label="BriefReady homepage"
          >

            <span className="br-logo">
              <Icon name="layers" size={24} />
            </span>

            <strong>
              Brief<span>Ready</span>
            </strong>

          </button>


          </div>

          <div className="br-header-actions">

            {/* Theme toggle */}

            <button
              className="br-theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${
                theme === 'dark'
                  ? 'light'
                  : 'dark'
              } mode`}
              title={`Switch to ${
                theme === 'dark'
                  ? 'light'
                  : 'dark'
              } mode`}
            >

              <Icon
                name={theme === 'dark' ? 'sun' : 'moon'}
                size={19}
              />

            </button>


            <button
              type="button"
              className="br-theme-toggle br-global-settings-button"
              aria-label="Settings"
              title="Settings"
              disabled={busy}
              aria-haspopup={isDashboard ? undefined : 'dialog'}
              onClick={() => {
                if (isDashboard) navigate('settings')
                else if (!settingsDialog.current?.open) settingsDialog.current?.showModal()
              }}
            >
              <Icon name="settings" size={19} />
            </button>

            <TeamPopover key={page} />

          </div>

        </div>

      </header>

      {/* General settings are available even before an analysis exists. */}
      <dialog ref={settingsDialog} className="br-team-dialog br-global-settings-dialog" aria-labelledby="br-global-settings-title"
        onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close() } }}>
        <div className="br-dialog-heading">
          <div><p className="br-kicker">PREFERENCES</p><h2 id="br-global-settings-title">Settings</h2></div>
          <button type="button" className="br-dialog-close" aria-label="Close settings" onClick={() => settingsDialog.current?.close()}><Icon name="close" size={19} /></button>
        </div>
        <div className="br-settings-row">
          <div><h3>Appearance</h3><p className="br-muted">Your theme preference is saved in this browser.</p></div>
          <div className="br-settings-theme" role="group" aria-label="Colour theme">
            {['light', 'dark'].map(value => <button type="button" key={value} className={theme === value ? BUTTON : SECONDARY} aria-pressed={theme === value} onClick={() => setTheme(value)}><Icon name={value === 'light' ? 'sun' : 'moon'} size={17} />{value === 'light' ? 'Light' : 'Dark'}</button>)}
          </div>
        </div>
        <div className="br-settings-row">
          <div><h3>Next analysis mode</h3><p className="br-muted">Choose how the next project request will be analysed.</p></div>
          <div className="br-settings-theme" role="group" aria-label="Next analysis mode">
            <button type="button" className={!manualMode ? BUTTON : SECONDARY} aria-pressed={!manualMode} disabled={busy} onClick={() => setManualMode(false)}>AI-assisted</button>
            <button type="button" className={manualMode ? BUTTON : SECONDARY} aria-pressed={manualMode} disabled={busy} onClick={() => setManualMode(true)}>Rule-only</button>
          </div>
        </div>
        {result && <div className="br-settings-row">
          <div><h3>Project settings</h3><p className="br-muted">Manage the current session, exports and project data.</p></div>
          <button type="button" className={SECONDARY} disabled={busy} onClick={() => { settingsDialog.current?.close(); navigate('settings') }}>Open project settings <Icon name="arrow" size={16} /></button>
        </div>}
        <div className="br-settings-row"><div><h3>Help &amp; privacy</h3><p className="br-muted">Enter a request, inspect the evidence, clarify decisions and export your reviewed brief. AI mode sends relevant text to external providers; do not enter confidential information. Project data is temporary.</p></div></div>
        <div className="br-settings-row"><div><h3>About BriefReady</h3><p className="br-muted">Built by Team TechTitans for TryHackingMe Hackathon 2026.</p></div></div>
      </dialog>

      {/* =========================================
          AUTO-DISMISSING NOTIFICATIONS
      ========================================= */}

      {toast && (

        <div className="br-toast-area">

          <div
            className={`br-toast ${
              toast.type === 'error'
                ? 'br-toast-error'
                : ''
            }`}
            role={
              toast.type === 'error'
                ? 'alert'
                : 'status'
            }
          >

            <Icon
              name={
                toast.type === 'error'
                  ? 'alert'
                  : 'check'
              }
              size={19}
            />

            <span>{toast.text}</span>

            <button
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
            >
              <Icon name="close" size={17} />
            </button>

          </div>

        </div>

      )}


      {/* =========================================
          PAGE 1 — FULL-SCREEN HOMEPAGE
      ========================================= */}

      {isHome && (

        <main className="br-landing">
          <section className="br-hero" aria-labelledby="br-home-title">
            <div className="br-hero-content">
              <p className="br-eyebrow"><Icon name="sparkles" size={15} /> AI-POWERED REQUIREMENTS INTELLIGENCE</p>
              <h1 id="br-home-title">Great projects begin<br /><span>with clarity.</span></h1>
              <p className="br-hero-description">
                Transform vague client requests into evidence-linked, human-reviewed
                project specifications. Know what to build before you start building.
              </p>
              <div className="br-hero-actions">
                <button className="br-hero-button" disabled={busy} onClick={() => navigate('workspace')}>
                  Start analysing <Icon name="arrow" />
                </button>
                <button type="button" className="br-home-secondary" disabled={busy} onClick={handleTryExample}>
                  Try an example <Icon name="arrow" size={17} />
                </button>
              </div>
              <div className="br-home-note br-home-trust">
                <span><Icon name="check" size={16} /> No account required</span>
                <span><Icon name="shield" size={16} /> Evidence-linked analysis</span>
                <span><Icon name="users" size={16} /> Human approval</span>
              </div>
            </div>
          </section>

          <section className="br-home-showcase" aria-labelledby="br-showcase-title">
            <div className="br-demo">
              <div className="br-demo-header">
                <div className="br-window-dots"><i /><i /><i /></div>
                <span id="br-showcase-title">BriefReady workspace</span>
                <span className="br-demo-example-label">Illustrative example</span>
              </div>
              <div className="br-demo-body br-demo-split">
                <div className="br-demo-input">
                  <p className="br-demo-label">01 / CLIENT REQUEST</p>
                  <div className="br-demo-source">
                    Build a modern restaurant website. Customers should be able to view the menu and book tables.
                  </div>
                  <p className="br-demo-hint">A short request can contain both clear requirements and unresolved decisions.</p>
                  <div className="br-demo-insight"><Icon name="radar" size={20} /><span>Budget and acceptance criteria still need discussion.</span></div>
                </div>
                <div className="br-demo-output">
                  <p className="br-demo-label">02 / REQUIREMENT REVIEW</p>
                  {[
                    ['Restaurant website', 'Confirmed'],
                    ['Menu viewing', 'Confirmed'],
                    ['Table booking', 'Confirmed'],
                    ['Modern design', 'Unclear'],
                    ['Project budget', 'Missing'],
                  ].map(([name, status]) => (
                    <div className="br-demo-row" key={name}><span>{name}</span><Badge status={status} /></div>
                  ))}
                </div>
              </div>
              <div className="br-demo-footer"><Icon name="shield" size={18} /> Illustrative result · Evidence-backed review · Human review required</div>
            </div>
          </section>

          <section className="br-home-section" aria-labelledby="br-home-features-title">
            <div className="br-home-section-heading">
              <p className="br-home-section-kicker">THREE CORE MODULES</p>
              <h2 id="br-home-features-title">Clarity at every step.</h2>
              <p>Understand the request, discover gaps and resolve uncertainty before development begins.</p>
            </div>
            <div className="br-home-features">
              {FEATURES.map((feature) => (
                <article key={feature.name}>
                  <div className="br-feature-icon"><Icon name={feature.icon} size={27} /></div>
                  <div>
                    <h3>{feature.name}</h3>
                    <p className="br-feature-title">{feature.title}</p>
                    <p>{feature.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="br-home-section br-home-workflow" aria-labelledby="br-home-workflow-title">
            <div className="br-home-section-heading">
              <p className="br-home-section-kicker">HOW IT WORKS</p>
              <h2 id="br-home-workflow-title">From request to reviewed brief.</h2>
              <p>Four simple steps, with human decisions at the centre.</p>
            </div>
            <ol className="br-home-steps">
              {[
                ['document', 'Describe your project', 'Paste a client request or start with an example.'],
                ['shield', 'Understand and verify', 'Extract requirements and inspect supporting quotations.'],
                ['message', 'Clarify the gaps', 'Review questions and approve actual client answers.'],
                ['checklist', 'Export your brief', 'Download the reviewed brief and deliverables.'],
              ].map(([icon, title, description], index) => (
                <li key={title}>
                  <div className="br-home-step-top"><Icon name={icon} size={24} /><span>0{index + 1}</span></div>
                  <h3>{title}</h3><p>{description}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="br-home-cta" aria-labelledby="br-home-cta-title">
            <div><p className="br-home-section-kicker">READY TO GET STARTED?</p><h2 id="br-home-cta-title">Build with a clearer brief.</h2><p>Start with a client request. No sign-in needed.</p></div>
            <button className="br-hero-button" disabled={busy} onClick={() => navigate('workspace')}>Start analysing <Icon name="arrow" /></button>
          </section>
        </main>

      )}


      {/* =========================================
          PAGE 2 — ANALYSIS WORKSPACE
      ========================================= */}

      {page === 'workspace' && (

        <main className="br-workspace">

          <button
            className="br-back"
            disabled={busy}
            onClick={() => navigate('home')}
          >

            <Icon name="back" size={16} />

            Back to home

          </button>


          <div className="br-workspace-heading">

            <p className="br-kicker">
              PROJECT WORKSPACE
            </p>

            <h1>What are we building?</h1>

            <p>
              Paste your client's project request.
              BriefReady will help you clarify the details.
            </p>

          </div>


          {analysing && (
            <section ref={analysisProgressPanel} className={`${PANEL} br-analysis-progress${analysisComplete ? ' br-analysis-complete' : ''}`} role="status" aria-live="polite" aria-atomic="true">
              <div className="br-analysis-progress-icon">{analysisComplete ? <Icon name="check" size={25} /> : <Spinner />}</div>
              <div>
                <h2>{analysisComplete ? 'Analysis complete' : manualMode ? 'Reviewing your request' : 'Analysing your project'}</h2>
                <p className="br-muted">{analysisComplete ? (result?.mode === 'Manual' ? 'Rule-only report ready. Human review is required.' : 'Your analysis report is ready for human review.') : manualMode ? 'Running rule-based analysis.' : 'Waiting for AI extraction and requirement checks. Provider response times may vary.'}</p>
                <div className="br-analysis-stage"><Icon name="check" size={17} /> Request submitted from this browser</div>
                <div className="br-analysis-stage">{analysisComplete ? <><Icon name="check" size={17} /> Analysis report received</> : <><Spinner /> Waiting for the server response</>}</div>
                <div className={`br-analysis-stage${analysisComplete ? '' : ' br-stage-pending'}`}>{analysisComplete ? <><Icon name="check" size={17} /> Dashboard ready — opening now</> : <><span className="br-stage-dot" /> Dashboard opens after a successful response</>}</div>
              </div>
            </section>
          )}

          <section className={PANEL} aria-busy={analysing}>

            <Heading title="Client project request">

              <select
                className="br-select"
                aria-label="Load example"
                disabled={busy}
                value={sampleName}
                onChange={(event) => {
                  const name = event.target.value

                  setSampleName(name)

                  if (SAMPLES[name]) {
                    setRequestText(SAMPLES[name])
                  }
                }}
              >

                <option value="">
                  Load example
                </option>

                {Object.keys(SAMPLES).map((name) => (

                  <option key={name} value={name}>
                    {name}
                  </option>

                ))}

              </select>

            </Heading>


            <label
              className="sr-only"
              htmlFor="request"
            >
              Client project request
            </label>


            <textarea
              id="request"
              className={`${INPUT} br-request`}
              value={requestText}
              maxLength={10000}
              disabled={busy}
              placeholder="Describe your project, paste a client email or enter an informal requirement..."
              onChange={(event) => {

                setRequestText(event.target.value)
                setSampleName('')

              }}
            />


            <div className="br-input-meta">

              <span>

                <Icon name="lock" size={14} />

                Use non-confidential data only

              </span>

              <span>
                {requestText.length.toLocaleString()}/10,000
              </span>

            </div>


            {/* Analysis mode selection */}

            <div className="br-mode-grid">

              <button
                type="button"
                disabled={busy}
                aria-pressed={!manualMode}
                className={`br-mode ${
                  !manualMode ? 'selected' : ''
                }`}
                onClick={() => setManualMode(false)}
              >

                <strong>
                  AI-assisted analysis
                </strong>

                <span>
                  Extract requirements using Groq or Gemini.
                </span>

              </button>


              <button
                type="button"
                disabled={busy}
                aria-pressed={manualMode}
                className={`br-mode ${
                  manualMode ? 'selected' : ''
                }`}
                onClick={() => setManualMode(true)}
              >

                <strong>
                  Rule-only analysis
                </strong>

                <span>
                  Manual review without external AI calls.
                </span>

              </button>

            </div>


            <div className="br-form-actions">

              {/* Clears the complete project */}

              <button
                className={SECONDARY}
                disabled={
                  busy ||
                  (!requestText && !result)
                }
                onClick={handleClearProject}
              >
                Clear project
              </button>


              {/* Start a new analysis */}

              <button
                className={BUTTON}
                disabled={
                  busy ||
                  requestText.trim().length < 10
                }
                onClick={handleAnalyse}
              >

                {busy && <Spinner />}

                {busy
                  ? 'Processing...'
                  : 'Analyse requirements'}

                {!busy && (
                  <Icon name="arrow" size={17} />
                )}

              </button>

            </div>

          </section>


          <p className="br-privacy-note">

            AI mode may send your request to both external
            providers if the primary provider fails.
            Do not enter confidential or personal information.

          </p>

        </main>

      )}


      {/* =========================================
          PROCESSING NOTIFICATION
      ========================================= */}

      {busy && !(page === 'workspace' && analysing) && (

        <div
          className="br-processing"
          role="status"
        >

          <Spinner />

          <div>

            <strong>{loading}</strong>

            <p>Preparing your updated results...</p>

          </div>

        </div>

      )}


      {/* =========================================
          PAGE 3 — RESULTS DASHBOARD
      ========================================= */}

      {isDashboard && (

        <main className="br-dashboard br-dashboard-layout">
          <dialog
            id="br-workspace-menu"
            ref={sidebarDialog}
            className="br-sidebar br-sidebar-drawer"
            aria-labelledby="br-workspace-menu-title"
            onClose={() => setSidebarOpen(false)}
            onClick={(event) => {
              if (event.target !== event.currentTarget) return
              const bounds = event.currentTarget.getBoundingClientRect()
              if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
                event.currentTarget.close()
              }
            }}
          >
            <div className="br-drawer-heading">
              <div>
                <p className="br-kicker">BRIEFREADY</p>
                <h2 id="br-workspace-menu-title">Workspace</h2>
              </div>
              <button type="button" className="br-menu-trigger" aria-label="Close workspace menu" onClick={() => sidebarDialog.current?.close()}>
                <Icon name="close" size={20} />
              </button>
            </div>
            <nav className="br-sidebar-nav" aria-label="Dashboard navigation">
              {TABS.map(([id, label]) => (
                <button type="button" key={id} className={`br-sidebar-link ${page === id ? 'active' : ''} ${id === 'settings' ? 'br-sidebar-settings' : ''}`} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
                  <Icon name={NAV_ICONS[id]} size={19} />
                  <span>{label}</span>
                  {id === 'clarify' && report.questions.length > 0 && <span className="br-tab-count">{report.questions.length}</span>}
                </button>
              ))}
              <div className="br-sidebar-caption"><Icon name="lock" size={15} /><span>Temporary project session</span></div>
            </nav>
          </dialog>
          <div className="br-dashboard-content">


          {/* Dashboard header */}

          <div className="br-dashboard-heading">

            <div>

              <div className="br-dashboard-menu-row">
                <p className="br-kicker">PROJECT DASHBOARD</p>
              </div>

              <nav className="br-breadcrumb" aria-label="Current workspace location">
                <button type="button" disabled={busy} onClick={handleReturnToWorkspace}>Workspace</button>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{TABS.find(([id]) => id === page)?.[1] || 'Overview'}</span>
              </nav>
              <h1>{result.project_name}</h1>


              <div className="br-provider">

                <span
                  className={
                    result.mode === 'AI'
                      ? 'br-dot green'
                      : 'br-dot amber'
                  }
                />

                {result.mode === 'AI'
                  ? `AI-assisted${
                      result.provider
                        ? ` · ${result.provider}`
                        : ''
                    }`
                  : 'Manual / rule-only analysis'}

                {result.model && (

                  <span>
                    {' · '}{result.model}
                  </span>

                )}

              </div>

            </div>


            <div className="br-actions">
              <button className={SECONDARY} disabled={busy || sessionState === 'expired'} onClick={handleCheckSession}>Check session</button>
            <button
              className={SECONDARY}
              disabled={busy}
              onClick={handleClearProject}
            >

              New analysis

              <Icon name="arrow" size={16} />

            </button>
            </div>

          </div>


          {sessionIssue && (
            <section className="br-warning br-session-banner" role="alert">
              <strong>{sessionState === 'expired' ? 'Session unavailable' : 'Report update needs verification'}</strong>
              <p>{sessionIssue}</p>
              <div className="br-actions">
                <button className={SECONDARY} onClick={() => navigate('brief')}>Review and export report</button>
                {sessionState === 'uncertain' && <button className={BUTTON} disabled={busy} onClick={handleCheckSession}>Check server report</button>}
                {sessionState === 'expired' && <button className={BUTTON} disabled={busy} onClick={() => {
                  setRequestText(result.original_text)
                  setSampleName('')
                  navigate('workspace')
                }}>Start new analysis from request</button>}
              </div>
            </section>
          )}

          {result.notice && (

            <div className="br-warning">
              {result.notice}
            </div>

          )}


          {/* =========================================
              TAB 1 — OVERVIEW
          ========================================= */}

          {page === 'overview' && (

            <div className="br-page">


              <div className="br-metrics">

                <Metric
                  label="Confirmed"
                  value={report.confirmed_count}
                  color="green"
                />

                <Metric
                  label="Unclear"
                  value={report.unclear_count}
                  color="amber"
                />

                <Metric
                  label="Missing"
                  value={report.missing_count}
                  color="red"
                />

                <Metric
                  label="Completeness"
                  value={`${report.completeness_score}%`}
                  color="indigo"
                />

              </div>


              <ReadinessDashboard report={report} originalText={result.original_text} sessionBlocked={sessionBlocked} busy={busy} onNavigate={navigate} onQuestion={selectQuestion} />

              {/* Module shortcuts */}

              <div className="br-module-grid">

                {FEATURES.map((feature, index) => (

                  <button
                    key={feature.name}
                    className="br-module-card"
                    onClick={() =>
                      navigate(
                        ['evidence', 'scope', 'clarify'][index]
                      )
                    }
                  >

                    <Icon
                      name={feature.icon}
                      size={25}
                    />

                    <h3>{feature.name}</h3>

                    <p>{feature.description}</p>

                    <span>

                      Open module

                      <Icon name="arrow" size={16} />

                    </span>

                  </button>

                ))}

              </div>

            </div>

          )}


          {/* =========================================
              TAB 2 — EVIDENCEGUARD
          ========================================= */}

          {page === 'evidence' && (

            <div className="br-page">


              {/* Original client request */}

              <section className={PANEL}>

                <Heading
                  title="Original client request"
                  description="Select a requirement below to inspect its supporting quotation."
                />

                <div className="br-source">

                  <HighlightedText
                    text={result.original_text}
                    requirement={selectedRequirement}
                  />

                </div>


                {selectedRequirement && (

                  <div className="br-inspection">

                    <div className="br-between">

                      <strong>Selected evidence</strong>

                      <Badge
                        status={selectedRequirement.status}
                      />

                    </div>


                    <p className="mt-3 break-words">

                      {selectedRequirement.evidence ||
                        'No supporting evidence found.'}

                    </p>


                    <p className="br-muted mt-2">

                      {selectedRequirement.evidence_source === 'client_answer'
                        ? 'Source: Human-approved client clarification'
                        : selectedRequirement.evidence
                          ? 'Source: Original request'
                          : 'Source: No original evidence'}

                    </p>


                    <p className="br-muted mt-2">
                      {selectedRequirement.reason}
                    </p>

                    {selectedRequirement.context_quote && (
                      <div className="br-context-note">
                        <strong>Relevant original context — not confirmed evidence</strong>
                        <p>{selectedRequirement.context_quote}</p>
                      </div>
                    )}

                  </div>

                )}

              </section>


              {/* Requirements table */}

              <section className={PANEL}>

                <Heading
                  title="Extracted requirements"
                  description="Review and filter individual requirements."
                />


                <div className="br-filters">

                  {[
                    'All',
                    'Confirmed',
                    'Unclear',
                    'Missing',
                  ].map((status) => (

                    <button
                      key={status}
                      aria-pressed={filter === status}
                      className={
                        filter === status
                          ? 'active'
                          : ''
                      }
                      onClick={() => setFilter(status)}
                    >
                      {status}
                    </button>

                  ))}

                </div>


                <div className="br-table-wrap">

                  <table className="br-table">

                    <thead>

                      <tr>
                        <th scope="col">Requirement</th>
                        <th scope="col">Category</th>
                        <th scope="col">Status</th>
                      </tr>

                    </thead>


                    <tbody>

                      {filteredRequirements.map((item) => (

                        <tr
                          key={item.id}
                          className={
                            selectedId === item.id
                              ? 'selected'
                              : ''
                          }
                        >

                          <td>

                            <button
                              className="br-evidence-link"
                              aria-pressed={
                                selectedId === item.id
                              }
                              onClick={() =>
                                setSelectedId(item.id)
                              }
                            >
                              {item.requirement}
                            </button>

                          </td>


                          <td className="capitalize">
                            {item.category}
                          </td>


                          <td>

                            <Badge status={item.status} />

                          </td>

                        </tr>

                      ))}


                      {!filteredRequirements.length && (

                        <tr>

                          <td colSpan={3}>
                            No requirements in this category.
                          </td>

                        </tr>

                      )}

                    </tbody>

                  </table>

                </div>


                <p className="br-muted mt-4">

                  Showing {filteredRequirements.length}
                  {' '}of{' '}
                  {report.requirements.length}
                  {' '}requirements

                </p>

              </section>


              {Boolean(report.rejected_suggestions?.length) && (
                <section className={PANEL}>
                  <details className="br-rejected-audit">
                    <summary>
                      Unsupported AI extractions ({report.rejected_suggestions.length})
                    </summary>
                    <p className="br-muted mt-2">
                      Excluded from requirements, clarification questions and completeness.
                      These AI candidates are not client-approved scope.
                    </p>
                    {report.rejected_suggestions.map(item => (
                      <div className="br-context-note" key={item.id}>
                        <strong>{item.candidate_text || 'Unsupported extraction'}</strong>
                        <p className="br-muted">{item.reason}</p>
                      </div>
                    ))}
                  </details>
                </section>
              )}

              {/* Manual evidence selection */}

              {result.mode === 'Manual' &&
                report.clarification_history.length === 0 && (

                  <ManualEvidence
                    key={result.session_id}
                    originalText={result.original_text}
                    loading={busy || sessionBlocked}
                    onSubmit={handleManualEvidence}
                  />

                )}


              {result.mode === 'Manual' &&
                report.clarification_history.length > 0 && (

                  <p className="br-muted">

                    Manual evidence selection is closed
                    after client clarification begins.

                  </p>

                )}

            </div>

          )}


          {/* =========================================
              TAB 3 — SCOPERADAR
          ========================================= */}

          {page === 'scope' && (

            <div className="br-page">


              <section className={PANEL}>

                <Heading title="Requirement completeness">

                  <strong className="br-score">
                    {report.completeness_score}%
                  </strong>

                </Heading>


                <div
                  className="br-progress"
                  role="progressbar"
                  aria-label="Requirement completeness"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={report.completeness_score}
                >

                  <div
                    style={{
                      width: `${report.completeness_score}%`,
                    }}
                  />

                </div>


                <p className="mt-4 font-semibold">
                  {report.readiness_status}
                </p>


                <p className="br-muted mt-2">

                  Confirmed items divided by total tracked items.
                  This is not a prediction of project success.

                </p>

              </section>


              {/* Critical blockers */}

              <section className={PANEL}>

                <Heading title="Critical blockers" />


                {report.critical_blockers.length ? (

                  <ul className="br-blockers">

                    {report.critical_blockers.map(
                      (item, index) => (

                        <li key={index}>
                          {item}
                        </li>

                      )
                    )}

                  </ul>

                ) : (

                  <p className="br-muted">
                    No critical blockers detected by the current rules.
                  </p>

                )}

              </section>


              {/* Client questions */}

              <section className={PANEL}>

                <Heading
                  title="Client questions"
                  description={`${report.questions.length} unresolved questions`}
                >

                  <button
                    className={SECONDARY}
                    disabled={!report.questions.length}
                    onClick={() =>
                      copyText(result.questions_text)
                    }
                  >

                    <Icon name="copy" size={16} />

                    Copy questions

                  </button>

                </Heading>


                <div className="br-list">

                  {report.questions.map((question, index) => (

                    <article
                      className="br-question"
                      key={question.id}
                    >

                      <span className="br-question-number">

                        {String(index + 1).padStart(2, '0')}

                      </span>


                      <div className="min-w-0 flex-1">

                        <span
                          className={`br-status ${
                            PRIORITY[question.priority] ||
                            'status-neutral'
                          }`}
                        >

                          {question.priority} priority

                        </span>


                        <h3>{question.question}</h3>

                        <p className="br-muted">
                          {question.reason}
                        </p>

                      </div>


                      <button
                        className={SECONDARY}
                        disabled={busy}
                        onClick={() =>
                          selectQuestion(question)
                        }
                      >

                        Answer

                        <Icon name="arrow" size={16} />

                      </button>

                    </article>

                  ))}


                  {!report.questions.length && (

                    <p className="br-muted">
                      No unresolved questions remain.
                    </p>

                  )}

                </div>

              </section>

            </div>

          )}


          {/* =========================================
              TAB 4 — CLARIFYLOOP
          ========================================= */}

          {page === 'clarify' && (

            <div className="br-page">

              <OriginalRequestPreview text={result.original_text} />


              <section className={PANEL} aria-label="Clarification progress">
                <Heading
                  title="Clarification progress"
                  description="Track human-approved decisions independently of project completeness."
                />
                <div className="br-clarify-metrics" aria-live="polite">
                  <Metric label="Total questions" value={totalQuestions} color="indigo" />
                  <Metric label="Resolved" value={resolvedQuestions} color="green" />
                  <Metric label="Remaining" value={pendingQuestions.length} color="amber" />
                </div>
                <div className="br-between br-clarify-progress-label">
                  <span>Questions resolved</span>
                  <strong>{totalQuestions ? `${clarificationProgress}%` : 'Not applicable'}</strong>
                </div>
                {totalQuestions > 0 && (
                  <div
                    className="br-progress green br-clarify-progress"
                    role="progressbar"
                    aria-label="Clarification progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={clarificationProgress}
                  >
                    <div style={{ width: `${clarificationProgress}%` }} />
                  </div>
                )}
                <p className="br-muted mt-3">
                  {pendingQuestions.length
                    ? `${criticalQuestions} critical question${criticalQuestions === 1 ? '' : 's'} remaining. Approve an actual client answer to resolve each question.`
                    : totalQuestions
                      ? 'All current clarification questions are resolved. Review the final brief before proceeding.'
                      : 'No clarification questions were identified in this report. Review the requirements and brief before proceeding.'}
                </p>
              </section>

              {pendingQuestions.length > 0 ? (
                <div className="br-clarify-workspace">
                  <section className={PANEL} aria-label="Pending questions">
                    <Heading title="Pending questions" description="Choose a question to review and answer." />
                    <div className="br-clarify-queue">
                      {pendingQuestions.map((question, index) => (
                        <button
                          type="button"
                          key={question.id}
                          className={`br-clarify-card ${questionId === question.id ? 'selected' : ''}`}
                          aria-pressed={questionId === question.id}
                          disabled={busy}
                          onClick={() => selectQuestion(question)}
                        >
                          <span className="br-clarify-card-meta">
                            <span className="br-muted">{String(index + 1).padStart(2, '0')}</span>
                            <span className={`br-status ${PRIORITY[question.priority] || 'status-neutral'}`}>
                              {question.priority} priority
                            </span>
                            {question.critical && <span className="br-status status-missing">Critical</span>}
                          </span>
                          <span className="br-clarify-question-text">{question.question}</span>
                          {questionId === question.id && <span className="br-clarify-active"><Icon name="check" size={15} /> Selected</span>}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className={PANEL} aria-label="Answer workspace">
                    <Heading title="Resolve a requirement" description="Update the brief using actual client answers." />
                    {!selectedQuestion ? (
                      <div className="br-clarify-empty">
                        <Icon name="message" size={30} />
                        <h3>Choose a pending question</h3>
                        <p className="br-muted">Select a question to see its context, explore optional AI suggestions and approve a client answer.</p>
                        <button type="button" className={BUTTON} disabled={busy || sessionBlocked} onClick={() => selectQuestion(deriveReadiness(report, result.original_text).nextQuestion || pendingQuestions[0])}>Start with a question <Icon name="arrow" size={16} /></button>
                      </div>
                    ) : (
                      <>
                        <div className="br-selected-question br-clarify-selected">
                          <div className="br-question-nav">
                            <p className="br-kicker">PENDING QUESTION {pendingQuestions.findIndex(q => q.id === questionId) + 1} OF {pendingQuestions.length}</p>
                            <div className="br-actions">
                              <button type="button" className={SECONDARY} disabled={busy || pendingQuestions.findIndex(q => q.id === questionId) <= 0} onClick={() => selectQuestion(pendingQuestions[pendingQuestions.findIndex(q => q.id === questionId) - 1])} title="Previous pending question"><Icon name="back" size={16} /> Previous</button>
                              <button type="button" className={SECONDARY} disabled={busy || pendingQuestions.findIndex(q => q.id === questionId) >= pendingQuestions.length - 1} onClick={() => selectQuestion(pendingQuestions[pendingQuestions.findIndex(q => q.id === questionId) + 1])} title="Next pending question without approving this one">Next <Icon name="arrow" size={16} /></button>
                            </div>
                          </div>
                          <h3>{selectedQuestion.question}</h3>
                        </div>

                        <section className="br-assist" aria-label="AI decision assistance">
                          <div className="br-between">
                            <div>
                              <p className="br-kicker">DECISION ASSISTANCE</p>
                              <h3>Explore possible answers</h3>
                            </div>
                            <span className={`br-status ${PRIORITY[selectedQuestion.priority] || 'status-neutral'}`}>
                              {selectedQuestion.priority} priority
                            </span>
                          </div>
                          <p className="br-muted">{selectedQuestion.reason}</p>

                          {result.mode === 'AI' ? (
                            <>
                              <div className="br-assist-actions">
                                <button
                                  type="button"
                                  className={SECONDARY}
                                  disabled={busy || sessionBlocked || Boolean(suggestions)}
                                  onClick={handleSuggestions}
                                >
                                  {generatingSuggestions ? <Spinner /> : <Icon name="sparkles" size={18} />}
                                  {generatingSuggestions ? 'Generating suggestions...' :
                                    suggestions ? 'Suggestions generated' : 'Generate AI suggestions'}
                                </button>
                                <span className="br-muted">
                                  Optional · new generations use your shared AI quota
                                </span>
                              </div>

                              {suggestionError && (
                                <div className="br-warning" role="alert">
                                  {suggestionError} {!sessionBlocked && 'You can continue with manual clarification.'}
                                </div>
                              )}

                              {suggestions?.question_id === questionId && (
                                <div className="br-assist-results" aria-live="polite">
                                  <p className="br-muted">
                                    Advisory options only. Review their relevance and edit the answer
                                    to reflect the client's actual decision.
                                  </p>
                                  {suggestions.cached === true && (
                                    <p className="br-clarify-active" role="status">
                                      <Icon name="check" size={16} /> Reused saved suggestions — no new AI call.
                                    </p>
                                  )}
                                  {suggestions.explanation && <p>{suggestions.explanation}</p>}

                                  <div className="br-suggestion-grid">
                                    {suggestions.options.map((option, index) => (
                                      <article
                                        key={index}
                                        className={`br-suggestion-card ${answer === option.suggested_answer ? 'selected' : ''}`}
                                      >
                                        <p className="br-kicker">OPTION {index + 1}</p>
                                        <h4>{option.title}</h4>
                                        <p>{option.description}</p>
                                        <div className="br-suggestion-detail advantage">
                                          <Icon name="check" size={17} />
                                          <div><strong>Advantage</strong><p>{option.advantage}</p></div>
                                        </div>
                                        <div className="br-suggestion-detail tradeoff">
                                          <Icon name="alert" size={17} />
                                          <div><strong>Trade-off</strong><p>{option.tradeoff}</p></div>
                                        </div>
                                        <button
                                          type="button"
                                          className={SECONDARY}
                                          disabled={busy}
                                          onClick={() => handleUseSuggestion(option)}
                                        >
                                          {answer === option.suggested_answer ? 'Selected' : 'Use this suggestion'}
                                        </button>
                                      </article>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="br-muted">
                              AI suggestions are unavailable in rule-only mode.
                              Enter the client's actual answer below.
                            </p>
                          )}
                        </section>


                      <label
                        className="br-label"
                        htmlFor="answer"
                      >
                        Client answer
                      </label>


                      <textarea
                        id="answer"
                        className={INPUT}
                        rows={5}
                        maxLength={3000}
                        value={answer}
                        disabled={busy || !questionId}
                        placeholder="Enter the client's actual answer or select and edit an AI suggestion..."
                        onChange={(event) => {

                          setAnswer(event.target.value)
                          setApproved(false)

                        }}
                      />


                      <p className="br-muted mt-2 text-right">
                        {answer.length}/3000
                      </p>


                      {hasPlaceholder && (
                        <div className="br-warning" role="status">
                          Replace all answer placeholders with actual client decisions before approval.
                        </div>
                      )}

                      {/* Mandatory human approval */}

                      <label className="br-approval">

                        <input
                          type="checkbox"
                          checked={approved}
                          disabled={
                            busy || sessionBlocked ||
                            !questionId ||
                            !answer.trim() ||
                            hasPlaceholder
                          }
                          onChange={(event) =>
                            setApproved(event.target.checked)
                          }
                        />


                        <span>

                          <strong>
                            Human approval required
                          </strong>

                          <br />

                          I have reviewed this answer and confirm
                          that it represents the client's actual decision
                          and resolves the selected question.

                        </span>

                      </label>


                      <div className="br-approval-actions">
                        <button type="button" className={SECONDARY}
                          disabled={busy || sessionBlocked || !questionId || !answer.trim() || hasPlaceholder || !approved}
                          onClick={() => handleClarification(false)}>
                          Approve and update brief
                        </button>
                        <button type="button" className={BUTTON}
                          disabled={busy || sessionBlocked || !questionId || !answer.trim() || hasPlaceholder || !approved}
                          onClick={() => handleClarification(true)}>
                          {loading === 'Updating project requirements' && <Spinner />}
                          {loading === 'Updating project requirements' ? 'Updating...' : pendingQuestions.length > 1 ? 'Approve & next' : 'Approve & finish'}
                          {loading !== 'Updating project requirements' && <Icon name="arrow" size={17} />}
                        </button>
                      </div>


                      </>
                    )}
                  </section>
                </div>
              ) : (
                <section className={`${PANEL} br-clarify-empty`}>
                  <Icon name="check" size={30} />
                  <h3>{resolvedQuestions ? 'All current questions resolved' : 'No pending questions'}</h3>
                  <p className="br-muted">Review the project brief and remaining readiness indicators. Question completion alone does not guarantee project readiness.</p>
                  <button type="button" className={BUTTON} disabled={busy} onClick={() => navigate('brief')}>
                    Review project brief <Icon name="arrow" size={16} />
                  </button>
                </section>
              )}

              {/* Clarification history */}

              <section className={PANEL}>

                <Heading
                  title="Clarification history"
                  description={`${report.clarification_history.length} approved updates`}
                />


                {report.clarification_history.map(
                  (record, index) => (

                    <article
                      key={index}
                      className="br-history"
                    >

                      <div className="br-between">

                        <strong>
                          {record.question}
                        </strong>

                        <span className="br-status status-confirmed">
                          Human approved
                        </span>

                      </div>


                      <p className="br-muted mt-3">

                        Previous: {record.previous_requirement}
                        {' '}({record.previous_status})

                      </p>


                      <div className="br-history-answer">

                        <strong>
                          Human-approved answer
                        </strong>

                        <p>{record.client_answer}</p>

                      </div>

                    </article>

                  )
                )}


                {!report.clarification_history.length && (

                  <p className="br-muted">
                    No clarifications recorded yet.
                  </p>

                )}

              </section>

            </div>

          )}


          {/* =========================================
              TAB 5 — PROJECT BRIEF
          ========================================= */}

          {page === 'brief' && (

            <div className="br-page">

              <OriginalRequestPreview text={result.original_text} />


              <section className={PANEL}>

                <Heading
                  title="Project brief"
                  description="Review, edit and export your project document."
                >

                  <div className="br-actions">


                    <button
                      className={SECONDARY}
                      disabled={!brief}
                      onClick={() => copyText(brief)}
                    >

                      <Icon name="copy" size={16} />

                      Copy

                    </button>


                    <button
                      className={SECONDARY}
                      disabled={busy || !brief.trim()}
                      onClick={() => downloadText(brief, 'BriefReady-Project-Brief.txt')}
                    >
                      <Icon name="download" size={16} />
                      TXT
                    </button>

                    <button
                      className={SECONDARY}
                      disabled={busy || !brief.trim()}
                      onClick={() => downloadText(
                        buildMarkdownExport(exportSnapshot(result, brief, briefStale, checkedTasks, reportCapturedAt, sessionIssue)),
                        'BriefReady-Project-Report.md',
                        'text/markdown;charset=utf-8'
                      )}
                    >
                      <Icon name="download" size={16} />
                      Markdown
                    </button>

                    <button
                      className={BUTTON}
                      disabled={busy || !brief.trim()}
                      onClick={() => window.print()}
                    >
                      <Icon name="download" size={17} />
                      Save as PDF
                    </button>

                  </div>

                </Heading>


                <p className="br-muted br-export-note">
                  TXT exports the editable brief. Markdown and PDF include the current
                  analysis, evidence, pending questions and approved history. For PDF,
                  choose Save as PDF in your browser's print dialog.
                </p>

                {briefStale && (

                  <div className="br-warning">

                    The report has changed. Your custom edits
                    were preserved. Restore the generated
                    brief to use the latest report.

                  </div>

                )}


                <textarea
                  aria-label="Editable project brief"
                  className={`${INPUT} br-document`}
                  value={brief}
                  disabled={busy}
                  onChange={(event) => {

                    setBrief(event.target.value)

                    if (event.target.value === result.brief) {
                      setBriefStale(false)
                    }

                  }}
                />


                <div className="br-form-actions">

                  <p className="br-muted">

                    Text edits do not change verification status.

                  </p>


                  <button
                    className={SECONDARY}
                    disabled={busy}
                    onClick={() => {

                      if (
                        brief === result.brief ||
                        window.confirm(
                          'Replace your edits with the generated brief?'
                        )
                      ) {

                        setBrief(result.brief)
                        setBriefStale(false)

                        notify('Generated brief restored.')

                      }

                    }}
                  >

                    Restore generated brief

                  </button>

                </div>

              </section>

            </div>

          )}


          {/* =========================================
              TAB 6 — DELIVERABLES
          ========================================= */}

          {page === 'deliverables' && (

            <div className="br-page">


              <section className={PANEL}>

                <Heading
                  title="Task completion"
                  description={`${completedTasks} of ${tasks.length} tasks completed`}
                >

                  <strong className="br-score text-emerald-600">
                    {taskProgress}%
                  </strong>

                </Heading>


                <div
                  className="br-progress green"
                  role="progressbar"
                  aria-label="Deliverable completion"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={taskProgress}
                >

                  <div
                    style={{
                      width: `${taskProgress}%`,
                    }}
                  />

                </div>

              </section>


              <section className={PANEL}>

                <Heading
                  title="Confirmed deliverables"
                  description="Only confirmed scope and functional requirements."
                >

                  <div className="br-actions">


                    <button
                      className={SECONDARY}
                      disabled={!tasks.length}
                      onClick={() =>
                        copyText(checklistText())
                      }
                    >

                      <Icon name="copy" size={16} />

                      Copy

                    </button>


                    <button
                      className={BUTTON}
                      disabled={!tasks.length}
                      onClick={() =>
                        downloadText(
                          checklistText(),
                          'BriefReady-Deliverables.txt'
                        )
                      }
                    >

                      <Icon name="download" size={17} />

                      Download

                    </button>

                  </div>

                </Heading>


                <div className="br-list">

                  {tasks.map((task) => (

                    <label
                      className="br-task"
                      key={task.id}
                    >

                      <input
                        type="checkbox"
                        checked={!!checkedTasks[task.id]}
                        disabled={busy}
                        onChange={(event) =>

                          setCheckedTasks((previous) => ({
                            ...previous,
                            [task.id]: event.target.checked,
                          }))

                        }
                      />


                      <span
                        className={
                          checkedTasks[task.id]
                            ? 'line-through text-slate-400 flex-1'
                            : 'flex-1'
                        }
                      >
                        {task.task}
                      </span>


                      <span className="br-muted">

                        {checkedTasks[task.id]
                          ? 'Completed'
                          : 'Pending'}

                      </span>

                    </label>

                  ))}

                </div>


                {!tasks.length && (

                  <div>

                    <p className="br-muted">

                      No confirmed deliverables yet.
                      Resolve outstanding requirements first.

                    </p>

                    <button
                      className={`${SECONDARY} mt-4`}
                      onClick={() => navigate('clarify')}
                    >

                      Resolve questions

                      <Icon name="arrow" size={16} />

                    </button>

                  </div>

                )}

              </section>

            </div>

          )}


          {page === 'settings' && (
            <div className="br-page br-settings-page">
              <section className={PANEL}>
                <Heading title="Settings" description="Manage your workspace appearance, session and exports." />
                <div className="br-settings-row">
                  <div><h3>Appearance</h3><p className="br-muted">Choose a theme. Only this preference is saved in your browser.</p></div>
                  <div className="br-settings-theme" role="group" aria-label="Colour theme">
                    {['light', 'dark'].map(value => <button type="button" key={value} className={theme === value ? BUTTON : SECONDARY} aria-pressed={theme === value} onClick={() => setTheme(value)}><Icon name={value === 'light' ? 'sun' : 'moon'} size={17} />{value === 'light' ? 'Light' : 'Dark'}</button>)}
                  </div>
                </div>
                <div className="br-settings-row">
                  <div><h3>Analysis mode</h3><p className="br-muted">{result.mode === 'AI' ? 'AI-assisted analysis' : 'Rule-only analysis'}{result.provider ? ` · ${result.provider}` : ''}. Change the mode when starting a new analysis.</p></div>
                  <button className={SECONDARY} disabled={busy} onClick={() => { setRequestText(result.original_text); setSampleName(''); navigate('workspace') }}>Analysis workspace</button>
                </div>
                <div className="br-settings-row">
                  <div><h3>Session status</h3><p className="br-muted">{sessionState === 'expired' ? 'Unavailable — local report only' : sessionState === 'uncertain' ? 'Server update needs verification' : 'Last known session available'}. Sessions expire after inactivity, eviction or a backend restart.</p></div>
                  <button className={SECONDARY} disabled={busy || sessionState === 'expired'} onClick={handleCheckSession}>Check session</button>
                </div>
                <div className="br-settings-row">
                  <div><h3>Document exports</h3><p className="br-muted">Save the project brief and evidence report as PDF, Markdown or plain text. PDF exports use a light, bordered A4 layout.</p></div>
                  <button className={SECONDARY} onClick={() => navigate('brief')}>Open project brief <Icon name="arrow" size={16} /></button>
                </div>
                <div className="br-settings-row">
                  <div><h3>Privacy and data</h3><p className="br-muted">Project information stays in temporary memory. AI mode sends relevant text to external AI providers. Do not enter confidential information. Export your work before clearing it.</p></div>
                  <button className="br-secondary br-settings-danger" disabled={busy} onClick={handleClearProject}>Clear project</button>
                </div>
              </section>
              <section className={PANEL}>
                <Heading title="Help & guide" description="A quick walkthrough for first-time users." />
                <ol className="br-guide-list">
                  {[
                    ['Submit a request', 'Paste or load a sample request and choose AI-assisted or rule-only analysis.', 'workspace'],
                    ['Inspect the evidence', 'Check source quotations and review excluded AI suggestions.', 'evidence'],
                    ['Review scope', 'Identify unclear requirements, missing decisions and critical blockers.', 'scope'],
                    ['Resolve questions', 'Enter actual client answers, review them and explicitly approve each decision.', 'clarify'],
                    ['Review and export', 'Check the brief and download PDF, Markdown or plain text before leaving.', 'brief'],
                  ].map(([title, description, destination], index) => (
                    <li key={destination}>
                      <span className="br-guide-number">{index + 1}</span>
                      <div><h3>{title}</h3><p className="br-muted">{description}</p></div>
                      <button type="button" className={SECONDARY} disabled={busy} onClick={() => navigate(destination)}>Open <Icon name="arrow" size={15} /></button>
                    </li>
                  ))}
                </ol>
                <p className="br-muted mt-3">Exact quotation matching does not guarantee semantic correctness. Keep human review in control.</p>
              </section>
              <section className={PANEL}>
                <Heading title="About BriefReady" description="Built by Team TechTitans for TryHackingMe Hackathon 2026." />
                <TeamPopover label="Meet the team" buttonClass={SECONDARY} />
              </section>
            </div>
          )}

          {/* =========================================
              RESPONSIBLE AI AND PRIVACY
          ========================================= */}

          <details className="br-responsible">

            <summary>
              Responsible AI and privacy
            </summary>

            <p>

              BriefReady uses AI-assisted extraction and
              deterministic verification rules. Exact quotation
              matching does not guarantee semantic correctness.
              Human review remains necessary.

            </p>

            <p>

              AI mode may send requests and confirmed client answers to Groq or Gemini for contextual analysis and optional decision assistance.
              If the primary provider fails, the request may
              be sent to both providers. Do not submit
              confidential or personal information.

            </p>

            <p>

              Sessions are temporary and may expire after one hour of inactivity, eviction or a backend restart. Refreshing the website
              will reset the frontend project state.
              Copy or download your work before leaving.

            </p>

          </details>
          </div>
        </main>

      )}


      {/* =========================================
          GLOBAL FOOTER
      ========================================= */}

      <footer className="br-footer">

        <span>
          BriefReady © 2026
        </span>

        <TeamPopover key={page} label="Built by Team TechTitans" buttonClass="hover:underline" showIcon={false} />

        <span>
          TryHackingMe Hackathon
        </span>

      </footer>

      {page === 'brief' && result && (
        <PrintReport snapshot={exportSnapshot(result, brief, briefStale, checkedTasks, reportCapturedAt, sessionIssue)} />
      )}

    </div>

  )
}

export default App
