import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content, sectionOf } from '../content'
import type { AnswerValue, Attempt, QuizTest } from '../types'
import { QuestionView } from '../components/QuestionView'
import { RichParagraphs, Svg } from '../components/Rich'
import { LearnIt } from '../components/LearnIt'
import { LessonSlides } from '../components/LessonSlides'
import { isAnswered, isCorrect } from '../logic/grade'
import { stopSpeaking } from '../logic/speech'
import { layoutOf } from '../logic/layout'

export function QuizPlayer({ test, initial }: { test: QuizTest; initial: Attempt }) {
  const nav = useNavigate()
  const { saveAttempt } = useReadyData()
  // Like NAPLAN: the timer shows from the start; the child may hide it, but it comes back for the last 5 minutes.
  const [timerHidden, setTimerHidden] = useState(false)
  const layout = useMemo(() => layoutOf(test), [test])
  const { seq, parts, real } = layout
  // Real test mode starts on the first question of part 1.
  const [attempt, setAttempt] = useState<Attempt>(() =>
    real && initial.part === undefined ? { ...initial, part: 0, currentIndex: seq[0] } : initial,
  )
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [checking, setChecking] = useState(false)
  const [showMap, setShowMap] = useState(false)
  // "Learn it" card before the first question of a new kind of question.
  const [showIntro, setShowIntro] = useState(
    () => !!(test.intro || test.lesson) && !Object.values(initial.answers).some((r) => isAnswered(r.value)) && initial.currentIndex === 0,
  )
  const section = sectionOf(test.programId, test.section)!
  const idx = Math.min(attempt.currentIndex, test.questions.length - 1)
  const pos = Math.max(0, seq.indexOf(idx))
  const q = test.questions[idx]
  const passage = q.passageId ? test.passages?.find((p) => p.id === q.passageId) : undefined
  const partNo = real ? Math.min(attempt.part ?? 0, parts.length - 1) : 0
  const part = parts[partNo]
  const flags = attempt.flags ?? []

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

  const commit = useCallback(
    (next: Attempt) => {
      latest.current = next
      setAttempt(next)
      saveAttempt(next)
      return next
    },
    [saveAttempt],
  )

  /** Adds time since the question was shown to its record, and saves. */
  const flushTime = useCallback(() => {
    const a = latest.current
    const qid = test.questions[Math.min(a.currentIndex, test.questions.length - 1)].id
    const add = Date.now() - shownAt.current
    shownAt.current = Date.now()
    const rec = a.answers[qid] ?? { value: null, correct: false, timeMs: 0 }
    return commit({ ...a, answers: { ...a.answers, [qid]: { ...rec, timeMs: rec.timeMs + add } } })
  }, [commit, test])

  // Save time when leaving the page.
  useEffect(() => () => void flushTime(), [flushTime])

  function answer(v: AnswerValue) {
    const a = latest.current
    const rec = a.answers[q.id] ?? { value: null, correct: false, timeMs: 0 }
    commit({ ...a, answers: { ...a.answers, [q.id]: { ...rec, value: v, correct: isCorrect(q, v) } } })
  }

  /** Go to a position in the display order. */
  function go(toPos: number, extra?: Partial<Attempt>) {
    stopSpeaking()
    const a = flushTime()
    commit({ ...a, ...extra, currentIndex: seq[toPos] })
    setShowMap(false)
    setChecking(false)
    window.scrollTo(0, 0)
  }

  function toggleFlag() {
    const a = latest.current
    const f = a.flags ?? []
    commit({ ...a, flags: f.includes(q.id) ? f.filter((x) => x !== q.id) : [...f, q.id] })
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

  const answered = (i: number) => isAnswered(attempt.answers[test.questions[i].id]?.value ?? null)
  const unanswered = test.questions.filter((x) => !isAnswered(attempt.answers[x.id]?.value ?? null)).length
  const usedMs = Object.values(attempt.answers).reduce((s, r) => s + r.timeMs, 0) + (Date.now() - shownAt.current)
  const leftMs = test.timeLimitMin * 60000 - usedMs
  const lastOfPart = pos === part.end - 1
  const lastOfTest = pos === seq.length - 1
  // Like the real test: the timer always shows in the last 5 minutes, even when turned off.
  const lastFive = leftMs < 5 * 60000
  const showTimer = !timerHidden || lastFive

  if (showIntro && test.lesson)
    return (
      <div className="page player" style={{ ['--c' as string]: section.color }}>
        <header className="player-bar">
          <button className="small-link" onClick={() => { flushTime(); nav(content.programById[test.programId]?.routine ? '/daily-learning' : '/') }}>
            ✕ Stop for now
          </button>
        </header>
        <LessonSlides
          slides={test.lesson}
          tag={`${section.icon} Today’s skill: ${test.title}`}
          seed={test.id}
          doneLabel={Object.values(attempt.answers).some((r) => isAnswered(r.value)) ? 'Back to the questions ▶' : `Start the ${test.questions.length} questions ▶`}
          onDone={() => { shownAt.current = Date.now(); setShowIntro(false) }}
        />
      </div>
    )

  if (showIntro && test.intro)
    return (
      <div className="page player" style={{ ['--c' as string]: section.color }}>
        <LearnIt title={test.intro.title} body={test.intro.body} onStart={() => { shownAt.current = Date.now(); setShowIntro(false) }} />
      </div>
    )

  if (checking)
    return (
      <CheckScreen
        layout={layout}
        partNo={partNo}
        test={test}
        attempt={attempt}
        color={section.color}
        onGoTo={(p) => go(p)}
        onBack={() => setChecking(false)}
        onNext={() => (lastOfTest ? finish() : go(parts[partNo + 1].start, { part: partNo + 1 }))}
      />
    )

  return (
    <div className="page player" style={{ ['--c' as string]: section.color }}>
      <header className="player-bar">
        <span className="bar-left">
          <button className="small-link" onClick={() => { flushTime(); nav(content.programById[test.programId]?.routine ? '/daily-learning' : '/') }}>
            ✕ Stop for now
          </button>
          {(test.intro || test.lesson) && (
            <button className="small-link" onClick={() => { flushTime(); setShowIntro(true) }}>
              💡 {test.lesson ? 'Lesson' : 'How to'}
            </button>
          )}
        </span>
        <button className="q-counter" onClick={() => setShowMap((s) => !s)}>
          Question {pos + 1} of {seq.length} ▾
        </button>
        {showTimer ? (
          <button
            className={`timer ${leftMs < 0 ? 'over' : lastFive ? 'low' : ''}`}
            onClick={() => !lastFive && setTimerHidden(true)}
            title={lastFive ? 'The timer stays on for the last 5 minutes' : 'Hide the timer'}
          >
            {leftMs < 0 ? "Time's up!" : `⏱ ${Math.floor(leftMs / 60000)}:${String(Math.floor((leftMs % 60000) / 1000)).padStart(2, '0')}`}
            {!lastFive && <span className="timer-hide"> ✕</span>}
          </button>
        ) : (
          <button className="small-link" onClick={() => setTimerHidden(false)}>⏱ Show timer</button>
        )}
      </header>
      <div className="progress">
        <div style={{ width: `${((pos + 1) / seq.length) * 100}%` }} />
      </div>
      {real && (
        <div className="part-label">
          Part {partNo + 1} of {parts.length}
          {part.title && `: ${part.title}`}
        </div>
      )}

      {showMap && (
        <div className="q-map">
          {seq.map((qi, p) => {
            const locked = real && (p < part.start || p >= part.end)
            return (
              <button
                key={qi}
                disabled={locked}
                className={`${p === pos ? 'current' : ''} ${answered(qi) ? 'answered' : ''} ${locked ? 'locked' : ''}`}
                onClick={() => go(p)}
              >
                {p + 1}
                {flags.includes(test.questions[qi].id) && <span className="map-flag">🚩</span>}
              </button>
            )
          })}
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
        <button className="big-btn" disabled={pos === part.start} onClick={() => go(pos - 1)}>
          ◀ Back
        </button>
        {real && (
          <button className={`big-btn flag-btn ${flags.includes(q.id) ? 'on' : ''}`} onClick={toggleFlag} aria-pressed={flags.includes(q.id)}>
            🚩 {flags.includes(q.id) ? 'Flagged' : 'Flag'}
          </button>
        )}
        {real && lastOfPart ? (
          <button className="big-btn primary" onClick={() => { flushTime(); setChecking(true) }}>
            {lastOfTest ? 'Check and finish ✓' : `End of Part ${partNo + 1} ▶`}
          </button>
        ) : lastOfTest ? (
          <button className="big-btn primary" onClick={() => (unanswered ? setConfirmFinish(true) : finish())}>
            Finish ✓
          </button>
        ) : (
          <button className="big-btn primary" onClick={() => go(pos + 1)}>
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
                  go(seq.findIndex((qi) => !answered(qi)))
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

/** "Check your answers" at the end of each part, like the real test's review screen. */
function CheckScreen({
  layout,
  partNo,
  test,
  attempt,
  color,
  onGoTo,
  onBack,
  onNext,
}: {
  layout: ReturnType<typeof layoutOf>
  partNo: number
  test: QuizTest
  attempt: Attempt
  color: string
  onGoTo: (pos: number) => void
  onBack: () => void
  onNext: () => void
}) {
  const [filter, setFilter] = useState<'all' | 'open' | 'flagged'>('all')
  const part = layout.parts[partNo]
  const isLast = partNo === layout.parts.length - 1
  const flags = attempt.flags ?? []
  const rows = []
  for (let p = part.start; p < part.end; p++) {
    const qq = test.questions[layout.seq[p]]
    const done = isAnswered(attempt.answers[qq.id]?.value ?? null)
    const flagged = flags.includes(qq.id)
    if (filter === 'open' && done) continue
    if (filter === 'flagged' && !flagged) continue
    rows.push({ p, done, flagged })
  }
  let open = 0
  let flaggedCount = 0
  for (let p = part.start; p < part.end; p++) {
    const qq = test.questions[layout.seq[p]]
    if (!isAnswered(attempt.answers[qq.id]?.value ?? null)) open++
    if (flags.includes(qq.id)) flaggedCount++
  }
  return (
    <div className="page player check-screen" style={{ ['--c' as string]: color }}>
      <h1>Check your answers{layout.parts.length > 1 ? `: Part ${partNo + 1}` : ''}</h1>
      <p className="blurb">
        {open ? `You have ${open} question${open === 1 ? '' : 's'} not answered. ` : 'You answered every question. '}
        {flaggedCount ? `${flaggedCount} ${flaggedCount === 1 ? 'is' : 'are'} flagged. ` : ''}
        Tap a number to go back to it.
      </p>
      <div className="seg center-seg">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All</button>
        <button className={filter === 'open' ? 'on' : ''} onClick={() => setFilter('open')}>Not answered ({open})</button>
        <button className={filter === 'flagged' ? 'on' : ''} onClick={() => setFilter('flagged')}>Flagged ({flaggedCount})</button>
      </div>
      <div className="check-grid">
        {rows.map(({ p, done, flagged }) => (
          <button key={p} className={`check-cell ${done ? 'done' : 'open'}`} onClick={() => onGoTo(p)}>
            <strong>{p + 1}</strong>
            <span>{flagged ? '🚩' : done ? '✓' : '—'}</span>
          </button>
        ))}
        {!rows.length && <p className="muted">Nothing here.</p>}
      </div>
      <div className="check-warning">
        {isLast
          ? 'When you finish, your answers are handed in and you can’t change them.'
          : `When you go on to Part ${partNo + 2}, you can’t come back to Part ${partNo + 1}.`}
      </div>
      <div className="modal-btns">
        <button className="big-btn" onClick={onBack}>◀ Go back and check</button>
        <button className="big-btn primary" onClick={onNext}>{isLast ? 'Finish the test ✓' : `Go on to Part ${partNo + 2} ▶`}</button>
      </div>
    </div>
  )
}
