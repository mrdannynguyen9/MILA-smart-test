import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import type { LearningItem, NumberItem } from '../../types'
import { LEVEL_NAMES, makeItem, nextLevel, present, startLevel, type NumberQuestion } from '../../logic/numbers'
import { learningAttempt } from '../../logic/learning'
import { dayKey } from '../../logic/util'

const SPRINT_MS = 2 * 60000
const PRACTICE_MS = 8 * 60000

type Phase = 'intro' | 'sprint' | 'break' | 'practice' | 'saving'

/** 🔢 Number Practice: a 2-minute sprint of quick facts, then 8 minutes of mixed + − × ÷ at the child's level. */
export function NumberPractice() {
  const nav = useNavigate()
  const { child, saveChild, saveAttempt } = useReadyData()
  const level = child.learning?.numberLevel ?? startLevel(child)
  const [phase, setPhase] = useState<Phase>('intro')
  const [q, setQ] = useState<NumberQuestion | null>(null)
  const [input, setInput] = useState('')
  const [feedback, setFeedback] = useState<null | { right: boolean; answer: number }>(null)
  const [, tick] = useState(0)
  const items = useRef<LearningItem[]>([])
  const phaseStart = useRef(0)
  const shownAt = useRef(0)
  const startedAt = useRef(Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  // Mistakes from earlier days come back during practice.
  const today = dayKey(Date.now())
  const review = useRef<NumberItem[]>((child.learning?.mistakes ?? []).filter((m) => dayKey(m.at) !== today).map(({ at: _at, ...m }) => m))
  const todaysWrong = useRef<(NumberItem & { after: number })[]>([])
  /** Every mistake today: saved so it comes back on another day. */
  const allWrong = useRef<NumberItem[]>([])

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 250)
    return () => clearInterval(t)
  }, [])

  const left = phase === 'sprint' ? SPRINT_MS - (Date.now() - phaseStart.current) : phase === 'practice' ? PRACTICE_MS - (Date.now() - phaseStart.current) : 0

  function nextQuestion(p: 'sprint' | 'practice') {
    let item: NumberItem
    // Today's mistakes come back after at least 4 other questions.
    const due = todaysWrong.current.findIndex((w) => items.current.length >= w.after)
    if (p === 'practice' && Math.random() < 0.3 && (review.current.length || due >= 0)) {
      if (review.current.length) item = review.current.splice(Math.floor(Math.random() * review.current.length), 1)[0]
      else {
        const { after: _a, ...w } = todaysWrong.current.splice(due, 1)[0]
        item = w
      }
    } else item = makeItem(level, { quick: p === 'sprint' })
    setQ(present(item))
    setInput('')
    setFeedback(null)
    shownAt.current = Date.now()
    setTimeout(() => inputRef.current?.focus(), 30)
  }

  function start(p: 'sprint' | 'practice') {
    phaseStart.current = Date.now()
    setPhase(p)
    nextQuestion(p)
  }

  function submit() {
    if (!q || feedback || !input.trim()) return
    const right = Number(input.trim().replace(/,/g, '')) === q.answer
    const p = phase as 'sprint' | 'practice'
    items.current.push({
      phase: p,
      op: q.item.op,
      text: q.column ? `${q.column.top} ${q.column.sign} ${q.column.bottom}` : q.text,
      answer: q.answer,
      given: input.trim(),
      correct: right,
      ms: Date.now() - shownAt.current,
    })
    if (!right) {
      todaysWrong.current.push({ ...q.item, after: items.current.length + 4 })
      allWrong.current.push(q.item)
    }
    setFeedback({ right, answer: q.answer })
    // Right answers move on by themselves; wrong ones wait for "Next" (sprint: a short pause).
    if (right) setTimeout(() => goOn(p), 500)
    else if (p === 'sprint') setTimeout(() => goOn(p), 1200)
  }

  function goOn(p: 'sprint' | 'practice') {
    const ms = p === 'sprint' ? SPRINT_MS : PRACTICE_MS
    if (Date.now() - phaseStart.current >= ms) {
      if (p === 'sprint') setPhase('break')
      else finish()
      return
    }
    nextQuestion(p)
  }

  // Time up while no answer is pending.
  useEffect(() => {
    if ((phase === 'sprint' || phase === 'practice') && left <= 0 && !feedback) {
      if (phase === 'sprint') setPhase('break')
      else finish()
    }
  })

  const finishing = useRef(false)
  async function finish() {
    if (finishing.current) return
    finishing.current = true
    setPhase('saving')
    const all = items.current
    const practice = all.filter((i) => i.phase === 'practice')
    const sprint = all.filter((i) => i.phase === 'sprint' && i.correct).length
    const byOp: Record<string, { right: number; total: number }> = {}
    for (const i of all) {
      byOp[i.op] ??= { right: 0, total: 0 }
      byOp[i.op].total++
      if (i.correct) byOp[i.op].right++
    }
    const right = practice.filter((i) => i.correct).length
    const lv = nextLevel(level, child.learning?.numberUpStreak ?? 0, right, practice.length)
    const now = Date.now()
    const mistakes = [...allWrong.current.map((m) => ({ ...m, at: now })), ...review.current.map((m) => ({ ...m, at: now - 86400000 }))].slice(0, 30)
    const a = learningAttempt(child, { activity: 'numbers', minutes: 10, sprint, level, byOp, items: all }, startedAt.current, { right: right + sprint, total: all.length })
    await saveAttempt(a)
    await saveChild({
      ...child,
      learning: {
        ...child.learning,
        numberLevel: lv.level,
        numberUpStreak: lv.upStreak,
        sprintBest: Math.max(child.learning?.sprintBest ?? 0, sprint),
        mistakes,
      },
    })
    nav(`/dl-review/${a.id}`, { replace: true })
  }

  const mmss = (ms: number) => `${Math.floor(Math.max(0, ms) / 60000)}:${String(Math.floor((Math.max(0, ms) % 60000) / 1000)).padStart(2, '0')}`
  const sprintSoFar = items.current.filter((i) => i.phase === 'sprint' && i.correct).length

  if (phase === 'intro')
    return (
      <div className="page learn-act">
        <ActHeader title="🔢 Number Practice" />
        <main className="learn-card">
          <h1>Number Practice</h1>
          <p className="blurb">Level {level}: {LEVEL_NAMES[level]}</p>
          <ol className="steps-list">
            <li><strong>⚡ 2-minute sprint:</strong> answer as many as you can. Beat your best{child.learning?.sprintBest ? ` (${child.learning.sprintBest})` : ''}!</li>
            <li><strong>🧠 8 minutes of mixed practice:</strong> adding, taking away, times and sharing. Take care, there's no rush.</li>
          </ol>
          <button className="start-btn" onClick={() => start('sprint')}>Start the sprint ▶</button>
        </main>
      </div>
    )

  if (phase === 'break')
    return (
      <div className="page learn-act">
        <ActHeader title="🔢 Number Practice" />
        <main className="learn-card center">
          <div className="big-emoji">⚡</div>
          <h1>{sprintSoFar} right in 2 minutes!</h1>
          <p className="blurb">
            {sprintSoFar > (child.learning?.sprintBest ?? 0) ? 'That’s a new best! 🎉' : `Your best is ${child.learning?.sprintBest ?? 0}.`} Now 8 minutes of mixed practice.
          </p>
          <button className="start-btn" onClick={() => start('practice')}>Start practice ▶</button>
        </main>
      </div>
    )

  if (phase === 'saving' || !q) return <div className="splash">Saving…</div>

  return (
    <div className="page learn-act">
      <ActHeader title={phase === 'sprint' ? '⚡ Sprint' : '🧠 Mixed practice'} right={<span className={`timer ${left < 30000 ? 'low' : ''}`}>⏱ {mmss(left)}</span>} />
      <main className={`learn-card num-card ${feedback ? (feedback.right ? 'right' : 'wrong') : ''}`}>
        {q.column ? (
          <div className="column-sum" aria-label={`${q.column.top} ${q.column.sign} ${q.column.bottom}`}>
            <span>{q.column.top}</span>
            <span>
              <b>{q.column.sign}</b> {q.column.bottom}
            </span>
          </div>
        ) : (
          <h1 className="num-text">{q.text}</h1>
        )}
        <form
          className="input-row"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <input
            ref={inputRef}
            className="answer-input"
            inputMode="numeric"
            autoComplete="off"
            value={input}
            disabled={!!feedback}
            onChange={(e) => setInput(e.target.value.replace(/[^\d,]/g, ''))}
            placeholder="Answer"
          />
          {!feedback && <button className="big-btn primary" type="submit" disabled={!input.trim()}>✓</button>}
        </form>
        {feedback && (
          <div className="num-feedback">
            {feedback.right ? <strong>✅ Right!</strong> : <strong>❌ The answer is {feedback.answer}</strong>}
            {!feedback.right && phase === 'practice' && (
              <button className="big-btn primary" onClick={() => goOn('practice')} autoFocus>Next ▶</button>
            )}
          </div>
        )}
        {phase === 'sprint' && <p className="muted">⚡ {sprintSoFar} right so far</p>}
      </main>
    </div>
  )
}

export function ActHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="top-bar">
      <button className="small-link" onClick={() => nav('/daily-learning')}>✕ Stop</button>
      <span className="hello">{title}</span>
      {right ?? <span />}
    </header>
  )
}
