import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { sectionOf } from '../content'
import type { Attempt, WritingTest } from '../types'
import { Rich, RichParagraphs, Svg } from '../components/Rich'

const STEPS = ['Read', 'Write', 'Hand in']

export function WritingPlayer({ test, initial }: { test: WritingTest; initial: Attempt }) {
  const nav = useNavigate()
  const { saveAttempt, settings } = useReadyData()
  const [attempt, setAttempt] = useState(initial)
  const section = sectionOf(test.programId, test.section)!
  const step = attempt.currentIndex

  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const update = (patch: Partial<Attempt>) => {
    const next = { ...attempt, ...patch }
    setAttempt(next)
    return saveAttempt(next)
  }

  async function submit() {
    const done: Attempt = { ...attempt, status: 'submitted', finishedAt: Date.now() }
    await saveAttempt(done)
    nav(`/review/${done.id}`, { replace: true })
  }

  const leftMs = test.timeLimitMin * 60000 - (Date.now() - (attempt.writingStartedAt ?? Date.now()))

  return (
    <div className="page player writing" style={{ ['--c' as string]: section.color }}>
      <header className="player-bar">
        <button className="small-link" onClick={() => nav('/')}>
          ✕ Stop for now
        </button>
        <div className="steps">
          {STEPS.map((s, i) => (
            <span key={s} className={i === step ? 'current' : i < step ? 'done' : ''}>
              {i < step ? '✓' : i + 1}. {s}
            </span>
          ))}
        </div>
        <span />
      </header>

      {step === 0 && (
        <main className="single writing-step">
          <div className="genre-tag">{test.genre === 'narrative' ? '📚 Story writing' : '📣 Persuasive writing'}</div>
          <h1>{test.title}</h1>
          {test.image && <Svg markup={test.image} className="q-image" />}
          <p className="writing-prompt">
            <Rich text={test.prompt} />
          </p>
          {test.intro && (
            <div className="info-box learn-box">
              <h3>💡 {test.intro.title}</h3>
              <RichParagraphs text={test.intro.body} />
            </div>
          )}
          <div className="info-box">
            <h3>💡 Ideas to get you started</h3>
            <ul>{test.ideas.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div className="info-box tips">
            <h3>⭐ How to do well</h3>
            <ul>{test.tips.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <p className="muted">Get a pencil and some lined paper. You'll have {test.timeLimitMin} minutes.</p>
          <button className="start-btn" onClick={() => update({ currentIndex: 1, writingStartedAt: Date.now() })}>
            I'm ready to write ✏️
          </button>
        </main>
      )}

      {step === 1 && (
        <main className="single writing-step center">
          <p className="muted">Write on your paper now.</p>
          {settings.timerOn && (
            <div className={`big-timer ${leftMs < 0 ? 'over' : leftMs < 5 * 60000 ? 'low' : ''}`}>
              {leftMs < 0 ? "Time's up!" : `${Math.floor(leftMs / 60000)}:${String(Math.floor((leftMs % 60000) / 1000)).padStart(2, '0')}`}
            </div>
          )}
          {leftMs > 0 && leftMs < 5 * 60000 && <p className="blurb">5 minutes left: time to finish your ending and check your work!</p>}
          <details className="info-box">
            <summary>Show the writing task again</summary>
            <p className="writing-prompt"><Rich text={test.prompt} /></p>
            <ul>{test.ideas.map((x) => <li key={x}>{x}</li>)}</ul>
          </details>
          <button className="start-btn" onClick={() => update({ currentIndex: 2 })}>
            I've finished writing ✓
          </button>
          <button className="small-link" onClick={() => update({ currentIndex: 0 })}>
            ◀ Back to the task
          </button>
        </main>
      )}

      {step === 2 && (
        <main className="single writing-step center">
          <div className="big-emoji">🎉</div>
          <h1>Great writing!</h1>
          <p className="blurb">Put your name on your paper and give it to Mum or Dad. They will mark it, and your marks will show up here.</p>
          <button className="start-btn" onClick={submit}>
            I've handed in my writing ✓
          </button>
          <button className="small-link" onClick={() => update({ currentIndex: 1 })}>
            ◀ Back
          </button>
        </main>
      )}
    </div>
  )
}
