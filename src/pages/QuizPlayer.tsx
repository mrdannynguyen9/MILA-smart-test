import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { sectionOf } from '../content'
import type { AnswerValue, Attempt, QuizTest } from '../types'
import { QuestionView } from '../components/QuestionView'
import { RichParagraphs, Svg } from '../components/Rich'
import { LearnIt } from '../components/LearnIt'
import { isAnswered, isCorrect } from '../logic/grade'
import { stopSpeaking } from '../logic/speech'

export function QuizPlayer({ test, initial }: { test: QuizTest; initial: Attempt }) {
  const nav = useNavigate()
  const { saveAttempt, settings } = useReadyData()
  const [attempt, setAttempt] = useState(initial)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [showMap, setShowMap] = useState(false)
  // "Learn it" card before the first question of a new kind of question.
  const [showIntro, setShowIntro] = useState(() => !!test.intro && !Object.keys(initial.answers).length && initial.currentIndex === 0)
  const section = sectionOf(test.programId, test.section)!
  const idx = Math.min(attempt.currentIndex, test.questions.length - 1)
  const q = test.questions[idx]
  const passage = q.passageId ? test.passages?.find((p) => p.id === q.passageId) : undefined

  // ── Time on each question (only while the page is visible) ──
  const shownAt = useRef(Date.now())
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    const vis = () => {
      if (document.hidden) flushTime()
      else shownAt.current = Date.now()
    }
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', vis)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Always-current copy of the attempt (state updates are async).
  const latest = useRef(attempt)

  /** Adds time since the question was shown to its record, and saves. */
  const flushTime = useCallback(() => {
    const a = latest.current
    const qid = test.questions[Math.min(a.currentIndex, test.questions.length - 1)].id
    const add = Date.now() - shownAt.current
    shownAt.current = Date.now()
    const rec = a.answers[qid] ?? { value: null, correct: false, timeMs: 0 }
    const next = { ...a, answers: { ...a.answers, [qid]: { ...rec, timeMs: rec.timeMs + add } } }
    latest.current = next
    setAttempt(next)
    saveAttempt(next)
    return next
  }, [saveAttempt, test])

  // Save time when leaving the page.
  useEffect(() => () => void flushTime(), [flushTime])

  function answer(v: AnswerValue) {
    const a = latest.current
    const rec = a.answers[q.id] ?? { value: null, correct: false, timeMs: 0 }
    const next = { ...a, answers: { ...a.answers, [q.id]: { ...rec, value: v, correct: isCorrect(q, v) } } }
    latest.current = next
    setAttempt(next)
    saveAttempt(next)
  }

  function go(to: number) {
    stopSpeaking()
    const a = flushTime()
    const next = { ...a, currentIndex: to }
    latest.current = next
    setAttempt(next)
    saveAttempt(next)
    setShowMap(false)
    window.scrollTo(0, 0)
  }

  async function finish() {
    stopSpeaking()
    const a = flushTime()
    const score = test.questions.filter((x) => a.answers[x.id]?.correct).length
    const done: Attempt = { ...a, status: 'done', finishedAt: Date.now(), score, maxScore: test.questions.length }
    latest.current = done
    setAttempt(done)
    await saveAttempt(done)
    nav(`/review/${done.id}`, { replace: true })
  }

  const unanswered = test.questions.filter((x) => !isAnswered(attempt.answers[x.id]?.value ?? null)).length
  const usedMs = Object.values(attempt.answers).reduce((s, r) => s + r.timeMs, 0) + (Date.now() - shownAt.current)
  const leftMs = test.timeLimitMin * 60000 - usedMs
  const last = idx === test.questions.length - 1

  if (showIntro && test.intro)
    return (
      <div className="page player" style={{ ['--c' as string]: section.color }}>
        <LearnIt title={test.intro.title} body={test.intro.body} onStart={() => { shownAt.current = Date.now(); setShowIntro(false) }} />
      </div>
    )

  return (
    <div className="page player" style={{ ['--c' as string]: section.color }}>
      <header className="player-bar">
        <span className="bar-left">
          <button className="small-link" onClick={() => { flushTime(); nav('/') }}>
            ✕ Stop for now
          </button>
          {test.intro && (
            <button className="small-link" onClick={() => { flushTime(); setShowIntro(true) }}>
              💡 How to
            </button>
          )}
        </span>
        <button className="q-counter" onClick={() => setShowMap((s) => !s)}>
          Question {idx + 1} of {test.questions.length} ▾
        </button>
        {settings.timerOn ? (
          <span className={`timer ${leftMs < 0 ? 'over' : leftMs < 5 * 60000 ? 'low' : ''}`}>
            {leftMs < 0 ? "Time's up!" : `⏱ ${Math.floor(leftMs / 60000)}:${String(Math.floor((leftMs % 60000) / 1000)).padStart(2, '0')}`}
          </span>
        ) : (
          <span />
        )}
      </header>
      <div className="progress">
        <div style={{ width: `${((idx + 1) / test.questions.length) * 100}%` }} />
      </div>

      {showMap && (
        <div className="q-map">
          {test.questions.map((x, i) => (
            <button
              key={x.id}
              className={`${i === idx ? 'current' : ''} ${isAnswered(attempt.answers[x.id]?.value ?? null) ? 'answered' : ''}`}
              onClick={() => go(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <main className={passage ? 'split' : 'single'}>
        {passage && (
          <article className="passage">
            {passage.kind && <div className="passage-kind">{passage.kind}</div>}
            <h3>{passage.title}</h3>
            {passage.image && <Svg markup={passage.image} className="passage-image" />}
            <RichParagraphs text={passage.body} />
          </article>
        )}
        <QuestionView
          key={q.id}
          q={q}
          value={attempt.answers[q.id]?.value ?? null}
          onChange={answer}
          readAloud={section.readAloud}
          seed={attempt.id}
        />
      </main>

      <footer className="player-nav">
        <button className="big-btn" disabled={idx === 0} onClick={() => go(idx - 1)}>
          ◀ Back
        </button>
        {last ? (
          <button className="big-btn primary" onClick={() => (unanswered ? setConfirmFinish(true) : finish())}>
            Finish ✓
          </button>
        ) : (
          <button className="big-btn primary" onClick={() => go(idx + 1)}>
            Next ▶
          </button>
        )}
      </footer>

      {confirmFinish && (
        <div className="modal-bg">
          <div className="modal">
            <h2>
              You haven't answered {unanswered} {unanswered === 1 ? 'question' : 'questions'}.
            </h2>
            <p>Do you want to go back and try them?</p>
            <div className="modal-btns">
              <button
                className="big-btn primary"
                onClick={() => {
                  setConfirmFinish(false)
                  go(test.questions.findIndex((x) => !isAnswered(attempt.answers[x.id]?.value ?? null)))
                }}
              >
                Go back
              </button>
              <button className="big-btn" onClick={finish}>
                Finish anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
