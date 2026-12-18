import { useState, useEffect, useRef, useId } from 'react'

import {
  analyseProject,
  clarifyProject,
  reviewClarification,
  clarifyBatch,
  addManualEvidence,
  generateSuggestions,
  getSession,
  isUncertainWrite,
  validateReport,
} from './api'

import { readRecovery, saveRecovery, clearRecovery, chooseRecoveryMode } from './sessionRecovery.mjs'
import ManualEvidence from './ManualEvidence'
import { deriveReadiness } from './readiness'
import { questionPriority, cleanSubject, validRecipient, makeWebEmailDraft } from './briefSharing.mjs'
import { requirementMatches, requirementDistribution, createBriefEmailMessage, copyLongDraft } from './reviewPolish.mjs'
import './reviewPolish.css'
import { GOOGLE_CLIENT_ID, scopedStores, loginWorkspace, restoreWorkspace, logoutWorkspace } from './workspaceAuth.mjs'
import { mountGoogleButton } from './googleWorkspace.mjs'
import './workspaceAuth.css'
import './finalUIPolish.css'
import { confirmationDetails } from './finalUIPolish.mjs'
import { initialWorkspaceRoute, initialManualMode, hashNavigation, exitConfirmation } from './workspaceNavigation.mjs'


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

const WORKSPACE_ROUTES = ['workspace', ...TABS.map(([id]) => id)]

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
  user: (<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>),
  dashboard: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
  document: (<><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6" /></>),
  checklist: (<><path d="m3 6 2 2 3-4m-5 8 2 2 3-4m-5 8 2 2 3-4M11 6h10m-10 6h10m-10 6h10" /></>),
  settings: (<><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.73v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.73l.15-.1a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></>),
  flag: <path d="M5 21V3m0 1h14l-3 5 3 5H5" />,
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

  mail: (<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),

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


function Metric({ label, value, color, icon, description }) {
  return (
    <div
      className="br-metric"
      data-color={color}
    >
      {icon && <div className="br-metric-icon"><Icon name={icon} size={21} /></div>}
      <span>{label}</span>
      <strong>{value}</strong>
      {description && <p className="br-metric-description">{description}</p>}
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


// Browse the actual report requirements without scrolling to the table.
function EvidenceNavigator({ requirements, selected, onSelect }) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const searchId = useId()
  const listId = `${searchId}-options`
  const inputRef = useRef(null)
  const index = requirements.findIndex(item => item.id === selected?.id)
  const matches = requirementMatches(requirements, search)
  const selectedLabel = selected ? `${selected.status} — ${selected.requirement}` : ''
  const activeIndex = active >= 0 && active < matches.length ? active : -1

  function close() { setOpen(false); setSearch(''); setActive(-1) }
  function show() { setSearch(''); setActive(-1); setOpen(true) }
  function choose(id) {
    if (!requirements.some(item => item.id === id)) return
    onSelect(id)
    close()
  }
  function keyDown(event) {
    if (event.key === 'Escape' && open) { event.preventDefault(); close(); return }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) { show(); setActive(event.key === 'ArrowDown' ? 0 : requirements.length - 1); return }
      if (matches.length) setActive(old => event.key === 'ArrowDown' ? (old + 1) % matches.length : (old <= 0 ? matches.length - 1 : old - 1))
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      if (activeIndex >= 0) choose(matches[activeIndex].id)
      else if (matches.length === 1) choose(matches[0].id)
    }
  }
  useEffect(() => {
    if (open && activeIndex >= 0) document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({block: 'nearest'})
  }, [open, activeIndex, listId])

  if (!requirements.length) return <p className="br-muted">No requirements are available to inspect.</p>

  return (
    <div className="br-evidence-navigator br-combined-navigator">
      <div className="br-combobox" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close() }}>
        <label htmlFor={searchId}>Find or select a requirement</label>
        <div className="br-combo-field">
          <input ref={inputRef} id={searchId} className="br-input" role="combobox" type="text" autoComplete="off"
            aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
            aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            placeholder="Search requirement, status or category…" value={open ? search : selectedLabel}
            onFocus={() => { if (!open) show() }} onClick={() => { if (!open) show() }}
            onChange={event => { setSearch(event.target.value); setOpen(true); setActive(-1) }} onKeyDown={keyDown} />
          <button type="button" tabIndex={-1} className="br-combo-toggle" aria-label={open ? 'Close requirements' : 'Show requirements'}
            onMouseDown={event => event.preventDefault()} onClick={() => { if (open) close(); else { show(); inputRef.current?.focus() } }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={open ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        {open && <div className="br-combo-popup">
          <p className="br-combo-count" role="status">{matches.length} of {requirements.length} requirements</p>
          <div id={listId} role="listbox" aria-label="Matching requirements" className="br-combo-list">
            {matches.map((item, i) => <div key={item.id} id={`${listId}-${i}`} role="option" aria-selected={item.id === selected?.id}
              className={`br-combo-option ${i === activeIndex ? 'is-active' : ''} ${item.id === selected?.id ? 'is-selected' : ''}`}
              onMouseDown={event => event.preventDefault()} onClick={() => choose(item.id)}>
              <span>{item.requirement}<small>{item.category}</small></span><Badge status={item.status}/>
            </div>)}
          </div>
          {!matches.length && <p className="br-combo-empty">No matching requirements. Try a different search.</p>}
        </div>}
      </div>
      <div className="br-evidence-navigation" role="group" aria-label="Browse requirements">
        <button type="button" className={SECONDARY} disabled={index <= 0}
          onClick={() => choose(requirements[index - 1]?.id)}><Icon name="back" size={16} /> Previous</button>
        <span className="br-evidence-position" aria-live="polite">{index >= 0 ? index + 1 : 0} of {requirements.length}</span>
        <button type="button" className={SECONDARY} disabled={index >= requirements.length - 1}
          onClick={() => choose(requirements[index + 1]?.id)}>Next <Icon name="arrow" size={16} /></button>
      </div>
    </div>
  )
}

// Decorative, prewritten 2D illustrations. No analysis or provider calls.
const HOME_WORKFLOW = [
  ['Describe your project', 'Paste a client request or start with an example.', 'Client request'],
  ['Understand and verify', 'Extract requirements and inspect their supporting quotations.', 'EvidenceGuard'],
  ['Clarify the gaps', 'Review missing decisions and approve actual client answers.', 'ScopeRadar + ClarifyLoop'],
  ['Export your brief', 'Download the reviewed report as PDF or Markdown, or the editable brief as text.', 'Project brief'],
]

function WorkflowArt({ step }) {
  return <svg className="br-flow-art" viewBox="0 0 260 156" aria-hidden="true" focusable="false">
    <rect className="br-flow-bg" x="0" y="0" width="260" height="156" rx="12"/>
    {step === 0 && <>
      <rect className="br-flow-paper" x="49" y="24" width="162" height="108" rx="11"/>
      <circle className="br-flow-accent-fill" cx="67" cy="43" r="5"/>
      <text className="br-flow-caption" x="79" y="47">Client message</text>
      <g className="br-flow-lines" strokeLinecap="round" strokeWidth="5">
        <path d="M65 65h122"/><path d="M65 80h107"/><path d="M65 95h118"/>
      </g>
      <g className="br-flow-pop"><rect className="br-flow-accent-fill" x="143" y="110" width="80" height="27" rx="8"/><text x="183" y="127" fill="white" fontSize="10" fontWeight="700" textAnchor="middle">Analyse →</text></g>
    </>}
    {step === 1 && <>
      <rect className="br-flow-paper" x="41" y="18" width="178" height="120" rx="11"/>
      <text className="br-flow-caption" x="55" y="39">Evidence check</text>
      {[0,1,2].map((n) => <g key={n} transform={`translate(0 ${n*26})`}>
        <rect className="br-flow-inset" x="55" y="48" width="150" height="20" rx="5"/>
        <path className="br-flow-line" d="M65 58h94" strokeWidth="4" strokeLinecap="round"/>
        <g className="br-flow-pop" style={{'--pop-delay': `${n*.16}s`}}><circle className={n===2?'br-flow-amber':'br-flow-green'} cx="192" cy="58" r="7"/>{n===2?<path d="M192 54v5m0 3v.2" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/>:<path d="m189 58 2 2 4-4" fill="none" stroke="white" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>}</g>
      </g>)}
      <g className="br-flow-scan"><path d="M53 48h154" stroke="var(--flow-accent)" strokeWidth="2" strokeLinecap="round"/></g>
    </>}
    {step === 2 && <>
      <rect className="br-flow-paper" x="25" y="24" width="175" height="44" rx="10"/>
      <path className="br-flow-paper" d="M40 67v9l13-9" strokeLinejoin="round"/>
      <circle className="br-flow-amber" cx="43" cy="46" r="8"/>
      <text x="43" y="50" fontSize="12" fontWeight="700" textAnchor="middle" fill="white">?</text>
      <text className="br-flow-caption" x="58" y="49">Confirm the budget?</text>
      <g className="br-flow-pop"><rect className="br-flow-reply" x="60" y="84" width="175" height="41" rx="10"/><path className="br-flow-reply" d="M220 124v9l-13-9"/><text className="br-flow-caption" x="74" y="101">Client answer</text><text className="br-flow-small" x="74" y="115">Reviewed by a human</text><circle className="br-flow-green" cx="220" cy="103" r="8"/><path d="m216 103 3 3 5-6" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round"/></g>
    </>}
    {step === 3 && <>
      <rect className="br-flow-paper" x="68" y="14" width="124" height="126" rx="10"/>
      <text className="br-flow-caption" x="82" y="36">Project brief</text>
      {[0,1,2].map(n=><g key={n} transform={`translate(0 ${n*18})`}><path d="m83 50 3 3 5-6" stroke="var(--flow-success)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/><path className="br-flow-line" d="M99 50h74" strokeWidth="4" strokeLinecap="round"/></g>)}
      <g className="br-flow-pop"><rect className="br-flow-accent-fill" x="113" y="101" width="94" height="32" rx="8"/><path className="br-flow-download" d="M128 109v12m-4-4 4 4 4-4m-9 8h10" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/><text x="141" y="121" fill="white" fontSize="10" fontWeight="700">PDF / MD</text></g>
    </>}
  </svg>
}

function HomeAnimatedWorkflow() {
  const section = useRef(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const target = section.current
    if (!target || !('IntersectionObserver' in window)) {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(entries => {
      setInView(entries.some(entry => entry.isIntersecting))
    }, { threshold: .01 })
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  return <div ref={section} className="br-flow-demo">
    <div className="br-flow-toolbar"><span>Illustrated walkthrough · Sample only</span></div>
    <ol className={`br-home-steps br-flow-steps br-flow-playing${!inView ? ' br-flow-paused' : ''}`}>
      {HOME_WORKFLOW.map(([title, description, module], index) => <li key={title} style={{'--flow-delay': `${index*1.25}s`}}>
        <div className="br-flow-step-label"><span>0{index+1}</span><small>{module}</small></div>
        <WorkflowArt step={index}/>
        <h3>{title}</h3><p>{description}</p>
        {index < HOME_WORKFLOW.length - 1 && <span className="br-flow-connector" aria-hidden="true">
          <svg viewBox="0 0 36 28" fill="none" focusable="false">
            <path className="br-connector-track" d="M3 14h27m-8-8 8 8-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <g className="br-connector-motion"><path d="m8 8 6 6-6 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></g>
          </svg>
        </span>}
      </li>)}
    </ol>
    <p className="br-flow-note"><Icon name="shield" size={16}/> A visual explanation of the workflow, not a live AI analysis.</p>
  </div>
}

// Human-readable presentation only; backend verdicts and scores are unchanged.
function EvidenceInterpretation({ requirement }) {
  const verification = requirement.semantic_verification
  if (!verification) return null
  const verdicts = {
    entailed: ['Supported interpretation', 'The verification check found support for this interpretation in the evidence. Human review is still recommended.'],
    contradiction: ['Possible contradiction', 'The evidence and interpreted requirement appear to conflict. Review the original wording before proceeding.'],
    unsupported: ['Not supported', 'The check did not establish that the evidence supports the interpretation.'],
    uncertain: ['Needs human review', 'The check could not establish a reliable interpretation from the evidence.'],
    unavailable: ['Verification unavailable', 'A verification result is unavailable. Review the source manually.'],
  }
  const [label, explanation] = verdicts[verification.verdict] || ['Review required', 'Inspect the verification details and original source.']
  const methods = { nli: 'Natural Language Inference (NLI)', exact: 'Exact text check', rules: 'Rule-based check' }
  const score = verification.score
  const validScore = typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 1
  return <div className="br-evidence-verification-card">
    <div className="br-evidence-card-heading"><Icon name="shield" size={20}/><h4>Interpretation check</h4></div>
    <div className="br-evidence-interpretation"><span>Interpreted requirement</span><p>{requirement.candidate_text || requirement.requirement}</p></div>
    <div className={`br-verdict-callout ${verification.verdict === 'entailed' ? 'is-supported' : 'is-review'}`}>
      <strong>{label}</strong><p>{explanation}</p>
    </div>
    <details className="br-verification-disclosure" key={requirement.id}>
      <summary><span>How was this checked?</span><span className="br-evidence-detail-chevron" aria-hidden="true">⌄</span></summary>
      <div className="br-verification-body">
        <dl><div><dt>Technical verdict</dt><dd>{verification.verdict}</dd></div><div><dt>Verification method</dt><dd>{methods[verification.method] || verification.method}</dd></div></dl>
        {verification.method === 'nli' && <p>NLI compares the source text and the interpreted requirement to check whether the source supports it.</p>}
        {verification.reason && <p className="br-verification-reason">{verification.reason}</p>}
        {validScore && <div className="br-model-score"><strong>Model score: {(score * 100).toFixed(1)}%</strong><p>This is a model output, not a calibrated probability that the requirement is correct.</p></div>}
      </div>
    </details>
  </div>
}

function EvidenceDistribution({ requirements }) {
  const { total, rows } = requirementDistribution(requirements)
  const colors = {Confirmed: 'var(--evidence-confirmed)', Unclear: 'var(--evidence-unclear)', Missing: 'var(--evidence-missing)', Other: 'var(--muted)'}
  const segments = rows.filter(row => row.count).map(row => `${colors[row.status]} ${row.start}% ${row.end}%`)
  const gradient = total ? `conic-gradient(${segments.join(', ')})` : 'var(--border)'
  return <section className={PANEL}>
    <Heading title="Requirement status distribution" description="Live counts of the current report, updated after approved clarifications. Rejected AI suggestions are not included." />
    <div className="br-evidence-chart">
      <div className="br-evidence-donut" style={{background: gradient}} aria-hidden="true">
        <div className="br-evidence-donut-center"><strong>{total}</strong><span>Requirements</span></div>
      </div>
      <div className="br-evidence-chart-legend" aria-label="Requirement counts and percentages">
        {rows.map(row => <div key={row.status} className="br-evidence-chart-row">
          <div className="br-evidence-chart-label"><span className="br-evidence-dot" style={{background: colors[row.status]}} aria-hidden="true"/><strong>{row.status}</strong><span className="br-evidence-chart-number">{row.count} <small>({row.percentage.toFixed(1)}%)</small></span></div>
          <div className="br-evidence-chart-track" aria-hidden="true"><div style={{width: `${row.percentage}%`, background: colors[row.status]}} /></div>
        </div>)}
      </div>
    </div>
    {!total && <p className="br-muted mt-3">No requirements to chart yet.</p>}
  </section>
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


function RiskAssessmentPanel({ report, detailed = false, onNavigate }) {
  const risk = report.risk_assessment
  if (!risk) return <section className={PANEL}><Heading title="Risk-aware readiness" /><p className="br-muted">Weighted assessment is unavailable. Start a new analysis with the updated backend.</p></section>
  const score = risk.weighted_readiness
  const tone = risk.level === 'High' ? 'status-missing' : risk.level === 'Moderate' ? 'status-unclear' : risk.level === 'Low' ? 'status-confirmed' : 'status-neutral'
  return (
    <section className={`${PANEL} br-risk-panel`}>
      <Heading title="Risk-aware readiness" description="Importance-weighted planning assessment; not a prediction of project success.">
        <span className={`br-status ${tone}`}>{risk.level === 'Insufficient information' ? risk.level : `${risk.level} planning risk`}</span>
      </Heading>
      <div className="br-risk-summary">
        <div><span className="br-muted">Raw completeness</span><strong>{report.completeness_score}%</strong><p className="br-muted">All tracked requirements equally weighted</p></div>
        <div><span className="br-muted">Weighted readiness</span><strong>{score == null ? '—' : `${score}%`}</strong><p className="br-muted">{risk.tracked_weight}% of category weight tracked</p>{score != null && <div className="br-progress" role="progressbar" aria-label="Weighted readiness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score}><div style={{width: `${score}%`}} /></div>}</div>
        <div><span className="br-muted">Blocker gate</span><strong className="br-risk-gate">{risk.gate}</strong><p className="br-muted">{report.critical_blockers.length} critical clarification(s)</p></div>
      </div>
      {!!risk.gate_reasons?.length && <ul className="br-risk-reasons">{risk.gate_reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
      {detailed ? <>
        <div className="br-risk-table"><table className="br-table"><thead><tr><th>Category</th><th>Weight</th><th>Confirmed / tracked</th><th>Contribution</th></tr></thead><tbody>
          {risk.categories.map(c => <tr key={c.key}><td>{c.label}</td><td>{c.weight}%</td><td>{c.total ? `${c.confirmed} / ${c.total}` : 'Not tracked'}</td><td>{c.total ? `${c.contribution} pts` : '—'}</td></tr>)}
        </tbody></table></div>
        <details className="br-risk-method"><summary>How are readiness and priority calculated?</summary>
          <p>Readiness = 100 × weighted confirmed fractions ÷ total tracked category weight. Unclear and Missing count as unconfirmed. Constraints and security are grouped with scope; other requirements with functionality. Untracked categories are excluded from the denominator and disclosed above. Critical blockers prevent a ready gate regardless of score. Planning risk is High when blocked or when review is required and readiness is below 50%; Moderate for other review-required cases; Low only when all weighted categories are tracked and confirmed, with no open questions or excluded candidates.</p>
          <p>Question score = 0.5 × impact + 0.3 × dependency + 0.2 × urgency (each 1–5). Critical questions come first; the remaining order uses the score. Dependencies are predefined category-level planning relationships, not verified task dependencies. Ratings are heuristic and require evaluation. Display priority is High at 4.00 or above, Medium at 2.50–3.99, and Low below 2.50. Critical gates always display High. The original rule priority and backend ordering are unchanged.</p>
        </details>
      </> : <button className={SECONDARY} onClick={() => onNavigate('scope')}>Explore risk assessment <Icon name="arrow" size={16} /></button>}
    </section>
  )
}

function RiskPriorityBadge({ question }) {
  const display = questionPriority(question)
  return <span className={`br-status ${PRIORITY[display.level] || 'status-neutral'}`} title={display.reason}>{display.label}</span>
}

function QuestionRiskDetails({ question }) {
  const risk = question.risk
  if (!risk) return null
  const labels = {scope:'Scope',functional:'Functional requirements',budget:'Budget',deadline:'Timeline',acceptance:'Acceptance criteria',responsibility:'Responsibilities',design:'Design'}
  return <details className="br-question-risk"><summary>Risk rank score: {risk.score.toFixed(2)}/5{question.critical ? ' · Critical gate' : ''}</summary><p>Impact {risk.impact}/5 · Dependency {risk.dependency}/5 · Urgency {risk.urgency}/5</p><p>{risk.reason}</p><p>Original rule priority: {question.priority} · Display priority: {questionPriority(question).level}{question.critical ? ' (critical gate override)' : ''}</p><p>Related unresolved categories: {risk.affected_categories?.map(key => labels[key] || key).join(', ') || 'None identified by the category rules'}</p></details>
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
      <RiskAssessmentPanel report={report} onNavigate={onNavigate} />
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
          <p className="br-muted">{sessionBlocked ? 'Export the current snapshot before starting a new analysis or checking the session.' : reviewExcluded ? 'Check the original request for genuine requirements that may have been omitted.' : next ? `${questionPriority(next).label}: ${next.question}` : report.critical_blockers.length ? 'Check outstanding scope decisions before proceeding.' : 'No current questions remain. Human review is still required.'}</p>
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
    risk: report.risk_assessment,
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
        fields: fields([['Requirement', question.requirement_id], ['Display priority', questionPriority(question).label], ['Original rule priority', question.priority], ['Critical', question.critical ? 'Yes' : 'No'], ['Risk rank score', question.risk ? `${question.risk.score}/5` : null], ['Risk ranking rationale', question.risk?.reason], ['Reason', question.reason]]),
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
    ...(snapshot.risk ? [`- Weighted readiness: ${snapshot.risk.weighted_readiness ?? "Not available"}${snapshot.risk.weighted_readiness == null ? "" : "%"}`, `- Tracked category weight: ${snapshot.risk.tracked_weight}%`, `- Planning risk: ${snapshot.risk.level}`, `- Blocker gate: ${snapshot.risk.gate}`, "- Weighted readiness and risk are planning heuristics, not success predictions."] : []),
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
        {snapshot.risk && <p><strong>Weighted readiness:</strong> {snapshot.risk.weighted_readiness == null ? "Not available" : `${snapshot.risk.weighted_readiness}%`} · <strong>Tracked category weight:</strong> {snapshot.risk.tracked_weight}% · <strong>Planning risk:</strong> {snapshot.risk.level} · <strong>Gate:</strong> {snapshot.risk.gate}. Planning heuristics, not success predictions.</p>}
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

function TeamPopover({ label = 'Team TechTitans', buttonClass = 'br-team-button', showIcon = true, iconOnly = false }) {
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
        aria-label={iconOnly ? 'Meet the team' : undefined} title={iconOnly ? 'Meet the team' : undefined}
        aria-expanded={Boolean(position)} aria-controls={id} onClick={toggle}>
        {showIcon && !iconOnly && <Icon name="users" size={18} />}
        {iconOnly ? <span aria-hidden="true">TT</span> : label}
        {showIcon && !iconOnly && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={position ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} /></svg>}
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



// ROUND 3 — Contextual, replayable onboarding. No project data is persisted.
const TOUR_KEY = 'briefready-walkthrough-v1'
const TOURS = {
  home: [
    { target: '.br-hero-content .br-hero-actions', icon: 'sparkles', title: 'Welcome to BriefReady', text: 'Turn a vague client request into a reviewed project specification. Start analysing your own request or load a sample brief.', tips: ['Examples do not automatically make an AI request.', 'Sign in for personal analysis, or try a sample in demo mode.'] },
    { target: '#br-home-features-title', icon: 'shield', title: 'Three modules, one workflow', text: 'EvidenceGuard checks supporting quotations, ScopeRadar identifies gaps, and ClarifyLoop helps you approve actual client answers.', tips: ['Inspect evidence before accepting requirements.', 'Resolve uncertainty before exporting.'] },
    { target: '[data-tour="replay"]', icon: 'flag', title: 'Need help again?', text: 'Use the flag beside Settings to replay the guide. After you submit a request, the dashboard has its own feature walkthrough.', tips: ['Your walkthrough preference is saved in this browser.'] },
  ],
  workspace: [
    { target: '#request', icon: 'document', title: 'Enter the client request', text: 'Paste a non-confidential project description, including features, budget, timeline and constraints. Or use the example selector.', tips: ['Keep the original client wording.', 'Avoid personal or confidential information.'] },
    { target: '.br-mode-grid', icon: 'settings', title: 'Choose an analysis mode', text: 'AI-assisted mode uses external providers for extraction and questions. Rule-only mode supports a limited review without external AI calls.', tips: ['A provider failure may trigger fallback.'] },
    { target: '[data-tour="analyse"]', icon: 'arrow', title: 'Analyse your requirements', text: 'Submit the request. When a report is received, Overview opens with your real results and a dashboard tour.', tips: ['The tutorial never submits a request for you.'] },
  ],
  dashboard: [
    { target: '[data-tour="project-heading"]', page: 'overview', icon: 'dashboard', title: 'Your project dashboard', text: 'This workspace brings together the current project, analysis mode, readiness and next actions.', tips: ['The sidebar stays open on desktop.', 'Use the menu button to hide or show it.'] },
    { target: '[data-tour="overview"]', page: 'overview', icon: 'dashboard', title: 'Understand your readiness', text: 'Overview shows confirmed, unclear and missing requirements, completeness, evidence coverage and critical blockers.', tips: ['Completeness is not a guarantee of readiness.', 'Follow the recommended next action.'] },
    { target: '[data-tour="evidence"]', page: 'evidence', icon: 'shield', title: 'Verify with EvidenceGuard', text: 'Select a requirement to inspect original quotations, approved answers and semantic verification when available.', tips: ['Confirmed means the requirement is supported by evidence or approval.', 'Review excluded AI extractions; a model score is not calibrated confidence.'] },
    { target: '[data-tour="scope"]', page: 'scope', icon: 'radar', title: 'Find gaps with ScopeRadar', text: 'Review missing decisions, unclear requirements and critical blockers, then open the questions that need client input.', tips: ['Unclear means more detail is needed.', 'Missing means a required decision has not been supplied.'] },
    { target: '[data-tour="clarify"]', page: 'clarify', icon: 'message', title: 'Resolve with ClarifyLoop', text: 'Select a question, explore optional AI suggestions, and enter the actual client answer. Approve it only after human review.', tips: ['AI suggestions are not approved requirements.', 'Approved answers update the report.'] },
    { target: '[data-tour="brief"]', page: 'brief', icon: 'document', title: 'Review and export your project brief', text: 'Edit the generated brief, review current evidence and export PDF, Markdown or plain text.', tips: ['Text edits are not verified requirements.', 'Export before leaving the temporary session.'] },
    { target: '[data-tour="deliverables"]', page: 'deliverables', icon: 'checklist', title: 'Track confirmed deliverables', text: 'Use the checklist to track implementation tasks derived from confirmed scope. Copy or download it for your workflow.', tips: ['Resolve outstanding decisions before implementation.'] },
    { target: '[data-tour="settings"]', page: 'settings', icon: 'settings', title: 'Settings and replay', text: 'Manage appearance, session checks, exports and privacy. The flag icon next to Settings replays this guide whenever you need it.', tips: ['Project data stays temporary.', 'Project recovery is configurable in Settings.'] },
  ],
}

function readTourPreferences() {
  try { return JSON.parse(localStorage.getItem(TOUR_KEY) || '{}') || {} } catch { return {} }
}

function Walkthrough({ step, index, total, group, page, onNext, onBack, onDismiss }) {
  const dialog = useRef(null)
  const card = useRef(null)
  const title = useRef(null)
  const [layout, setLayout] = useState(null)

  useEffect(() => {
    const node = dialog.current
    if (node && !node.open) node.showModal()
    return () => { if (node?.open) node.close() }
  }, [])

  useEffect(() => {
    let frame = 0
    let observer
    let previousTarget = null
    const getTarget = () => {
      let node = document.querySelector(step.target)
      if (!node || !node.getClientRects().length) {
        node = step.fallback ? document.querySelector(step.fallback) : null
        if (!node || !node.getClientRects().length) node = document.querySelector('.br-dashboard-content .br-page > :first-child') || document.querySelector('[data-tour="project-heading"]')
      }
      return node
    }
    const measure = () => {
      const w = window.innerWidth, h = window.innerHeight
      const width = Math.min(440, w - 24)
      const height = Math.min(card.current?.offsetHeight || 310, h - 24)
      const target = getTarget()
      const r = target?.getBoundingClientRect()
      const pad = 5
      const left = r ? Math.max(5, r.left - pad) : 0
      const top = r ? Math.max(5, r.top - pad) : 0
      const right = r ? Math.min(w - 5, r.right + pad) : 0
      const bottom = r ? Math.min(h - 5, r.bottom + pad) : 0
      const rect = right > left && bottom > top ? {left, top, width: right-left, height: bottom-top} : null
      const clamp = (v, max) => Math.max(12, Math.min(v, max - 12))
      const center = { left: (w-width)/2, top: (h-height)/2 }
      let pos = center
      if (rect) {
        const choices = [
          { left: right+16, top: clamp(top, h-height), fits: right+16+width <= w-12 },
          { left: left-width-16, top: clamp(top, h-height), fits: left-width-16 >= 12 },
          { left: clamp(left, w-width), top: bottom+14, fits: bottom+14+height <= h-12 },
          { left: clamp(left, w-width), top: top-height-14, fits: top-height-14 >= 12 },
        ]
        const chosen = choices.find(x => x.fits)
        if (chosen) pos = chosen
        else pos = { left: center.left, top: top + (bottom-top)/2 < h/2 ? Math.max(12,h-height-12) : 12 }
      }
      setLayout({ rect, left: pos.left, top: pos.top, width })
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    previousTarget = getTarget()
    if (previousTarget) {
      const r = previousTarget.getBoundingClientRect()
      if (r.top < 82 || r.bottom > window.innerHeight - 12) previousTarget.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'})
    }
    schedule()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(schedule)
      if (card.current) observer.observe(card.current)
      if (previousTarget) observer.observe(previousTarget)
    }
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    title.current?.focus({ preventScroll: true })
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true) }
  }, [step, page])

  return (
    <dialog ref={dialog} className="br-tour-dialog" aria-labelledby="br-tour-title"
      onCancel={event => { event.preventDefault(); onDismiss('skip') }}>
      {layout?.rect ? <div className="br-tour-spotlight" style={layout.rect} aria-hidden="true" /> : <div className="br-tour-shade" aria-hidden="true" />}
      <section ref={card} className="br-tour-card" style={layout ? {left:layout.left, top:layout.top, width:layout.width} : undefined}>
        <div className="br-tour-progress" role="progressbar" aria-label="Walkthrough progress" aria-valuenow={index+1} aria-valuemin={0} aria-valuemax={total}><span style={{width:`${(index+1)/total*100}%`}} /></div>
        <div className="br-tour-content">
          <div className="br-tour-heading"><span className="br-tour-icon"><Icon name={step.icon} size={21} /></span><span>{group === 'dashboard' ? 'Dashboard' : group === 'workspace' ? 'Workspace' : 'Welcome'} tour · {index+1}/{total}</span><button type="button" className="br-tour-close" aria-label="Close walkthrough" onClick={() => onDismiss('skip')}><Icon name="close" size={20} /></button></div>
          <h2 id="br-tour-title" ref={title} tabIndex={-1}>{step.title}</h2>
          <p>{step.text}</p>
          <ul>{step.tips.map(tip => <li key={tip}><Icon name="check" size={17} /><span>{tip}</span></li>)}</ul>
        </div>
        <div className="br-tour-footer">
          <div className="br-tour-dots" aria-hidden="true">{Array.from({length:total},(_,i) => <span key={i} className={i===index?'active':''} />)}</div>
          <div className="br-tour-controls"><button type="button" className={SECONDARY} disabled={index===0} onClick={onBack}><Icon name="back" size={16} /> Back</button><button type="button" className={BUTTON} onClick={onNext}>{index===total-1?'Finish':'Next'} <Icon name={index===total-1?'check':'arrow'} size={16} /></button></div>
          <div className="br-tour-links"><button type="button" onClick={() => onDismiss('skip')}>Skip</button><button type="button" onClick={() => onDismiss('never')}>Don't show this again</button></div>
        </div>
      </section>
    </dialog>
  )
}

const REVIEW_CATEGORY_LABELS = {scope:'Scope and constraints',functional:'Functional requirements',budget:'Budget',deadline:'Delivery timeline',acceptance:'Acceptance criteria',responsibility:'Responsibilities',design:'Design'}

function AnswerReviewResult({review}) {
  const status = {passed:review.method === 'contextual-ai-v1' ? 'Contextual AI checks passed' : 'Recognised checks passed',review:'Human review required',blocked:'Needs correction'}[review.status] || 'Review required'
  return <div className="br-answer-result" role="status">
    <span className={`br-status ${review.status === 'passed' ? 'status-confirmed' : review.status === 'blocked' ? 'status-missing' : 'status-unclear'}`}>{status}</span>
    <p>{review.reason}</p>
    {review.conflicts?.length > 0 && <ul className="br-blockers">{review.conflicts.map((item,i) => <li key={i}>{item}</li>)}</ul>}
    {review.follow_up && <p><strong>Suggested follow-up:</strong> {review.follow_up}</p>}
    {review.affected_categories?.length > 0 && <p className="br-muted">Related planning areas: {review.affected_categories.map(key => REVIEW_CATEGORY_LABELS[key] || key).join(', ')}. Review these separately.</p>}
  </div>
}

// Keep backend answer indices for diagnostics, but use a friendly warning label in the UI.
function formatClarificationWarning(message) {
  return message.replace(/^Answer\s+\d+\s*:\s*/i, 'Warning: ')
}

function CoordinatedClarifications({questions, disabled, onSubmit}) {
  const [rows, setRows] = useState([{question_id:'',answer:'',approved:false},{question_id:'',answer:'',approved:false}])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const locked = disabled || submitting
  const valid = rows.every(row => row.question_id && questions.some(q => q.id === row.question_id) && row.answer.trim() && row.approved && !ANSWER_PLACEHOLDER.test(row.answer)) && new Set(rows.map(row => row.question_id)).size === rows.length
  function change(i, patch) {
    setError('')
    setRows(old => old.map((row,j) => i === j ? {...row,...patch} : row))
  }
  async function submit() {
    if (!valid || locked) return
    setSubmitting(true); setError('')
    try {
      if (await onSubmit(rows.map(row => ({...row, answer:row.answer.trim()})))) setRows([{question_id:'',answer:'',approved:false},{question_id:'',answer:'',approved:false}])
    } catch(err) {
      setError(formatClarificationWarning(err.message || 'The coordinated update could not be completed. Check the session before retrying if the connection failed.'))
    } finally { setSubmitting(false) }
  }
  return <section className={PANEL}>
    <Heading title="Coordinated clarifications" description="Review related answers together. AI mode checks each answer against its question, project context and the other answers. Every decision requires human approval; if validation fails, none are applied." />
    <details className="br-coordinated">
      <summary>Review multiple answers (2–5)</summary>
      <div className="br-coordinated-rows">
        {rows.map((row,i) => <div className="br-coordinated-row" key={i}>
          <label className="br-label">Question {i+1}
            <select className="br-select br-coordinated-select" value={row.question_id} disabled={locked} onChange={e => change(i,{question_id:e.target.value,answer:'',approved:false})}>
              <option value="">Select a pending question</option>
              {questions.filter(q => q.id === row.question_id || !rows.some(r => r.question_id === q.id)).map(q => <option key={q.id} value={q.id}>{q.question}</option>)}
            </select>
          </label>
          <label className="br-label">Client answer {i+1}
            <textarea className={INPUT} rows={3} maxLength={3000} value={row.answer} disabled={locked || !row.question_id} onChange={e => change(i,{answer:e.target.value,approved:false})}/>
          </label>
          <label className="br-approval"><input type="checkbox" checked={row.approved} disabled={locked || !row.question_id || !row.answer.trim() || ANSWER_PLACEHOLDER.test(row.answer)} onChange={e => change(i,{approved:e.target.checked})}/> I confirm this is the client's actual decision.</label>
          {rows.length > 2 && <button type="button" className={SECONDARY} disabled={locked} onClick={() => {setRows(old => old.filter((_,j) => i!==j));setError('')}}>Remove answer</button>}
        </div>)}
      </div>
      {error && <div className="br-warning" role="alert">{error}</div>}
      <div className="br-actions">
        <button type="button" className={SECONDARY} disabled={locked || rows.length >= Math.min(5,questions.length)} onClick={() => setRows(old => [...old,{question_id:'',answer:'',approved:false}])}>Add another answer</button>
        <button type="button" className={BUTTON} disabled={locked || !valid} onClick={submit}>{submitting ? 'Checking answers...' : 'Approve selected answers together'}</button>
      </div>
      <p className="br-muted mt-2">A network failure can leave the update outcome uncertain. Use session recovery before resubmitting.</p>
    </details>
  </section>
}

function EmailBriefDialog({ projectName, brief, stale, sessionIssue, onClose }) {
  const dialog = useRef(null)
  const recipientRef = useRef(null)
  const id = useId()
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState(() => cleanSubject(`Project brief — ${projectName || 'BriefReady'}`).slice(0, 180))
  const [message, setMessage] = useState(() => createBriefEmailMessage(brief, stale || sessionIssue))
  const [notice, setNotice] = useState('')
  const drafts = {}
  try { for (const provider of ['gmail', 'outlook', 'default']) drafts[provider] = makeWebEmailDraft(provider, {recipient, subject, body: message}) } catch { /* form validates before opening */ }
  const validDraft = Boolean(drafts.default)
  const longMessage = validDraft && Object.values(drafts).some(draft => !draft.includesBody)
  useEffect(() => {
    const node = dialog.current
    const previous = document.activeElement
    if (node && !node.open) node.showModal()
    recipientRef.current?.focus()
    return () => { if (node?.open) node.close(); if (previous?.isConnected) previous.focus() }
  }, [])
  async function copyMessage() {
    try { await navigator.clipboard.writeText(message); setNotice('Message copied. Paste it into your email draft if needed.') }
    catch { setNotice('Clipboard unavailable. Select and copy the message manually.') }
  }
  function prepareDraft(provider) {
    const draft = drafts[provider]
    if (!draft) return false
    const copyResult = copyLongDraft(draft, message, navigator.clipboard)
    const web = provider !== 'default'
    const help = web ? ' If a new tab does not open, right-click the email link and open it in a new tab.' : ''
    setNotice(draft.includesBody ? 'Review the message in your chosen email app and press Send there.' + help : 'Copying the complete message for your email draft…')
    if (!draft.includesBody) copyResult.then(status => setNotice(status === 'copied'
      ? 'Full message copied automatically. Paste (Ctrl+V) into your email draft, then review and send.' + help
      : 'Automatic copying was blocked. Use Copy message or select and copy the message manually.' + help))
    return true
  }
  function openDefaultDraft() {
    if (!prepareDraft('default')) return
    try { window.location.href = drafts.default.href }
    catch { setNotice('Could not open your default email app. Use Copy message and open your mail app manually.') }
  }
  function webmailLink(provider, label, className) {
    const draft = drafts[provider]
    if (!draft) return <button type="button" className={className} disabled><Icon name="mail" size={17} /> {label}</button>
    // Native user-activated links avoid scripted popup restrictions. Never cancel navigation.
    return <a className={className} href={draft.href} target="_blank" rel="noopener noreferrer" style={{textDecoration:'none'}} onClick={() => prepareDraft(provider)}><Icon name="mail" size={17} /> {label}</a>
  }

  return (
    <dialog ref={dialog} className="br-team-dialog" style={{width:'min(660px, calc(100vw - 32px))'}} aria-labelledby={`${id}-title`} onCancel={event => { event.preventDefault(); onClose() }}>
      <div className="br-dialog-heading">
        <div><p className="br-kicker">SHARE PROJECT BRIEF</p><h2 id={`${id}-title`}>Email brief</h2></div>
        <button type="button" className="br-dialog-close" aria-label="Close email draft" onClick={onClose}><Icon name="close" size={19} /></button>
      </div>
      <p className="br-muted">Open Gmail, Outlook or your default mail app. Short messages are prefilled. Longer messages are copied automatically; paste the full message with Ctrl+V (or Paste on mobile). BriefReady never sends mail automatically.</p>
      <form onSubmit={event => { event.preventDefault() }} style={{display:'grid',gap:12,marginTop:16}}>
        <label htmlFor={`${id}-to`}>Recipient email</label>
        <input ref={recipientRef} id={`${id}-to`} className={INPUT} type="email" autoComplete="email" required maxLength={254} placeholder="client@example.com" value={recipient} onChange={e => {setRecipient(e.target.value);setNotice('')}} aria-invalid={recipient.length > 0 && !validRecipient(recipient)} />
        <label htmlFor={`${id}-subject`}>Subject</label>
        <input id={`${id}-subject`} className={INPUT} required maxLength={180} value={subject} onChange={e => {setSubject(e.target.value);setNotice('')}} />
        <label htmlFor={`${id}-body`}>Message (editable)</label>
        <textarea id={`${id}-body`} className={INPUT} rows={7} required value={message} onChange={e => {setMessage(e.target.value);setNotice('')}} style={{resize:'vertical',minHeight:140,maxHeight:'40vh'}} />
        <p className="br-muted">Only share project details with authorized recipients. The message contains your editable brief; no PDF is attached.</p>
        {longMessage && <p className="br-warning">Long brief: when needed, BriefReady automatically copies the complete message and opens the draft with recipient and subject. Paste it there using Ctrl+V. No text is silently truncated.</p>}
        <div className="br-actions" style={{flexWrap:'wrap'}}>
          <button type="button" className={SECONDARY} onClick={copyMessage} disabled={!message.trim()}><Icon name="copy" size={16} /> Copy message</button>
          <button type="button" className={SECONDARY} onClick={async()=>{try{await navigator.clipboard.writeText(createBriefEmailMessage(brief, stale || sessionIssue));setNotice('Full brief copied.')}catch{setNotice('Clipboard unavailable. Copy the brief from Project Brief.')}}}><Icon name="copy" size={16}/> Copy full brief</button>
          {webmailLink('gmail', 'Open Gmail', BUTTON)}
          {webmailLink('outlook', 'Open Outlook', SECONDARY)}
          <button type="button" className={SECONDARY} disabled={!validDraft} onClick={openDefaultDraft}><Icon name="mail" size={17} /> Open default email app</button>
          <button type="button" className={SECONDARY} onClick={onClose}>Cancel</button>
        </div>
        {notice && <p role="status" aria-live="polite" className="br-muted">{notice}</p>}
      </form>
    </dialog>
  )
}

function WorkspaceLogin({mode, onMode, onClose, onSuccess}) {
  const dialog=useRef(null),googleButton=useRef(null),inFlight=useRef(false)
  const [error,setError]=useState(''),[googleError,setGoogleError]=useState(''),[pending,setPending]=useState(false)
  const [show,setShow]=useState(false)
  const [fields,setFields]=useState({first_name:'',last_name:'',phone:'',email:'',password:'',confirm_password:''})
  const signup=mode==='signup'
  function field(key,value){setFields(prev=>({...prev,[key]:value}));setError('')}
  function switchMode(next){setError('');setFields(prev=>({...prev,password:'',confirm_password:''}));onMode(next)}
  useEffect(()=>{const el=dialog.current;const prev=document.activeElement;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();if(prev?.isConnected)prev.focus()}},[])
  async function enter(kind, credential) {
    if(inFlight.current)return
    inFlight.current=true;setPending(true);setError('')
    try {onSuccess(await loginWorkspace(kind,credential))}
    catch(e){setError(e.message||'Unable to sign in. Try again.');setPending(false);inFlight.current=false}
  }
  useEffect(()=>{
    setGoogleError('')
    if(!GOOGLE_CLIENT_ID){setGoogleError('Google sign-in is not configured. Email and demo access remain available.');return}
    return mountGoogleButton(googleButton.current,credential=>enter('google',credential),setGoogleError,mode)
  },[mode])
  function submit(e){e.preventDefault();if(signup&&fields.password!==fields.confirm_password){setError('Passwords do not match.');return}void enter(signup?'signup':'login',signup?fields:{email:fields.email,password:fields.password})}
  return <dialog ref={dialog} className="br-team-dialog br-auth-dialog" aria-labelledby="br-auth-title" onCancel={e=>{e.preventDefault();if(!pending)onClose()}}>
    <div className="br-dialog-heading"><div><span className="br-login-emblem"><Icon name="layers" size={25}/></span><p className="br-kicker">BRIEFREADY WORKSPACE</p><h2 id="br-auth-title">{signup?'Create your account':'Welcome back'}</h2></div><button type="button" className="br-dialog-close" disabled={pending} onClick={onClose} aria-label="Close sign-in"><Icon name="close" size={19}/></button></div>
    <p className="br-muted">{signup?'Create an account to analyse your own projects.':'Sign in to your BriefReady workspace.'}</p>
    <form className="br-account-form" onSubmit={submit}>
      <fieldset disabled={pending} className="br-account-fields">
        {signup&&<><div className="br-account-names"><label>First / given name<input className={INPUT} required maxLength={60} autoComplete="given-name" value={fields.first_name} onChange={e=>field('first_name',e.target.value)}/></label><label>Last name<input className={INPUT} required maxLength={60} autoComplete="family-name" value={fields.last_name} onChange={e=>field('last_name',e.target.value)}/></label></div><label>Phone number (optional)<input className={INPUT} type="tel" autoComplete="tel" maxLength={32} value={fields.phone} onChange={e=>field('phone',e.target.value)}/></label></>}
        <label>Email address<input className={INPUT} type="email" required maxLength={254} autoComplete="email" value={fields.email} onChange={e=>field('email',e.target.value)}/></label>
        <label>Password<input className={INPUT} type={show?'text':'password'} required minLength={signup?12:1} maxLength={128} autoComplete={signup?'new-password':'current-password'} value={fields.password} onChange={e=>field('password',e.target.value)}/></label>
        {signup&&<><p className="br-muted">Use at least 12 characters.</p><label>Confirm password<input className={INPUT} type={show?'text':'password'} required minLength={12} maxLength={128} autoComplete="new-password" value={fields.confirm_password} onChange={e=>field('confirm_password',e.target.value)}/></label></>}
        <label className="br-account-check"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Show password</label>
        {signup&&<p className="br-muted">Email and phone are not verified. Password recovery is not available yet. Google and password accounts are separate.</p>}
        <button type="submit" className={BUTTON}>{signup?'Create account':'Log in'}</button>
      </fieldset>
    </form>
    <p className="br-account-switch">{signup?'Already have an account?':'Don’t have an account?'} <button type="button" className="br-account-link" disabled={pending} onClick={()=>switchMode(signup?'login':'signup')}>{signup?'Log in':'Create account'}</button></p>
    <div className="br-account-or"><span>or continue with Google</span></div>
    <div className="br-google-button" ref={googleButton} aria-busy={pending}/>
    {googleError&&<p className="br-muted">{googleError}</p>}
    {pending&&<p role="status" className="br-muted">Starting your workspace…</p>}
    {error&&<p role="alert" className="br-warning">{error}</p>}
    <section className="br-auth-demo"><strong>Judge / demo access</strong><p className="br-muted">Try built-in samples in an isolated temporary workspace. No shared credentials needed.</p><button type="button" className={SECONDARY} disabled={pending} onClick={()=>enter('demo')}>Continue with demo <Icon name="arrow" size={16}/></button></section>
  </dialog>
}

function ConfirmationDialog({request, onResolve}) {
  const ref = useRef(null)
  useEffect(() => {
    const element = ref.current
    if (element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  return <dialog ref={ref} className="br-team-dialog br-confirm-dialog" aria-labelledby="br-confirm-title" aria-describedby="br-confirm-message" onCancel={e=>{e.preventDefault();onResolve(false)}}>
    <div className="br-confirm-icon"><Icon name={request.danger?'alert':'document'} size={24}/></div>
    <h2 id="br-confirm-title">{request.title}</h2>
    <p id="br-confirm-message">{request.message}</p>
    <div className="br-confirm-actions"><button type="button" className={SECONDARY} autoFocus onClick={()=>onResolve(false)}>Cancel</button><button type="button" className={request.danger?'br-confirm-danger':BUTTON} onClick={()=>onResolve(true)}>{request.accept}</button></div>
  </dialog>
}

function App({account, onAccount, onLogout}) {
  const [authMode,setAuthMode] = useState(null)
  const [authBusy,setAuthBusy] = useState(false)
  const [profileOpen,setProfileOpen] = useState(false)
  const profileRef = useRef(null)
  const navigationGuard = useRef(null)
  const [confirmation,setConfirmation] = useState(null)
  const confirmResolver = useRef(null)
  function askConfirmation(message) {
    if (confirmResolver.current) return Promise.resolve(false)
    return new Promise(resolve=>{confirmResolver.current=resolve;setConfirmation(confirmationDetails(message))})
  }
  function resolveConfirmation(value) {
    const resolve=confirmResolver.current;confirmResolver.current=null;setConfirmation(null);resolve?.(value)
  }
  useEffect(()=>()=>{confirmResolver.current?.(false);confirmResolver.current=null},[])
  const demo = account?.kind === 'demo'
  function openAuth(mode='login') { if(authBusy)return; setTour(null); setAuthMode(mode) }
  async function startDemo() {
    if(authBusy)return
    setAuthBusy(true);setTour(null)
    try{onAccount(await loginWorkspace('demo'))}catch(error){notify(error.message||'Demo unavailable.','error')}finally{setAuthBusy(false)}
  }
  async function leaveAccount(){
    if(busy || authBusy || requestInFlight.current)return false
    const message = exitConfirmation(account, Boolean(result))
    if(message && !await askConfirmation(message))return false
    setAuthBusy(true)
    setProfileOpen(false)
    settingsDialog.current?.close()
    clearRecovery(recoveryStores)
    await onLogout()
    return true
  }


  // Navigation and theme

  const [recoveryStores] = useState(() => scopedStores(account))
  const [restored] = useState(() => readRecovery(recoveryStores, validateReport))
  const saved = restored.state
  const [recoveryMode, setRecoveryMode] = useState(restored.mode)
  const [recoveryError, setRecoveryError] = useState(false)
  const recoveryChecked = useRef(false)
  const [route, setRoute] = useState(() => initialWorkspaceRoute(account, window.location.hash, saved, WORKSPACE_ROUTES))
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  const [tourPreferences, setTourPreferences] = useState(readTourPreferences)
  const [tour, setTour] = useState(null)
  const replayButton = useRef(null)
  const previousFocus = useRef(null)
  const tourOrigin = useRef(null)
  const tourSidebarOrigin = useRef(true)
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

  const [requestText, setRequestText] = useState(saved?.requestText ?? (demo ? SAMPLES.Restaurant : ''))
  const [sampleName, setSampleName] = useState(saved?.sampleName ?? (demo ? 'Restaurant' : ''))
  const [manualMode, setManualMode] = useState(() => initialManualMode(saved))

  const [result, setResult] = useState(saved?.result ?? null)
  const [reportCapturedAt, setReportCapturedAt] = useState(saved?.reportCapturedAt ?? '')
  const [loading, setLoading] = useState('')
  const [sessionState, setSessionState] = useState(saved?.result ? 'uncertain' : 'active')
  const requestInFlight = useRef(false)

  // Notification state

  const [toast, setToast] = useState(null)

  // EvidenceGuard state

  const [filter, setFilter] = useState('All')
  const [selectedId, setSelectedId] = useState(saved?.selectedId ?? null)

  // ClarifyLoop state

  const [questionId, setQuestionId] = useState(saved?.questionId ?? '')
  const [answer, setAnswer] = useState(saved?.answer ?? '')
  const [approved, setApproved] = useState(false)
  const [answerReview, setAnswerReview] = useState(null)
  const [suggestions, setSuggestions] = useState(null)
  const [suggestionError, setSuggestionError] = useState('')

  // Project output state

  const [brief, setBrief] = useState(saved?.brief ?? '')
  const [briefStale, setBriefStale] = useState(saved?.briefStale ?? false)
  const [emailOpen, setEmailOpen] = useState(false)
  useEffect(() => { setEmailOpen(false) }, [route, result?.session_id])
  const [checkedTasks, setCheckedTasks] = useState(saved?.checkedTasks ?? {})


  // =====================================================
  // EFFECTS
  // =====================================================

  // Browser navigation

  useEffect(() => {
    function handleNavigation(event) {
      navigationGuard.current?.(event)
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


  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    const update = () => { setIsMobile(mq.matches); setMobileMenuOpen(false) }
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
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


  // Only browser-local drafts are restored. The server is authoritative.
  useEffect(() => {
    if (recoveryChecked.current) return
    recoveryChecked.current = true
    if (window.location.hash !== `#${route}`) window.history.replaceState(null, '', `#${route}`)
    if (!saved) return
    if (saved.result) void handleCheckSession()
    else notify('Your previous request draft was restored.')
  }, [])

  useEffect(() => {
    if (recoveryMode === 'off') return
    const ok = saveRecovery(recoveryStores, recoveryMode, {result, requestText, sampleName, manualMode, reportCapturedAt, brief, briefStale, checkedTasks, selectedId, questionId, answer, route})
    setRecoveryError(!ok)
  }, [recoveryMode, recoveryStores, result, requestText, sampleName, manualMode, reportCapturedAt, brief, briefStale, checkedTasks, selectedId, questionId, answer, route])

  useEffect(() => {
    if ((!result && !requestText.trim()) || (recoveryMode !== 'off' && !recoveryError && !loading)) return
    function protectWork(event) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', protectWork)
    return () => window.removeEventListener('beforeunload', protectWork)
  }, [result, requestText, recoveryMode, recoveryError, loading])

  // Automatically dismiss notifications

  useEffect(() => {
    if (!toast) return

    const duration =
      toast.type !== 'success'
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

  const busy = Boolean(loading) || authBusy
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
    !account ? 'home' :
    !result && TABS.some(([id]) => id === route)
      ? 'workspace'
      : route

  navigationGuard.current = event => {
    const decision = hashNavigation({
      account, currentRoute: route, currentHash: window.location.hash,
      newHash: new URL(event.newURL).hash, oldHash: new URL(event.oldURL).hash,
      workspaceRoutes: WORKSPACE_ROUTES,
    })
    if (decision.action === 'ignore') return
    if (decision.action === 'restore' || decision.action === 'exit') {
      window.history.replaceState(null, '', `#${decision.route}`)
      if (decision.action === 'exit') void leaveAccount()
      return
    }
    settingsDialog.current?.close()
    setMobileMenuOpen(false)
    setRoute(decision.route)
  }
  useEffect(()=>{
    if(!profileOpen)return
    function outside(e){if(!profileRef.current?.contains(e.target))setProfileOpen(false)}
    function escape(e){if(e.key==='Escape'){setProfileOpen(false);profileRef.current?.querySelector('button')?.focus()}}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[profileOpen])
  useEffect(()=>{setProfileOpen(false)},[route])

  const isHome = page === 'home'

  const isDashboard =
    Boolean(result) &&
    TABS.some(([id]) => id === page)

  const tourGroup = isDashboard ? 'dashboard' : isHome ? 'home' : 'workspace'
  const tourSteps = tour ? TOURS[tour.group] : []
  const tourStep = tour ? tourSteps[tour.index] : null

  // Show each contextual tour once; replay ignores the saved opt-out.
  useEffect(() => {
    if (busy || authMode || authBusy || tour || tourPreferences.disabled || tourPreferences[tourGroup]) return
    const timer = window.setTimeout(() => {
      if (settingsDialog.current?.open || requestInFlight.current) return
      previousFocus.current = document.activeElement
      tourOrigin.current = page
      tourSidebarOrigin.current = sidebarOpen
      setTour({group:tourGroup,index:0})
    }, 450)
    return () => window.clearTimeout(timer)
  }, [busy, authMode, authBusy, tour, tourGroup, tourPreferences, page, sidebarOpen])

  useEffect(() => {
    if (!tourStep?.page || !result) return
    setSidebarOpen(true)
    if (page !== tourStep.page) {
      window.history.replaceState(null, '', `#${tourStep.page}`)
      setMobileMenuOpen(false)
      setRoute(tourStep.page)
    }
  }, [tourStep, page, result])

  function replayWalkthrough() {
    if (busy) return
    settingsDialog.current?.close()
    previousFocus.current = replayButton.current || document.activeElement
    tourOrigin.current = page
    tourSidebarOrigin.current = sidebarOpen
    setTour({group:tourGroup,index:0})
  }

  function dismissWalkthrough(action) {
    const next = {...tourPreferences, [tour.group]:true, ...(action === 'never' ? {disabled:true} : {})}
    setTourPreferences(next)
    try { localStorage.setItem(TOUR_KEY, JSON.stringify(next)) } catch { /* session only */ }
    const origin = tourOrigin.current
    setTour(null)
    if (tour.group === 'dashboard') setSidebarOpen(tourSidebarOrigin.current)
    if (tour.group === 'dashboard' && result && TABS.some(([id]) => id === origin) && page !== origin) {
      window.history.replaceState(null, '', `#${origin}`)
      setRoute(origin)
    }
    requestAnimationFrame(() => {
      const target = previousFocus.current
      if (target?.isConnected && target.getClientRects().length) target.focus({preventScroll:true})
      else replayButton.current?.focus({preventScroll:true})
    })
  }

  const selectedRequirement =
    report?.requirements.find(item => item.id === selectedId) ||
    (page === 'evidence' ? (report?.requirements.find(item => item.evidence) || report?.requirements[0]) : undefined)

  function inspectRequirement(id) {
    const item = report?.requirements.find(requirement => requirement.id === id)
    if (!item) return
    setSelectedId(id)
    // Keep the inspected row visible when jumping from the navigator.
    if (filter !== 'All' && filter !== item.status) setFilter('All')
  }

  const currentReview = answerReview?.sessionId === result?.session_id && answerReview?.report === report && answerReview?.questionId === questionId && answerReview?.answer === answer ? answerReview.data : null

  const selectedQuestion =
    report?.questions.find(
      (question) => question.id === questionId
    )

  // Clarification progress is based on approved answers, not requirement scores.
  const pendingQuestions = report?.questions || []
  const clarifyQueueRef = useRef(null)

  // Select the first displayed pending question when opening ClarifyLoop or
  // when an update removes the selected question. Never overwrite a valid
  // selection (including a restored draft), approve anything, or call AI here.
  useEffect(() => {
    if (page !== 'clarify' || busy || selectedQuestion || !pendingQuestions.length) return
    const first = pendingQuestions[0]
    resetClarification()
    setQuestionId(first.id)
    setSelectedId(first.requirement_id)
  }, [page, busy, selectedQuestion, pendingQuestions])

  // Keep the selected row in view within the question list, without scrolling
  // the full page or moving keyboard focus away from the answer form.
  useEffect(() => {
    if (page !== 'clarify' || !selectedQuestion) return
    const queue = clarifyQueueRef.current
    const row = queue?.querySelector('[aria-pressed="true"]')
    if (!row) return
    const bounds = queue.getBoundingClientRect()
    const item = row.getBoundingClientRect()
    if (item.top < bounds.top) queue.scrollTop += item.top - bounds.top - 4
    else if (item.bottom > bounds.bottom) queue.scrollTop += item.bottom - bounds.bottom + 4
  }, [page, selectedQuestion])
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

  function changeRecoveryMode(mode) {
    if (busy || requestInFlight.current || mode === recoveryMode || mode === "device") return
    const ok = chooseRecoveryMode(recoveryStores, mode)
    setRecoveryMode(mode)
    setRecoveryError(!ok)
    if (!ok) notify('Browser storage could not be updated. Export your work before leaving.', 'error')
    else notify(mode === 'off' ? 'Project recovery disabled.' : 'Project recovery preference updated.')
  }

  function recoveryControls() {
    return <div className="br-settings-row"><div><h3>Project recovery</h3><p className="br-muted">{recoveryMode === 'off' ? 'Project content stays in memory only.' : recoveryMode === 'tab' ? 'Restore your project after refresh in this tab.' : 'Restore in the current signed-in tab only.'} Local snapshots are not encrypted and are restored only in the current signed-in tab while authentication remains valid. Export before signing out or restarting the backend. Use a trusted device only.</p>{recoveryError && <p role="alert" className="br-muted">Recovery storage is unavailable or full. Export your work before leaving.</p>}</div><select className={INPUT} aria-label="Project recovery mode" value={recoveryMode} disabled={busy} onChange={e=>changeRecoveryMode(e.target.value)}><option value="tab">Restore after refresh</option><option value="off">Do not save project</option></select></div>
  }

  function notify(text, type = 'success') {
    setToast({ text, type })
  }


  function navigate(nextPage) {
    if (!account && nextPage !== 'home') { openAuth('login'); return }
    // Returning home signs out only after explicit confirmation.
    if (account && nextPage === 'home' && page !== 'home') { void leaveAccount(); return }

    const dashboardPage = TABS.some(
      ([id]) => id === nextPage
    )

    const target =
      dashboardPage && !result
        ? 'workspace'
        : nextPage

    setMobileMenuOpen(false)
    window.location.assign(`#${target}`)
    setRoute(target)
  }


  async function handleTryExample() {
    if (busy || requestInFlight.current) return
    if (!account) { void startDemo(); return }
    if (requestText.trim() && requestText !== SAMPLES.Restaurant && !await askConfirmation(
      'Replace your current request text with the restaurant example? Your existing analysis is kept until you start a new one.'
    )) return
    setSampleName('Restaurant')
    setRequestText(SAMPLES.Restaurant)
    setManualMode(false)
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
    setAnswerReview(null)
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
    if (!clearRecovery(recoveryStores)) setRecoveryError(true)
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
  async function handleClearProject() {
    if (busy || requestInFlight.current) return

    if (
      (result || requestText.trim()) &&
      !await askConfirmation(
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
  async function handleReturnToWorkspace() {
    if (busy || requestInFlight.current) return
    if ((result || requestText.trim()) && !await askConfirmation(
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
    if (!account) { openAuth('login'); return }

    if (requestText.trim().length < 10) {
      notify(
        'Enter at least 10 characters.',
        'error'
      )
      return
    }

    if (
      result &&
      !await askConfirmation(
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
      notify(data.mode === 'Manual' && !manualMode ? 'AI unavailable. Rule-only report ready for human review.' : 'Project analysis completed.', data.mode === 'Manual' && !manualMode ? 'warning' : 'success')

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

  async function handleReviewAnswer() {
    if (busy || requestInFlight.current || sessionBlocked || !result || !selectedQuestion || !answer.trim() || hasPlaceholder) return
    requestInFlight.current = true
    setLoading('Checking client answer')
    setAnswerReview(null)
    setApproved(false)
    try {
      const data = await reviewClarification(result.session_id, questionId, answer)
      setAnswerReview({sessionId: result.session_id, report, questionId, answer, data})
    } catch (err) {
      if (err.code === 'SESSION_UNAVAILABLE') setSessionState('expired')
      notify(formatClarificationWarning(err.message || 'Answer check failed.'), 'error')
    } finally {
      requestInFlight.current = false
      setLoading('')
    }
  }

  async function handleBatchApproval(answers) {
    if (busy || requestInFlight.current || sessionBlocked || !result) return false
    requestInFlight.current = true
    setLoading('Updating coordinated answers')
    setToast(null)
    try {
      const data = await clarifyBatch(result.session_id, answers)
      updateReport(data)
      notify(`${answers.length} clarifications approved together.`)
      return true
    } catch (err) {
      recordWriteFailure(err)
      throw err
    } finally {
      requestInFlight.current = false
      setLoading('')
    }
  }

  async function handleClarification(advance = false) {
    if (
      busy || requestInFlight.current || sessionBlocked ||
      !result ||
      !selectedQuestion ||
      !answer.trim() ||
      hasPlaceholder ||
      currentReview?.status === 'blocked' ||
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
        formatClarificationWarning(err.message || 'Clarification failed.'),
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

  async function selectQuestion(question) {
    if (busy) return

    if (question.id === questionId) {
      if (page !== 'clarify') navigate('clarify')
      return
    }

    if (answer.trim() && !await askConfirmation(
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
              <button type="button" className="br-menu-trigger"
                aria-label={(isMobile ? mobileMenuOpen : sidebarOpen) ? 'Hide workspace menu' : 'Show workspace menu'}
                title={(isMobile ? mobileMenuOpen : sidebarOpen) ? 'Hide workspace menu' : 'Show workspace menu'}
                aria-expanded={isMobile ? mobileMenuOpen : sidebarOpen} aria-controls="br-workspace-menu"
                disabled={busy} onClick={() => isMobile ? setMobileMenuOpen(v => !v) : setSidebarOpen(v => !v)}>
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
            <div className="br-auth-header">
              {account ? <div className="br-profile" ref={profileRef}><button type="button" className="br-profile-button" aria-label="Show profile" aria-expanded={profileOpen} onClick={()=>setProfileOpen(v=>!v)}><Icon name="user" size={22}/></button>{profileOpen&&<div className="br-profile-popover"><strong>{demo?'Demo workspace':account.name}</strong>{account.email&&<span>{account.email}</span>}<small>{demo?'Isolated demo':account.kind==='google'?'Google account':'Email account · address not verified'}</small></div>}</div> : <><button className={SECONDARY} disabled={authBusy} onClick={()=>openAuth('login')}>Log in</button><button className={BUTTON} disabled={authBusy} onClick={()=>openAuth('signup')}>Sign up</button></>}
            </div>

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
              {isHome && <span className="br-home-control-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>}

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
              {isHome && <span className="br-home-control-label">Settings</span>}
            </button>

            <span className="br-replay-anchor">
              <button ref={replayButton} type="button" className="br-theme-toggle br-replay-button" data-tour="replay"
                aria-label="Replay walkthrough" aria-describedby="br-replay-tooltip" disabled={busy} onClick={replayWalkthrough}>
                <Icon name="flag" size={19} />
              </button>
              <span id="br-replay-tooltip" role="tooltip" className="br-replay-tooltip">Replay walkthrough</span>
            </span>
            <TeamPopover iconOnly buttonClass="br-tt-button" />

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
        {account&&<div className="br-settings-row"><div><h3>Account</h3><p className="br-muted">{demo?'Demo workspace':account.name}</p></div><button type="button" className="br-secondary br-settings-danger" disabled={busy} onClick={leaveAccount}>{demo?'Exit demo':'Log out'}</button></div>}
        {recoveryControls()}
        {result && <div className="br-settings-row">
          <div><h3>Project settings</h3><p className="br-muted">Manage the current session, exports and project data.</p></div>
          <button type="button" className={SECONDARY} disabled={busy} onClick={() => { settingsDialog.current?.close(); navigate('settings') }}>Open project settings <Icon name="arrow" size={16} /></button>
        </div>}
        <div className="br-settings-row"><div><h3>Guided walkthrough</h3><p className="br-muted">Replay the tutorial at any time.</p></div><button type="button" className={SECONDARY} disabled={busy} onClick={replayWalkthrough}><Icon name="flag" size={16} /> Replay walkthrough</button></div>
        <div className="br-settings-row"><div><h3>Help &amp; privacy</h3><p className="br-muted">Enter a request, inspect the evidence, clarify decisions and export your reviewed brief. AI mode sends relevant text to external providers; do not enter confidential information. Server sessions are temporary; browser recovery follows your selected setting.</p></div></div>
        <div className="br-settings-row"><div><h3>About BriefReady</h3><p className="br-muted">Built by Team TechTitans for TryHackingMe Hackathon 2026.</p></div></div>
      </dialog>

      {/* =========================================
          AUTO-DISMISSING NOTIFICATIONS
      ========================================= */}

      {recoveryError && <div role="alert" className="br-warning">Local recovery could not save or clear data. Check your browser storage settings and export your work before leaving.</div>}

      {toast && (

        <div className="br-toast-area">

          <div
            className={`br-toast ${
              toast.type === 'error'
                ? 'br-toast-error'
                : toast.type === 'warning' ? 'br-toast-warning' : ''
            }`}
            role={
              toast.type === 'error'
                ? 'alert'
                : 'status'
            }
          >

            <Icon
              name={
                toast.type !== 'success'
                  ? 'alert'
                  : 'check'
              }
              size={19}
            />

            <span><strong className="br-toast-title">{toast.type==='error'?'Something needs attention':toast.type==='warning'?'Review needed':'Done'}</strong>{toast.text}</span>

            <button
              type="button"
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
          <div className="br-home-intro">
          <section className="br-hero br-hero-story" aria-labelledby="br-home-title">
            {/* Decorative, illustrative sample only; never reads live project data. */}
            <div className="br-hero-story-side br-hero-story-before" aria-hidden="true">
              <div className="br-story-orbit" />
              <div className="br-story-card br-story-message">
                <div className="br-story-card-heading"><span className="br-story-icon"><Icon name="message" size={19} /></span><strong>Client message</strong></div>
                <p>Build a modern restaurant website. Customers should view the menu and book tables.</p>
              </div>
              <div className="br-story-card br-story-missing">
                <strong>Missing details</strong><p>Budget? Launch date?</p>
              </div>
              <div className="br-story-card br-story-unclear">
                <strong>What does “modern” mean?</strong><span className="br-story-status">Needs clarification</span>
              </div>
              <span className="br-story-link"><svg viewBox="0 0 46 24" fill="none"><path d="M3 12h36" stroke="currentColor" strokeWidth="1.7" strokeDasharray="4 4"/><path d="m34 6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
              <div className="br-story-label">Unclear requirements</div>
            </div>
            <div className="br-hero-content">
              <p className="br-eyebrow"><Icon name="sparkles" size={15} /> AI-POWERED REQUIREMENTS INTELLIGENCE</p>
              <h1 id="br-home-title">Turn unclear requests into <span>clear project briefs.</span></h1>
              <p className="br-hero-description">
                Extract requirements, verify supporting evidence and resolve missing decisions before development begins.
              </p>
              <div className="br-hero-actions">
                <button className="br-hero-button" disabled={busy} onClick={() => navigate('workspace')}>
                  Start analysing <Icon name="arrow" />
                </button>
                <button type="button" className="br-home-secondary" disabled={busy} onClick={handleTryExample}>
                  Try an example <Icon name="arrow" size={17} />
                </button>
              </div>
              <p className="br-home-action-hint">Explore a sample or start your own project. AI runs only when you request analysis.</p>
              <div className="br-guest-access"><Icon name="shield" size={21}/><div><strong>Judge / demo access</strong><p>Click <strong>Try an example</strong> to test BriefReady without signing in. No demo credentials required.</p></div></div>
              <div className="br-home-note br-home-trust" aria-label="BriefReady capabilities">
                <span><Icon name="shield" size={20} /> <span><strong>Evidence-linked</strong><small>Trace requirements to their source</small></span></span>
                <span><Icon name="users" size={20} /> <span><strong>Human approval</strong><small>Keep client decisions in control</small></span></span>
                <span><Icon name="download" size={20} /> <span><strong>Export-ready</strong><small>PDF, Markdown and text</small></span></span>
              </div>
            </div>
            <div className="br-hero-story-side br-hero-story-after" aria-hidden="true">
              <div className="br-story-orbit" />
              <span className="br-story-link"><svg viewBox="0 0 46 24" fill="none"><path d="M3 12h36" stroke="currentColor" strokeWidth="1.7" strokeDasharray="4 4"/><path d="m34 6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
              <div className="br-story-card br-story-brief">
                <div className="br-story-card-heading"><span className="br-story-icon"><Icon name="document" size={23} /></span><div><strong>Project brief</strong><small>Illustrative scope</small></div></div>
                <div className="br-story-verified">
                  {['Restaurant website','Menu viewing','Table booking'].map((item,index) => <div className="br-story-check" key={item} style={{'--story-check-delay': `${index * 180}ms`}}><span><Icon name="check" size={14} /></span>{item}</div>)}
                </div>
                <div className="br-story-open"><strong>Decisions identified</strong><small>Budget and design still open</small></div>
                <div className="br-story-export"><Icon name="download" size={16} /> Ready for review</div>
              </div>
              <div className="br-story-label">Structured project brief</div>
            </div>
          </section>

          </div>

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
            <HomeAnimatedWorkflow />
          </section>

          <section className="br-home-cta" aria-labelledby="br-home-cta-title">
            <div><p className="br-home-section-kicker">READY TO GET STARTED?</p><h2 id="br-home-cta-title">Build with a clearer brief.</h2><p>Sign in to analyse your own request, or try an example without an account.</p></div>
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
              {demo ? 'Demo mode: choose a built-in sample. Sign in separately to analyse your own request.' : 'Paste your client’s project request. BriefReady will help you clarify the details.'}
            </p>

          </div>


          {analysing && (
            <section ref={analysisProgressPanel} className={`${PANEL} br-analysis-progress${analysisComplete ? ' br-analysis-complete' : ''}`} role="status" aria-live="polite" aria-atomic="true">
              <div className="br-analysis-progress-icon">{analysisComplete ? <Icon name="check" size={25} /> : <Spinner />}</div>
              <div>
                <h2>{analysisComplete ? 'Analysis complete' : manualMode ? 'Reviewing your request' : 'Analysing your project'}</h2>
                <p className="br-muted">{analysisComplete ? (result?.mode === 'Manual' ? 'Rule-only report ready. Human review is required.' : 'Your analysis report is ready for human review.') : manualMode ? 'Running rule-based analysis.' : 'Waiting for AI extraction and requirement checks. Provider response times may vary.'}</p>
                <div className={`br-analysis-track ${analysisComplete?'is-complete':''}`} aria-hidden="true"><span/></div>
                <div className="br-analysis-stage"><Icon name="check" size={17} /> Request submitted from this browser</div>
                <div className="br-analysis-stage">{analysisComplete ? <><Icon name="check" size={17} /> Analysis report received</> : <><Spinner /> Waiting for extraction, evidence checks and scope analysis</>}</div>
                <div className={`br-analysis-stage${analysisComplete ? '' : ' br-stage-pending'}`}>{analysisComplete ? <><Icon name="check" size={17} /> Dashboard ready — opening now</> : <><span className="br-stage-dot" /> Dashboard opens after a successful response</>}</div>
              </div>
            </section>
          )}

          <section className={PANEL} aria-busy={analysing}>

            <Heading title={sampleName ? 'Client project request — sample' : 'Client project request'} description={demo ? 'Demo mode: choose a sample below and analyse it as provided.' : sampleName ? `Exploring the ${sampleName} sample. Edit the request to make it your own, or analyse it as provided.` : 'Paste your own client request, meeting notes or messages.'}>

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
                  Load sample brief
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
              readOnly={demo}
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
                data-tour="analyse"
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
            Do not enter confidential or personal information. Project drafts are saved in this tab by default for refresh recovery. Change this in Settings.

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

        <main className={`br-dashboard br-dashboard-layout br-round3-layout ${sidebarOpen ? '' : 'br-sidebar-collapsed'} ${mobileMenuOpen ? 'br-mobile-menu-open' : ''}`}>
          <aside id="br-workspace-menu" className="br-sidebar br-workspace-sidebar" aria-label="Project workspace menu">
            <div className="br-sidebar-identity"><span className="br-sidebar-emblem"><Icon name="layers" size={22} /></span><div><strong>Workspace</strong><small>REQUIREMENTS INTELLIGENCE</small></div></div>
            <div className="br-sidebar-section-label">PROJECT MODULES</div>
            <nav className="br-sidebar-nav" aria-label="Dashboard navigation">
              {TABS.map(([id, label]) => (
                <div key={id} className="br-nav-group">{id==='settings'&&<div className="br-sidebar-section-label br-preferences-label">PREFERENCES</div>}<button type="button" key={id} data-tour={id} className={`br-sidebar-link ${page === id ? 'active' : ''} ${id === 'settings' ? 'br-sidebar-settings' : ''}`} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}>
                  <Icon name={NAV_ICONS[id]} size={19} /><span>{label}</span>
                  {id === 'clarify' && report.questions.length > 0 && <span className="br-tab-count">{report.questions.length}</span>}
                </button></div>
              ))}
            </nav>
            <div className="br-sidebar-bottom">
              <div className="br-sidebar-session"><Icon name="lock" size={16} /><div><strong>{demo?'Demo workspace':'Personal workspace'}</strong><small>{recoveryMode === 'off' ? 'Export before leaving' : recoveryMode === 'device' ? 'Device recovery enabled' : 'Tab recovery enabled'}</small></div></div>
              <button type="button" className="br-sidebar-hide" onClick={() => isMobile ? setMobileMenuOpen(false) : setSidebarOpen(false)}><Icon name="menu" size={18} /> Hide menu</button>
            </div>
          </aside>
          <div className="br-dashboard-content">


          {/* Dashboard header */}

          <div className={`br-dashboard-heading ${page === 'overview' ? 'br-overview-banner' : ''}`} data-tour="project-heading">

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
                  icon="check"
                  description="Supported or approved"
                />

                <Metric
                  label="Unclear"
                  value={report.unclear_count}
                  color="amber"
                  icon="message"
                  description="Needs client clarification"
                />

                <Metric
                  label="Missing"
                  value={report.missing_count}
                  color="red"
                  icon="alert"
                  description="Decision not supplied"
                />

                <Metric
                  label="Completeness"
                  value={`${report.completeness_score}%`}
                  color="indigo"
                  icon="dashboard"
                  description="Confirmed / tracked requirements"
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

              <EvidenceDistribution requirements={report.requirements} />


              {/* Original client request */}

              <section className={PANEL}>

                <Heading
                  title="Original client request"
                  description="Browse requirements in Selected evidence or select a row in the table to inspect the original quotation."
                />

                <div className="br-source">

                  <HighlightedText
                    text={result.original_text}
                    requirement={selectedRequirement}
                  />

                </div>


                <div className="br-inspection br-evidence-inspector">
                  <div className="br-between">
                    <h3 className="br-evidence-inspector-title">Selected evidence</h3>
                    {selectedRequirement && <Badge status={selectedRequirement.status} />}
                  </div>
                  <EvidenceNavigator requirements={report.requirements} selected={selectedRequirement} onSelect={inspectRequirement} />
                  {selectedRequirement && (
                    <div className="br-evidence-details">


                    <div className="br-evidence-summary-card">
                      <div className="br-evidence-card-heading"><Icon name="document" size={20}/><h4>Supporting evidence</h4></div>
                      <blockquote className="br-evidence-quotation">{selectedRequirement.evidence || 'No supporting evidence found.'}</blockquote>
                      <p className="br-evidence-origin"><strong>Source: </strong>{selectedRequirement.evidence_source === 'client_answer' ? 'Human-approved client clarification' : selectedRequirement.evidence ? 'Original request' : 'No original evidence'}</p>
                      {selectedRequirement.reason && <div className="br-evidence-explanation"><strong>Why this status?</strong><p>{selectedRequirement.reason}</p></div>}
                    </div>
                    <EvidenceInterpretation requirement={selectedRequirement} />
                    {selectedRequirement.context_quote && (
                      <div className="br-evidence-summary-card br-evidence-context-card">
                        <div className="br-evidence-card-heading"><Icon name="document" size={20}/><h4>Relevant original context</h4></div>
                        <p>This is related context, not confirmed supporting evidence.</p>
                        <blockquote className="br-evidence-quotation">{selectedRequirement.context_quote}</blockquote>
                      </div>
                    )}

                    </div>
                  )}
                </div>

              </section>


              {/* Requirements table */}

              <section className={PANEL}>

                <Heading
                  title="Extracted requirements"
                  description="Review and filter individual requirements. Confirmed: supported or approved; Unclear: needs clarification; Missing: a required decision is not supplied."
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
                            selectedRequirement?.id === item.id
                              ? 'selected'
                              : ''
                          }
                        >

                          <td>

                            <button
                              className="br-evidence-link"
                              aria-pressed={
                                selectedRequirement?.id === item.id
                              }
                              onClick={() =>
                                inspectRequirement(item.id)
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
              <RiskAssessmentPanel report={report} detailed />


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
                  description={`${report.questions.length} unresolved questions · Critical first, then risk score`}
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

                        <RiskPriorityBadge question={question} />


                        <h3>{question.question}</h3>

                        <p className="br-muted">
                          {question.reason}
                        </p>
                        <QuestionRiskDetails question={question} />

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
                <div className={`br-clarify-workspace ${pendingQuestions.length <= 4 ? 'br-clarify-few' : ''}`}>
                  <section className={`${PANEL} br-clarify-queue-panel`} aria-label="Pending questions">
                    <Heading title="Pending questions" description="Choose a question to review and answer." />
                    <div className="br-clarify-queue" ref={clarifyQueueRef}>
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
                            <RiskPriorityBadge question={question} />
                            {question.risk && <span className="br-status status-neutral">Risk {question.risk.score.toFixed(2)}/5</span>}
                            {question.critical && <span className="br-status status-missing">Critical</span>}
                          </span>
                          <span className="br-clarify-question-text">{question.question}</span>
                          {questionId === question.id && <span className="br-clarify-active"><Icon name="check" size={15} /> Selected</span>}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className={`${PANEL} br-clarify-answer-panel`} aria-label="Answer workspace">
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
                            <RiskPriorityBadge question={selectedQuestion} />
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

                      <section className="br-answer-check" aria-label="Client answer checks">
                        <div className="br-between">
                          <div><strong>Review client answer</strong><p className="br-muted">{(result?.contextual_validation_required ?? (result?.mode === 'AI')) ? 'Check the question, your answer and earlier project decisions using AI. Unverified answers stay unresolved.' : 'Rule-only checks; no external AI call. Human review remains responsible for relevance.'}</p></div>
                          <button type="button" className={SECONDARY} disabled={busy || sessionBlocked || !answer.trim() || hasPlaceholder} onClick={handleReviewAnswer}>
                            {loading === 'Checking client answer' ? <Spinner /> : <Icon name="check" size={16} />} Check answer
                          </button>
                        </div>
                        {currentReview && <AnswerReviewResult review={currentReview} />}
                        {!currentReview && <p className="br-muted">Approval requires server-side validation, even if this preview is skipped. A recent successful check may be reused if nothing has changed.</p>}
                      </section>

                      {/* Mandatory human approval */}

                      <label className="br-approval">

                        <input
                          type="checkbox"
                          checked={approved}
                          disabled={
                            busy || sessionBlocked ||
                            !questionId ||
                            !answer.trim() ||
                            hasPlaceholder || currentReview?.status === 'blocked'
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
                          disabled={busy || sessionBlocked || !questionId || !answer.trim() || hasPlaceholder || currentReview?.status === 'blocked' || !approved}
                          onClick={() => handleClarification(false)}>
                          Approve and update brief
                        </button>
                        <button type="button" className={BUTTON}
                          disabled={busy || sessionBlocked || !questionId || !answer.trim() || hasPlaceholder || currentReview?.status === 'blocked' || !approved}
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

              {pendingQuestions.length >= 2 && <CoordinatedClarifications key={result.session_id + ':' + resolvedQuestions} questions={pendingQuestions} disabled={busy || sessionBlocked} onSubmit={handleBatchApproval} />}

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
                        {record.answer_review && <AnswerReviewResult review={record.answer_review} />}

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

                    <button type="button" className={SECONDARY} disabled={busy || !brief.trim()} onClick={() => setEmailOpen(true)}>
                      <Icon name="mail" size={17} />
                      Email brief
                    </button>

                  </div>

                </Heading>


                <p className="br-muted br-export-note">
                  TXT exports the editable brief. Markdown and PDF include the current
                  analysis, evidence, pending questions and approved history. For PDF,
                  choose Save as PDF in your browser's print dialog. Email brief prepares a shareable PDF of the editable brief. Compatible devices can share the file directly; webmail fallback requires manual attachment.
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
                    onClick={async () => {

                      if (
                        brief === result.brief ||
                        await askConfirmation(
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
                  <div><h3>Appearance</h3><p className="br-muted">Choose a theme. Theme and walkthrough preferences are saved in your browser. Project recovery is configurable below.</p></div>
                  <div className="br-settings-theme" role="group" aria-label="Colour theme">
                    {['light', 'dark'].map(value => <button type="button" key={value} className={theme === value ? BUTTON : SECONDARY} aria-pressed={theme === value} onClick={() => setTheme(value)}><Icon name={value === 'light' ? 'sun' : 'moon'} size={17} />{value === 'light' ? 'Light' : 'Dark'}</button>)}
                  </div>
                </div>
                {account&&<div className="br-settings-row"><div><h3>Account</h3><p className="br-muted">{demo?'Demo workspace':account.name}</p></div><button type="button" className="br-secondary br-settings-danger" disabled={busy} onClick={leaveAccount}>{demo?'Exit demo':'Log out'}</button></div>}
                {recoveryControls()}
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
                  <div><h3>Privacy and data</h3><p className="br-muted">Server sessions stay temporary. Browser snapshots follow your recovery setting. AI mode sends relevant text to external AI providers. Do not enter confidential information. Export your work before clearing it.</p></div>
                  <button className="br-secondary br-settings-danger" disabled={busy} onClick={handleClearProject}>Clear project</button>
                </div>
              </section>
              <section className={PANEL}>
                <Heading title="Help & guide" description="A quick walkthrough for first-time users."><button type="button" className={SECONDARY} disabled={busy} onClick={replayWalkthrough}><Icon name="flag" size={17} /> Replay walkthrough</button></Heading>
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

              Server sessions are temporary and may expire after one hour of inactivity, eviction or a backend restart. Browser recovery can preserve a local report and draft, but cannot revive an expired server session. Export your work before leaving.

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

      {tourStep && <Walkthrough step={tourStep} index={tour.index} total={tourSteps.length} group={tour.group} page={page}
        onBack={() => setTour(t => ({...t,index:Math.max(0,t.index-1)}))}
        onNext={() => tour.index === tourSteps.length-1 ? dismissWalkthrough('finish') : setTour(t => ({...t,index:t.index+1}))}
        onDismiss={dismissWalkthrough} />}

      {confirmation && <ConfirmationDialog request={confirmation} onResolve={resolveConfirmation}/> }
      {authMode && !account && <WorkspaceLogin mode={authMode} onMode={setAuthMode} onClose={()=>setAuthMode(null)} onSuccess={onAccount}/> }
      {page === 'brief' && result && emailOpen && (
        <EmailBriefDialog key={result.session_id} projectName={result.project_name} brief={brief} stale={briefStale} sessionIssue={sessionIssue} onClose={() => setEmailOpen(false)} />
      )}
      {page === 'brief' && result && (
        <PrintReport snapshot={exportSnapshot(result, brief, briefStale, checkedTasks, reportCapturedAt, sessionIssue)} />
      )}

    </div>

  )
}

function AuthRoot(){
  const [account,setAccount] = useState(undefined)
  const [error,setError] = useState('')
  const [attempt,setAttempt] = useState(0)
  useEffect(()=>{let active=true;restoreWorkspace().then(value=>{if(active)setAccount(value)}).catch(e=>{if(active)setError(e.message||'Cannot reach the backend to check your session.')});return()=>{active=false}},[attempt])
  function enter(value){window.history.replaceState(null,'','#workspace');setAccount(value)}
  async function leave(){try{await logoutWorkspace()}catch{}finally{window.history.replaceState(null,'','#home');setAccount(null)}}
  if(account===undefined) return <main className="br-auth-loading"><h1>BriefReady</h1><p role="status">{error||'Checking workspace access…'}</p>{error&&<button onClick={()=>{setError('');setAttempt(v=>v+1)}}>Try again</button>}</main>
  return <App key={account?.scope||'guest'} account={account} onAccount={enter} onLogout={leave}/>
}
export default AuthRoot
