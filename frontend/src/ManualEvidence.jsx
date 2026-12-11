import { useState } from 'react'

export default function ManualEvidence({
  originalText,
  loading,
  onSubmit,
}) {
  const [evidence, setEvidence] = useState('')
  const [category, setCategory] = useState('functional')
  const [status, setStatus] = useState('Confirmed')
  const [approved, setApproved] = useState(false)

  const categories = [
    'scope',
    'functional',
    'design',
    'budget',
    'deadline',
    'responsibility',
    'acceptance',
    'constraint',
    'other',
  ]

  async function submit() {
    const success = await onSubmit({
      evidence,
      category,
      status,
      approved,
    })

    if (success) {
      setEvidence('')
      setApproved(false)
    }
  }

  const validEvidence =
    evidence.trim().length >= 2 &&
    originalText.includes(evidence.trim())

  return (
    <section className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">

      <h2 className="text-xl font-bold">
        Manual evidence selection
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        Select an exact quotation from the original
        request to add a requirement without AI.
      </p>

      <label className="mb-2 mt-4 block text-sm font-medium">
        Original request — select text
      </label>

      <textarea
        aria-label="Original request for evidence selection"
        readOnly
        rows={5}
        value={originalText}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3"
        onSelect={(event) => {
          const element = event.currentTarget

          const selected = element.value.slice(
            element.selectionStart,
            element.selectionEnd
          )

          if (selected.trim()) {
            setEvidence(selected)
            setApproved(false)
          }
        }}
      />

      <label className="mb-2 mt-4 block text-sm font-medium">
        Selected quotation
      </label>

      <textarea
        aria-label="Selected quotation"
        rows={3}
        value={evidence}
        disabled={loading}
        className="w-full rounded-xl border border-slate-300 p-3"
        placeholder="Select or paste an exact quotation..."
        onChange={(event) => {
          setEvidence(event.target.value)
          setApproved(false)
        }}
      />

      {evidence && (
        <p className={`mt-2 text-sm ${
          validEvidence
            ? 'text-emerald-700'
            : 'text-red-600'
        }`}>
          {validEvidence
            ? 'Quotation found in original request.'
            : 'Enter an exact original quotation.'}
        </p>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2">

        <label className="text-sm font-medium">
          Requirement category

          <select
            value={category}
            disabled={loading}
            className="mt-2 w-full rounded-lg border border-slate-300 p-3"
            onChange={(event) => {
              setCategory(event.target.value)
              setApproved(false)
            }}
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium">
          Requested status

          <select
            value={status}
            disabled={loading}
            className="mt-2 w-full rounded-lg border border-slate-300 p-3"
            onChange={(event) => {
              setStatus(event.target.value)
              setApproved(false)
            }}
          >
            <option value="Confirmed">Confirmed</option>
            <option value="Unclear">Unclear</option>
          </select>
        </label>
      </div>

      <label className="mt-4 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={approved}
          disabled={loading}
          onChange={(event) =>
            setApproved(event.target.checked)
          }
        />

        I have reviewed this quotation and its context.
      </label>

      <button
        disabled={!validEvidence || !approved || loading}
        onClick={submit}
        className="mt-4 rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        Add requirement
      </button>

      <p className="mt-3 text-xs text-slate-500">
        EvidenceGuard may retain Unclear status
        when ambiguity or uncertainty is detected.
      </p>

    </section>
  )
}