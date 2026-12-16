import { Link, useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { content } from '../../content'
import { activitiesFor, doneToday, learningStreak, recordsOf, skillToday, tasksToday } from '../../logic/learning'
import { fmtLongDay, startsOn } from '../../logic/plan'
import { dayKey } from '../../logic/util'

/** 🌱 Today's learning: the day's tasks in order, one "Start next" button, done when every task is ticked. */
export function LearningToday({ showHome }: { showHome?: boolean }) {
  const nav = useNavigate()
  const { child, attempts, settings } = useReadyData()
  const tasks = tasksToday(child, attempts, settings)
  const skill = skillToday(child, attempts, settings)
  const skillTitle = skill.kind === 'ready' ? skill.test.title : skill.kind === 'done-today' ? skill.doneTest.title : undefined
  const soon = activitiesFor(child).filter((a) => !a.ready)
  const done = tasks.filter((t) => doneToday(attempts, t.id))
  const next = tasks.find((t) => !doneToday(attempts, t.id))
  const streak = learningStreak(attempts)
  const practiceOn = child.activePrograms.some((p) => content.programById[p]?.topics && !startsOn(child, p))
  const todayRecord = (id: string) => recordsOf(attempts, id as never).find((a) => dayKey(a.finishedAt!) === dayKey(Date.now()))

  return (
    <div className="page learn-today">
      <header className="top-bar">
        {showHome ? <Link to="/" className="small-link">◀ Home</Link> : <span className="hello">{child.avatar} Hi, {child.name}!</span>}
        <span className="top-links">
          <Link to="/parent" className="icon-btn" aria-label="Parent area">👤</Link>
        </span>
      </header>

      <section className="learn-head">
        <h1>🌱 Today’s learning</h1>
        <p className="muted">{fmtLongDay()}</p>
        <div className="learn-progress" aria-label={`${done.length} of ${tasks.length} done`}>
          <div style={{ width: `${tasks.length ? (100 * done.length) / tasks.length : 0}%` }} />
        </div>
        <p className="learn-count">
          <strong>{done.length} of {tasks.length}</strong> done{next ? ` · ${tasks.length - done.length} to go` : ''}
          {streak > 0 && <> · 🔥 {streak} day{streak === 1 ? '' : 's'} in a row</>}
        </p>
      </section>

      {next ? (
        <div className="today-card learn-next">
          <div className="day-label">Next up</div>
          <div className="big-emoji">{next.icon}</div>
          <h1>{next.name}</h1>
          <p className="blurb">{next.id === 'skill' && skillTitle ? `Today: ${skillTitle}. ` : ''}{next.blurb}</p>
          <p className="muted">About {next.minutes}</p>
          <button className="start-btn" onClick={() => nav(`/dl/${next.id}`)}>START ▶</button>
        </div>
      ) : (
        <div className="today-card done">
          <div className="big-emoji">🎉</div>
          <h1>All done today!</h1>
          <p className="blurb">You finished every task. See you tomorrow!</p>
        </div>
      )}

      <ol className="task-list">
        {tasks.map((t) => {
          const isDone = doneToday(attempts, t.id)
          const rec = todayRecord(t.id)
          return (
            <li key={t.id} className={`task ${isDone ? 'done' : t === next ? 'current' : ''}`}>
              <span className="task-icon">{isDone ? '✅' : t.icon}</span>
              <span className="task-name">
                <strong>{t.name}</strong>
                <small className="muted">{t.id === 'skill' && skillTitle ? `${skillTitle} · ` : ''}{t.minutes}</small>
              </span>
              {isDone && rec ? (
                <Link className="small-link" to={t.id === 'skill' ? `/review/${rec.id}` : `/dl-review/${rec.id}`}>Review</Link>
              ) : t === next ? (
                <button className="mini-btn" onClick={() => nav(`/dl/${t.id}`)}>Start ▶</button>
              ) : (
                <span className="muted">Next after this</span>
              )}
            </li>
          )
        })}
        {soon.map((t) => (
          <li key={t.id} className="task soon">
            <span className="task-icon">{t.icon}</span>
            <span className="task-name">
              <strong>{t.name}</strong>
              <small className="muted">Coming soon</small>
            </span>
          </li>
        ))}
      </ol>

      {practiceOn && (
        <Link to="/practice" className="ondemand-card practice-card">
          <div>
            <strong>🧩 Learn & practise</strong>
            <p className="muted">Short lessons and practice on tricky topics, like money and ordering numbers.</p>
          </div>
          <span className="big-btn">Open ▶</span>
        </Link>
      )}
    </div>
  )
}
