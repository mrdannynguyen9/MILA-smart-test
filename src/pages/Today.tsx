import { Link, useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content, sectionOf } from '../content'
import { canStart, inProgressAttempt, mainAttempt, streak, todayFor, type TodayState } from '../logic/schedule'
import type { Test } from '../types'
import { testKey } from '../logic/util'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function Today() {
  const { child, children, attempts, settings, deviceRole } = useReadyData()
  const days = streak(attempts)
  const programs = child.activePrograms.map((id) => content.programById[id]).filter(Boolean)

  // Bonus practice and retakes the parent allowed — shown under today's task.
  const extras: { test: Test; label: string }[] = []
  for (const p of programs) {
    for (const t of content.testsByProgram[p.id]) {
      if (t.bonus && !mainAttempt(attempts, p.id, t.id)) extras.push({ test: t, label: 'Bonus practice' })
      else if (settings.retakesAllowed.includes(testKey(p.id, t.id)) && canStart(p.id, t.id, attempts, settings))
        extras.push({ test: t, label: 'Try again' })
    }
  }

  return (
    <div className="page today">
      <header className="top-bar">
        <span className="hello">
          <span className="avatar-big">{child.avatar}</span> {greeting()}, {child.name}!
        </span>
        <span className="top-links">
          {children.length > 1 &&
            (deviceRole === 'shared' ? (
              <Link to="/who" className="switch-btn">🔄 Switch child</Link>
            ) : (
              <Link to="/who" className="small-link">Not {child.name}?</Link>
            ))}
          <Link to="/tests" className="small-link">All tests</Link>
          <Link to="/parent" className="icon-btn" aria-label="Parent area">👤</Link>
        </span>
      </header>

      {programs.length === 0 && <p className="muted center">No tests turned on yet. Ask Mum or Dad!</p>}
      {programs.map((p) => (
        <ProgramCard key={p.id} programId={p.id} state={todayFor(p.id, attempts, settings)} showTitle={programs.length > 1} />
      ))}

      {extras.map(({ test, label }) => (
        <ExtraCard key={test.programId + test.id} test={test} label={label} />
      ))}

      {days > 0 && (
        <p className="streak">
          🔥 {days} {days === 1 ? 'day' : 'days'} in a row
        </p>
      )}
    </div>
  )
}

function ProgramCard({ programId, state, showTitle }: { programId: string; state: TodayState; showTitle: boolean }) {
  const nav = useNavigate()
  const { attempts } = useReadyData()
  const p = content.programById[programId]
  const title = showTitle && <div className="card-program">{p.shortTitle}</div>

  if (state.kind === 'ready') {
    const s = sectionOf(programId, state.test.section)!
    const resume = state.resume ?? inProgressAttempt(attempts, programId, state.test.id)
    return (
      <div className="today-card" style={{ ['--c' as string]: s.color }}>
        {title}
        <div className="day-label">
          Day {state.dayNumber} of {state.total}
        </div>
        <div className="section-label">
          <span className="section-icon">{s.icon}</span> {s.name}
        </div>
        <h1 className="test-title">{state.test.title}</h1>
        <p className="blurb">{state.test.blurb}</p>
        <p className="muted">About {state.test.timeLimitMin} minutes</p>
        <button className="start-btn" onClick={() => nav(`/do/${programId}/${state.test.id}`)}>
          {resume ? 'Keep going ▶' : 'START ▶'}
        </button>
      </div>
    )
  }
  if (state.kind === 'done-today') {
    const a = state.doneAttempt
    const waiting = a.status === 'submitted'
    return (
      <div className="today-card done">
        {title}
        <div className="big-emoji">⭐</div>
        <h1>All done for today!</h1>
        <p className="blurb">
          {state.doneTest.kind === 'quiz' ? `You got ${a.score} out of ${a.maxScore}. ` : waiting ? 'Your writing is being marked. ' : 'Your writing has been marked! '}
          See you tomorrow.
        </p>
        <Link className="big-btn" to={`/review/${a.id}`}>
          {state.doneTest.kind === 'quiz' ? 'Look at my answers' : waiting ? 'See my writing' : 'See my marks'}
        </Link>
        {state.next && <p className="muted">Tomorrow: {sectionOf(programId, state.next.section)?.name}</p>}
      </div>
    )
  }
  if (state.kind === 'paused')
    return (
      <div className="today-card done">
        {title}
        <div className="big-emoji">🌴</div>
        <h1>Day off!</h1>
        <p className="blurb">No test today. Have fun!</p>
      </div>
    )
  if (state.kind === 'finished')
    return (
      <div className="today-card done">
        {title}
        <div className="big-emoji">🏆</div>
        <h1>You finished all {state.total} days!</h1>
        <p className="blurb">Amazing work. You're ready!</p>
        <Link className="big-btn" to="/tests">See all my tests</Link>
      </div>
    )
  return null
}

function ExtraCard({ test, label }: { test: Test; label: string }) {
  const nav = useNavigate()
  const s = sectionOf(test.programId, test.section)!
  return (
    <button className="extra-card" style={{ ['--c' as string]: s.color }} onClick={() => nav(`/do/${test.programId}/${test.id}`)}>
      <span className="section-icon">{s.icon}</span>
      <span>
        <small>{label}</small>
        <strong>{test.title}</strong>
      </span>
      <span className="go">▶</span>
    </button>
  )
}
