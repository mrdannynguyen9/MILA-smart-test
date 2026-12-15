import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { content, dayLabel } from '../../content'
import { QuizResults, WritingResults, rubricFor } from '../../components/Results'
import type { Attempt, WritingMarking, WritingTest } from '../../types'
import { fmtDate } from '../../logic/util'
import { attemptReport, downloadReport } from '../../logic/report'

export function AttemptDetail() {
  const { attemptId } = useParams()
  const { attempts, child } = useReadyData()
  const a = attempts.find((x) => x.id === attemptId)
  const test = a && content.getTest(a.programId, a.testId)
  if (!a || !test) return <Navigate to="/parent/tests" replace />
  return (
    <div className="parent-body">
      <Link to="/parent/tests" className="small-link">◀ All tests</Link>
      <h2>
        {dayLabel(test)}: {test.title}
      </h2>
      {a.finishedAt && <p className="muted">Finished {fmtDate(a.finishedAt)}</p>}
      {a.status !== 'in-progress' && (
        <div className="attempt-actions">
          <button className="mini-btn" onClick={() => downloadReport(attemptReport(child, a), `${child.name}-${test.id}`)}>
            ⬇️ Report for Claude
          </button>
        </div>
      )}
      {test.kind === 'quiz' ? (
        <QuizResults test={test} attempt={a} parent />
      ) : (
        <>
          <WritingResults test={test} attempt={a} parent />
          <MarkingEditor test={test} attempt={a} />
        </>
      )}
    </div>
  )
}

/**
 * Pulls marks out of Claude's marking reply, e.g.
 *   Audience: 3/6          Text structure - 2
 *   Did well:  - Great opening ...
 *   Next time: - Use paragraphs ...
 */
export function parseMarking(raw: string, rubric: { id: string; name: string; max: number }[]) {
  const text = raw.replace(/\*\*|__|`/g, '') // ignore markdown bold/code marks
  const scores: Record<string, number> = {}
  for (const c of rubric) {
    const name = c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '(?:&|and)')
    const m = text.match(new RegExp(`${name}\\s*[:\\-–=]?\\s*(\\d+)`, 'i'))
    if (m) scores[c.id] = Math.min(c.max, Number(m[1]))
  }
  const listAfter = (re: RegExp) => {
    const lines = text.split(/\r?\n/)
    const i = lines.findIndex((l) => re.test(l))
    if (i < 0) return []
    const out: string[] = []
    for (const l of lines.slice(i + 1)) {
      const t = l.trim()
      if (!t) { if (out.length) break; else continue }
      if (!/^[-*•\d]/.test(t)) break
      out.push(t.replace(/^([-*•]|\d+[.)])\s*/, ''))
    }
    return out
  }
  return {
    scores,
    strengths: listAfter(/did well|strengths/i),
    nextSteps: listAfter(/next time|next steps|to improve/i),
  }
}

/** Where the parent enters the writing marks (usually copied from Claude's marking). */
function MarkingEditor({ test, attempt }: { test: WritingTest; attempt: Attempt }) {
  const { saveAttempt, child } = useReadyData()
  const program = content.programById[test.programId]
  const rubric = rubricFor(program, test.genre)
  const m = attempt.marking
  const [open, setOpen] = useState(!m)
  const [scores, setScores] = useState<Record<string, number | undefined>>(m?.scores ?? {})
  const [strengths, setStrengths] = useState((m?.strengths ?? []).join('\n'))
  const [nextSteps, setNextSteps] = useState((m?.nextSteps ?? []).join('\n'))
  const [note, setNote] = useState(m?.parentNote ?? '')
  const [paste, setPaste] = useState('')
  const [pasteMsg, setPasteMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const request = [
    `Please mark this Year 3 NAPLAN ${test.genre} writing (photo attached) using the NAPLAN writing criteria.`,
    `The task was: "${test.title}". ${test.prompt.replace(/\*\*|__|\[\[|\]\]/g, '')}`,
    `${child.name} had ${test.timeLimitMin} minutes.`,
    'Reply in exactly this format so I can paste it into SmartTest:',
    ...rubric.map((c) => `${c.name}: _/${c.max}`),
    'Did well:',
    '- (2 or 3 short points, written to the child)',
    'Next time:',
    '- (2 short, specific tips, written to the child)',
  ].join('\n')
  async function copyRequest() {
    await navigator.clipboard.writeText(request)
    setCopied(true)
  }
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)
  const allScored = rubric.every((c) => scores[c.id] !== undefined)
  const total = rubric.reduce((s, c) => s + (scores[c.id] ?? 0), 0)
  const max = rubric.reduce((s, c) => s + c.max, 0)

  function fill() {
    const r = parseMarking(paste, rubric)
    const found = Object.keys(r.scores).length
    setScores({ ...scores, ...r.scores })
    if (r.strengths.length) setStrengths(r.strengths.join('\n'))
    if (r.nextSteps.length) setNextSteps(r.nextSteps.join('\n'))
    setPasteMsg(found === rubric.length ? `Filled in all ${found} marks ✓ Check them, then save.` : `Found ${found} of ${rubric.length} marks. Fill in the rest below.`)
  }

  async function save() {
    const marking: WritingMarking = {
      transcript: m?.transcript ?? '',
      scores: Object.fromEntries(rubric.map((c) => [c.id, scores[c.id] ?? 0])),
      total,
      max,
      strengths: lines(strengths),
      nextSteps: lines(nextSteps),
      markedAt: m?.markedAt ?? Date.now(),
      ...(note.trim() ? { parentNote: note.trim() } : {}),
    }
    await saveAttempt({ ...attempt, status: 'marked', marking })
    setOpen(false)
  }

  if (!open)
    return (
      <button className="big-btn" onClick={() => setOpen(true)}>
        ✏️ Change marks or add a note
      </button>
    )
  return (
    <div className="panel marking-editor">
      <h3>Enter {child.name}'s marks</h3>
      <p className="muted">
        1. Take a photo of the writing. 2. Copy the request below and send it to Claude with the photo. 3. Paste Claude's reply here to fill in the marks, or choose them yourself.
      </p>
      <div className="input-row">
        <button className="mini-btn" onClick={copyRequest}>📋 Copy the marking request for Claude</button>
        {copied && <span className="muted">Copied ✓ Paste it into Claude with the photo.</span>}
      </div>
      <label className="field">
        <span>Paste Claude's marking (optional)</span>
        <textarea rows={4} value={paste} onChange={(e) => { setPaste(e.target.value); setPasteMsg('') }} placeholder={'Audience: 3/6\nText structure: 2/4\n…'} />
      </label>
      <div className="input-row">
        <button className="mini-btn" disabled={!paste.trim()} onClick={fill}>Fill in from the reply</button>
        {pasteMsg && <span className="muted">{pasteMsg}</span>}
      </div>

      {rubric.map((c) => (
        <label key={c.id} className="mark-row">
          <span>
            <strong>{c.name}</strong>
            <small className="muted"> {c.description}</small>
          </span>
          <select value={scores[c.id] ?? ''} onChange={(e) => setScores({ ...scores, [c.id]: e.target.value === '' ? undefined : Number(e.target.value) })}>
            <option value="">–</option>
            {Array.from({ length: c.max + 1 }, (_, i) => <option key={i} value={i}>{i} / {c.max}</option>)}
          </select>
        </label>
      ))}
      <p className="mark-total"><strong>Total: {total} / {max}</strong></p>

      <label className="field">
        <span>What {child.name} did well (optional, one per line)</span>
        <textarea rows={3} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
      </label>
      <label className="field">
        <span>Try this next time (optional, one per line)</span>
        <textarea rows={3} value={nextSteps} onChange={(e) => setNextSteps(e.target.value)} />
      </label>
      <label className="field">
        <span>Your note to {child.name} (optional)</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="modal-btns">
        <button className="big-btn primary" disabled={!allScored} onClick={save}>
          {allScored ? 'Save marks' : 'Choose every mark to save'}
        </button>
        {m && <button className="big-btn" onClick={() => setOpen(false)}>Cancel</button>}
      </div>
    </div>
  )
}
