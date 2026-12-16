import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { learningAttempt } from '../../logic/learning'
import { ActHeader } from './NumberPractice'

/** 📖 Reading ("My book"): read your own book with a timer, then log it. */
export function Reading() {
  const nav = useNavigate()
  const { child, saveChild, saveAttempt } = useReadyData()
  const minutes = child.learning?.readingMinutes ?? 15
  const [phase, setPhase] = useState<'intro' | 'reading' | 'log'>('intro')
  const [title, setTitle] = useState(child.learning?.lastBook ?? '')
  const [pages, setPages] = useState('')
  const [note, setNote] = useState('')
  const [, tick] = useState(0)
  const startedAt = useRef(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const left = minutes * 60000 - (Date.now() - startedAt.current)
  const mmss = (ms: number) => `${Math.floor(Math.max(0, ms) / 60000)}:${String(Math.floor((Math.max(0, ms) % 60000) / 1000)).padStart(2, '0')}`

  async function save() {
    const a = learningAttempt(
      child,
      { activity: 'reading', minutes: Math.round((Date.now() - startedAt.current) / 60000), book: { title: title.trim(), ...(pages ? { pages: Number(pages) } : {}), ...(note.trim() ? { note: note.trim() } : {}) } },
      startedAt.current,
    )
    await saveAttempt(a)
    await saveChild({ ...child, learning: { ...child.learning, lastBook: title.trim() } })
    nav(`/dl-review/${a.id}`, { replace: true })
  }

  if (phase === 'intro')
    return (
      <div className="page learn-act">
        <ActHeader title="📖 Reading" />
        <main className="learn-card">
          <h1>Read your book</h1>
          <p className="blurb">Find a comfy spot and read for {minutes} minutes. Then you'll tell us about it.</p>
          <label className="field">
            <span>What are you reading?</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Book title" />
          </label>
          <button className="start-btn" disabled={!title.trim()} onClick={() => { startedAt.current = Date.now(); setPhase('reading') }}>
            Start reading ▶
          </button>
        </main>
      </div>
    )

  if (phase === 'reading')
    return (
      <div className="page learn-act">
        <ActHeader title="📖 Reading" />
        <main className="learn-card center">
          <p className="muted">Reading “{title}”</p>
          <div className={`big-timer ${left <= 0 ? 'done' : ''}`}>{left > 0 ? mmss(left) : 'Time’s up!'}</div>
          <p className="blurb">{left > 0 ? 'Keep reading until the timer finishes.' : 'Well done! Now tell us about it.'}</p>
          <button className="start-btn" disabled={left > 0} onClick={() => setPhase('log')}>
            {left > 0 ? '📖 Reading…' : 'Tell us about it ▶'}
          </button>
        </main>
      </div>
    )

  return (
    <div className="page learn-act">
      <ActHeader title="📖 Reading" />
      <main className="learn-card">
        <h1>Tell us about it</h1>
        <label className="field">
          <span>How many pages did you read?</span>
          <input inputMode="numeric" value={pages} onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))} placeholder="Pages" />
        </label>
        <label className="field">
          <span>One sentence: what happened, or what did you learn?</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button className="start-btn" disabled={!note.trim()} onClick={save}>Save ✓</button>
      </main>
    </div>
  )
}
