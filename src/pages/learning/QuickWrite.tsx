import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { learningAttempt } from '../../logic/learning'
import quick from '../../content/programs/daily-learning/quickwrite.json'
import { ActHeader } from './NumberPractice'

const DAY = 86400000
/** Today's prompt (a new one each day, in order) and this week's sentence skill. */
export function quickWriteFor(now = Date.now()) {
  const day = Math.floor((now - Date.UTC(2026, 0, 5)) / DAY) // 5 Jan 2026 is a Monday
  return { prompt: quick.prompts[((day % quick.prompts.length) + quick.prompts.length) % quick.prompts.length], skill: quick.skills[((Math.floor(day / 7) % quick.skills.length) + quick.skills.length) % quick.skills.length] }
}

/** ✏️ Quick Write: 5 minutes of writing on paper. */
export function QuickWrite() {
  const nav = useNavigate()
  const { child, saveAttempt } = useReadyData()
  const { prompt, skill } = quickWriteFor()
  const [writing, setWriting] = useState(false)
  const [, tick] = useState(0)
  const startedAt = useRef(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const left = 5 * 60000 - (Date.now() - startedAt.current)
  const mmss = (ms: number) => `${Math.floor(Math.max(0, ms) / 60000)}:${String(Math.floor((Math.max(0, ms) % 60000) / 1000)).padStart(2, '0')}`

  async function done() {
    const a = learningAttempt(child, { activity: 'quickwrite', minutes: Math.round((Date.now() - startedAt.current) / 60000), prompt, skillTip: skill.skill }, startedAt.current)
    await saveAttempt(a)
    nav(`/dl-review/${a.id}`, { replace: true })
  }

  return (
    <div className="page learn-act">
      <ActHeader title="✏️ Quick Write" right={writing ? <span className={`timer ${left < 60000 ? 'low' : ''}`}>⏱ {left > 0 ? mmss(left) : 'Time’s up!'}</span> : undefined} />
      <main className="learn-card">
        <p className="muted">Write on paper for 5 minutes.</p>
        <h1 className="writing-prompt">{prompt}</h1>
        <div className="info-box learn-box">
          <h3>⭐ This week’s sentence skill</h3>
          <p>{skill.skill}</p>
          <p className="muted">Example: {skill.example}</p>
        </div>
        {!writing ? (
          <button className="start-btn" onClick={() => { startedAt.current = Date.now(); setWriting(true) }}>Start writing ▶</button>
        ) : (
          <>
            <p className="blurb center">{left > 0 ? 'Keep writing until the timer finishes. Then check your capital letters and full stops.' : 'Time’s up! Read it back to yourself, then tap Done.'}</p>
            <button className="start-btn" disabled={left > 0} onClick={done}>{left > 0 ? '✏️ Writing…' : 'Done ✓'}</button>
          </>
        )}
      </main>
    </div>
  )
}
