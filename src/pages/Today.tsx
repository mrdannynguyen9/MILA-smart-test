import { Link, useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content, sectionOf } from '../content'
import { canStart, inProgressAttempt, mainAttempt, streak, todayFor, type TodayState } from '../logic/schedule'
import type { Test } from '../types'
import { testKey } from '../logic/util'
import { countdown, fmtLongDay, startsOn, yearName } from '../logic/plan'
import { doneToday, learningStreak, tasksToday } from '../logic/learning'
import { LearningToday } from './learning/LearningToday'
import { practicePrograms, topicsToPractise } from './Practice'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

/** Programs turned on for the child and already started, split by home tile. */
function areas(child: ReturnType<typeof useReadyData>['child']) {
  const programs = child.activePrograms.map((id) => content.programById[id]).filter((p) => p && !startsOn(child, p.id))
  return { test: programs.filter((p) => p.area !== 'learning'), learning: programs.filter((p) => p.area === 'learning') }
}

/**
 * Home: 📝 Daily Test, 🌱 Daily Learning and 🧩 Learn & practise (topics to work on what the tests show is
 * tricky). With only one of Daily Test / Daily Learning turned on, it opens that one directly (with practice as a card).
 */
export function Today() {
  const { child, children, attempts, settings, deviceRole } = useReadyData()
  const { test, learning } = areas(child)
  const hasRoutine = learning.some((p) => p.routine)
  if (!hasRoutine) return <TestToday />
  if (!test.length) return <LearningToday />

  // Daily Test progress: daily programs done today.
  const daily = test.filter((p) => !p.onDemand)
  const states = daily.map((p) => todayFor(p.id, attempts, settings, child))
  const testDone = states.filter((s) => s.kind === 'done-today').length
  const testTotal = testDone + states.filter((s) => s.kind === 'ready').length
  // Daily Learning progress.
  const tasks = tasksToday(child, attempts, settings)
  const learnDone = tasks.filter((t) => doneToday(attempts, t.id)).length
  const lStreak = learningStreak(attempts, Date.now(), child)
  const practice = practicePrograms(child.activePrograms, child)
  const toPractise = topicsToPractise(practice, attempts)

  return (
    <div className="page today home">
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
          <Link to="/parent" className="icon-btn" aria-label="Parent area">👤</Link>
        </span>
      </header>
      <p className="muted center">{fmtLongDay()}</p>
      <div className="home-tiles">
        {test.length > 0 && (
          <Link to="/daily-test" className={`home-tile ${testTotal && testDone >= testTotal ? 'all-done' : ''}`}>
            <span className="home-icon">📝</span>
            <strong>Daily Test</strong>
            <span className="home-status">
              {testTotal === 0 ? 'Nothing today' : testDone >= testTotal ? 'All done today ✓' : `${testTotal - testDone} to do today`}
            </span>
          </Link>
        )}
        {hasRoutine && (
          <Link to="/daily-learning" className={`home-tile learn ${tasks.length && learnDone >= tasks.length ? 'all-done' : ''}`}>
            <span className="home-icon">🌱</span>
            <strong>Daily Learning</strong>
            <span className="home-status">
              {learnDone >= tasks.length ? 'All done today ✓' : `${learnDone} of ${tasks.length} done`}
              {lStreak > 0 && ` · 🔥 ${lStreak}`}
            </span>
          </Link>
        )}
        {practice.length > 0 && (
          <Link to="/practice" className="home-tile practise">
            <span className="home-icon">🧩</span>
            <strong>Learn & practise</strong>
            <span className="home-status">
              {toPractise > 0 ? `⭐ ${toPractise} topic${toPractise > 1 ? 's' : ''} to practise` : 'Work on tricky topics'}
            </span>
          </Link>
        )}
      </div>
    </div>
  )
}

/** 📝 Daily Test: today's tests (what the home screen showed before the tiles). */
export function TestToday({ showHome }: { showHome?: boolean }) {
  const { child, children, attempts, settings, deviceRole } = useReadyData()
  const days = streak(attempts)
  // Programs whose start date hasn't come yet stay hidden from the child; Daily Learning programs live on their own page.
  const { test: programs, learning } = areas(child)
  // Daily programs get today's task (Full Tests first, the real-test practice); on-demand ones are a card underneath.
  const daily = programs.filter((p) => !p.onDemand).sort((a, b) => Number(!!b.realMode) - Number(!!a.realMode))
  const optional = programs.filter((p) => p.onDemand && !p.topics)
  // Practice topics have their own home tile; when this page is the home screen they are a card here.
  const hasPractice = !showHome && learning.some((p) => p.topics)

  // Bonus practice and retakes the parent allowed — shown under today's task.
  const extras: { test: Test; label: string }[] = []
  for (const p of programs) {
    for (const t of content.testsByProgram[p.id]) {
      if (t.bonus && !mainAttempt(attempts, p.id, t.id)) extras.push({ test: t, label: 'Bonus practice' })
      else if (settings.retakesAllowed.includes(testKey(p.id, t.id)) && canStart(p.id, t.id, attempts, settings, child))
        extras.push({ test: t, label: 'Try again' })
    }
  }

  return (
    <div className="page today">
      <header className="top-bar">
        {showHome ? (
          <Link to="/" className="small-link">◀ Home</Link>
        ) : (
          <span className="hello">
            <span className="avatar-big">{child.avatar}</span> {greeting()}, {child.name}!
          </span>
        )}
        <span className="top-links">
          {children.length > 1 && !showHome &&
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
      {daily.map((p) => (
        <ProgramCard key={p.id} programId={p.id} state={todayFor(p.id, attempts, settings, child)} showTitle={daily.length > 1} />
      ))}

      {extras.map(({ test, label }) => (
        <ExtraCard key={test.programId + test.id} test={test} label={label} />
      ))}

      {hasPractice && (
        <Link to="/practice" className="ondemand-card practice-card">
          <div>
            <strong>🧩 Practice</strong>
            <p className="muted">Learn and practise tricky topics, like money and ordering numbers.</p>
          </div>
          <span className="big-btn">Open ▶</span>
        </Link>
      )}

      {optional.map((p) => (
        <OnDemandCard key={p.id} programId={p.id} />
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
  const { attempts, child, settings } = useReadyData()
  const p = content.programById[programId]
  const left = settings.showCountdown ? countdown(child, p) : undefined
  const dateLine = (
    <p className="date-line">
      Today is {fmtLongDay()}
      {left && <> · {left}</>}
    </p>
  )
  const title = showTitle && <div className="card-program">{p.shortTitle}</div>

  if (state.kind === 'ready') {
    const s = sectionOf(programId, state.test.section)!
    const resume = state.resume ?? inProgressAttempt(attempts, programId, state.test.id)
    return (
      <div className="today-card" style={{ ['--c' as string]: s.color }}>
        {title}
        <div className="day-label">
          {state.test.checkpoint ? '🏁 Monthly checkpoint test' : p.ongoing ? `Day ${state.dayNumber}` : `Day ${state.dayNumber} of ${state.total}`}
        </div>
        {dateLine}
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
        {dateLine}
        <p className="blurb">
          {state.doneTest.kind === 'quiz' ? `You got ${a.score} out of ${a.maxScore} (${Math.round((100 * (a.score ?? 0)) / (a.maxScore || 1))}%). ` : waiting ? 'Your writing is being marked. ' : 'Your writing has been marked! '}
          See you tomorrow.
        </p>
        <Link className="big-btn" to={`/review/${a.id}`}>
          {state.doneTest.kind === 'quiz' ? 'Look at my answers' : waiting ? 'See my writing' : 'See my marks'}
        </Link>
        {state.next && !p.hideTomorrow && <p className="muted">Tomorrow: {sectionOf(programId, state.next.section)?.name}</p>}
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
  if (state.kind === 'more-coming')
    return (
      <div className="today-card done">
        {title}
        <div className="big-emoji">🎉</div>
        <h1>You've done all of them so far!</h1>
        <p className="blurb">New {p.shortTitle.toLowerCase()} practice is on its way. Great work!</p>
        <Link className="big-btn" to="/tests">See all my tests</Link>
      </div>
    )
  if (state.kind === 'wait-year') {
    const started = attempts.some((a) => a.programId === programId)
    const yr = yearName(p.stages?.find((x) => x.id === state.next.stage)?.yearLevel)
    if (!started)
      return (
        <div className="today-card done">
          {title}
          <div className="big-emoji">🌱</div>
          <h1>{p.shortTitle} practice starts in {yr}</h1>
          <p className="blurb">Something to look forward to!</p>
        </div>
      )
    return (
      <div className="today-card done">
        {title}
        <div className="big-emoji">🏅</div>
        <h1>You finished this year's {p.shortTitle.toLowerCase()} practice!</h1>
        <p className="blurb">The next part starts when you're in {yr}.</p>
      </div>
    )
  }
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

/** Optional: practice exams to try any time. Never shown as today's task. */
function OnDemandCard({ programId }: { programId: string }) {
  const nav = useNavigate()
  const { attempts, settings, child } = useReadyData()
  const p = content.programById[programId]
  const state = todayFor(programId, attempts, settings, child)
  if (state.kind !== 'on-demand') return null
  const next = state.resume ? content.getTest(programId, state.resume.testId) : state.untried[0]
  return (
    <div className="ondemand-card">
      <div>
        <strong>🎯 {p.title}</strong>
        <p className="muted">
          {state.resume
            ? `You started ${next?.title}. Carry on any time.`
            : state.untried.length
              ? `Real exam level, just to try. ${state.untried.length} part${state.untried.length === 1 ? '' : 's'} you haven't tried yet.`
              : "You've tried them all. New papers are coming!"}
        </p>
      </div>
      {next && (
        <button className="big-btn" onClick={() => nav(`/do/${programId}/${next.id}`)}>
          {state.resume ? 'Keep going ▶' : 'Try one ▶'}
        </button>
      )}
      <Link to="/tests" className="small-link">See all</Link>
    </div>
  )
}
