import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content } from '../content'
import type { AnswerValue, Attempt, Program, Section } from '../types'
import { inProgressAttempt } from '../logic/schedule'
import { isAnswered, isCorrect } from '../logic/grade'
import { startsOn } from '../logic/plan'
import { testKey } from '../logic/util'
import { QuestionView } from '../components/QuestionView'
import { RichParagraphs, Rich, Svg } from '../components/Rich'

/** Practice programs (topic tiles) this child has turned on. */
export function practicePrograms(activePrograms: string[], child: Parameters<typeof startsOn>[0]) {
  return activePrograms.map((id) => content.programById[id]).filter((p): p is Program => !!p?.topics && !startsOn(child, p.id))
}

/** Percent right on some skills, across every test the child has done (undefined if under 3 answers). */
function skillPct(attempts: Attempt[], skills: string[], types?: string[]) {
  let right = 0
  let total = 0
  for (const a of attempts) {
    const t = content.getTest(a.programId, a.testId)
    if (t?.kind !== 'quiz') continue
    for (const q of t.questions) {
      if (!skills.includes(q.skill) || (types && !types.includes(q.type)) || !a.answers[q.id]) continue
      total++
      if (a.answers[q.id].correct) right++
    }
  }
  return total >= 3 ? Math.round((100 * right) / total) : undefined
}

/** How many topics are marked "Good to practise" (weak on the related skills in other tests). */
export function topicsToPractise(programs: Program[], attempts: Attempt[]) {
  let n = 0
  for (const p of programs)
    for (const s of p.sections) {
      const pct = s.relatedSkills ? skillPct(attempts, s.relatedSkills, s.relatedTypes) : undefined
      if (pct !== undefined && pct < 70) n++
    }
  return n
}

const best = (attempts: Attempt[], programId: string, testId: string) =>
  attempts
    .filter((a) => a.programId === programId && a.testId === testId && a.status === 'done')
    .reduce<Attempt | undefined>((b, a) => (!b || (a.score ?? 0) > (b.score ?? 0) ? a : b), undefined)

/** /practice: one tile per topic. */
export function PracticeHome() {
  const { child, attempts } = useReadyData()
  const programs = practicePrograms(child.activePrograms, child)
  return (
    <div className="page practice">
      <header className="top-bar">
        <span className="hello">🧩 Practice</span>
        <Link to="/" className="small-link">◀ Home</Link>
      </header>
      <p className="muted">Pick something to get better at. Learn it first, then practise as many times as you like.</p>
      {programs.length === 0 && <p className="muted center">No practice topics turned on yet. Ask Mum or Dad!</p>}
      {programs.map((p) => (
        <div key={p.id} className="topic-grid">
          {p.sections.map((s) => (
            <TopicTile key={s.id} program={p} topic={s} attempts={attempts} seen={child.lessonsSeen?.includes(testKey(p.id, s.id)) ?? false} />
          ))}
        </div>
      ))}
    </div>
  )
}

function TopicTile({ program, topic, attempts, seen }: { program: Program; topic: Section; attempts: Attempt[]; seen: boolean }) {
  const sets = content.testsByProgram[program.id].filter((t) => t.section === topic.id)
  const done = sets.filter((t) => best(attempts, program.id, t.id)).length
  const weak = topic.relatedSkills ? skillPct(attempts, topic.relatedSkills, topic.relatedTypes) : undefined
  return (
    <Link to={`/practice/${program.id}/${topic.id}`} className="topic-tile" style={{ ['--c' as string]: topic.color }}>
      <span className="topic-icon">{topic.icon}</span>
      <strong>{topic.name}</strong>
      <small className="muted">
        {seen ? '📘 Learnt ✓' : '📘 Learn'} · ✏️ {done}/{sets.length} practised
      </small>
      {weak !== undefined && weak < 70 && <span className="topic-badge">⭐ Good to practise</span>}
    </Link>
  )
}

/** /practice/:programId/:topicId — Learn + the practice sets. */
export function PracticeTopic() {
  const { programId = '', topicId = '' } = useParams()
  const { child, attempts } = useReadyData()
  const nav = useNavigate()
  const program = content.programById[programId]
  const topic = program?.sections.find((s) => s.id === topicId)
  if (!program?.topics || !topic) return <Navigate to="/practice" replace />
  const lesson = content.getLesson(programId, topicId)
  const sets = content.testsByProgram[programId].filter((t) => t.section === topicId)
  const seen = child.lessonsSeen?.includes(testKey(programId, topicId))
  return (
    <div className="page practice" style={{ ['--c' as string]: topic.color }}>
      <header className="top-bar">
        <span className="hello">{topic.icon} {topic.name}</span>
        <Link to="/practice" className="small-link">◀ Practice</Link>
      </header>
      {lesson && (
        <button className="topic-learn" onClick={() => nav(`/learn/${programId}/${topicId}`)}>
          <span className="topic-icon">📘</span>
          <span>
            <strong>Learn</strong>
            <small className="muted">{seen ? 'Done ✓ Look again any time.' : `${lesson.slides.length} short pages with pictures. Start here!`}</small>
          </span>
          <span className="go">▶</span>
        </button>
      )}
      <h3>✏️ Practise</h3>
      <div className="topic-sets">
        {sets.map((t) => {
          const b = best(attempts, programId, t.id)
          const going = inProgressAttempt(attempts, programId, t.id)
          const tries = attempts.filter((a) => a.programId === programId && a.testId === t.id && a.status === 'done').length
          return (
            <div key={t.id} className="topic-set">
              <span>
                <strong>{t.title.replace(`${topic.name} · `, '')}</strong>
                <small className="muted">
                  {t.kind === 'quiz' ? `${t.questions.length} questions` : ''}
                  {b ? ` · best ${b.score}/${b.maxScore}${tries > 1 ? ` (${tries} tries)` : ''}` : ''}
                </small>
              </span>
              {b && <Link to={`/review/${b.id}`} className="small-link">Answers</Link>}
              <button className="big-btn" onClick={() => nav(`/do/${programId}/${t.id}`)}>
                {going ? 'Keep going ▶' : b ? 'Again ▶' : 'Start ▶'}
              </button>
            </div>
          )
        })}
      </div>
      <p className="muted">There's a timer, like in the real test, but take your time: practice is for learning.</p>
    </div>
  )
}

/** /learn/:programId/:topicId — the lesson, one slide at a time, with quick checks. */
export function LessonView() {
  const { programId = '', topicId = '' } = useParams()
  const { child, saveChild } = useReadyData()
  const nav = useNavigate()
  const lesson = content.getLesson(programId, topicId)
  const topic = content.programById[programId]?.sections.find((s) => s.id === topicId)
  const [i, setI] = useState(0)
  const [answer, setAnswer] = useState<AnswerValue>(null)
  const [checked, setChecked] = useState(false)
  if (!lesson || !topic) return <Navigate to="/practice" replace />
  const slide = lesson.slides[i]
  const last = i === lesson.slides.length - 1
  const q = slide.check
  const go = (n: number) => {
    setI(n)
    setAnswer(null)
    setChecked(false)
    window.scrollTo(0, 0)
  }
  function finish() {
    const key = testKey(programId, topicId)
    if (!child.lessonsSeen?.includes(key)) saveChild({ ...child, lessonsSeen: [...(child.lessonsSeen ?? []), key] })
    nav(`/practice/${programId}/${topicId}`, { replace: true })
  }
  const right = q && checked ? isCorrect(q, answer) : false
  return (
    <div className="page lesson" style={{ ['--c' as string]: topic.color }}>
      <header className="top-bar">
        <Link to={`/practice/${programId}/${topicId}`} className="small-link">✕ Close</Link>
        <span className="lesson-dots">
          {lesson.slides.map((_, n) => <span key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />)}
        </span>
        <span className="muted">{i + 1} / {lesson.slides.length}</span>
      </header>
      <main className="lesson-slide">
        <div className="learn-tag">{topic.icon} {lesson.title}</div>
        <h1>{slide.title}</h1>
        {slide.image && <Svg markup={slide.image} className="lesson-image" />}
        <div className="learn-body"><RichParagraphs text={slide.body} /></div>
        {q && (
          <div className={`lesson-check ${checked ? (right ? 'right' : 'wrong') : ''}`}>
            <div className="learn-tag">✋ Try it</div>
            <QuestionView key={`${i}-${checked}`} q={q} value={answer} onChange={setAnswer} seed={`${lesson.id}-${i}`} review={checked} readAloud={topic.readAloud} />
            {!checked ? (
              <button className="big-btn" disabled={!isAnswered(answer)} onClick={() => setChecked(true)}>Check</button>
            ) : (
              <div className="check-result">
                <strong>{right ? '✅ Yes, that’s right!' : '❌ Not quite.'}</strong>
                <p><Rich text={q.explanation} /></p>
                {!right && <button className="small-link" onClick={() => { setAnswer(null); setChecked(false) }}>Try again</button>}
              </div>
            )}
          </div>
        )}
      </main>
      <footer className="player-nav">
        <button className="big-btn" disabled={i === 0} onClick={() => go(i - 1)}>◀ Back</button>
        {last ? (
          <button className="big-btn primary" onClick={finish}>I've learnt it ✓</button>
        ) : (
          <button className="big-btn primary" onClick={() => go(i + 1)}>Next ▶</button>
        )}
      </footer>
    </div>
  )
}
