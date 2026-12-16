import { Link, useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content, sectionOf, dayLabel } from '../content'
import { canStart, inProgressAttempt, mainAttempt } from '../logic/schedule'
import { stars } from '../components/Results'
import { startsOn } from '../logic/plan'

/** Every test, in order: finished ones show their score, future ones are locked. */
export function AllTests() {
  const { child, attempts, settings } = useReadyData()
  const nav = useNavigate()
  return (
    <div className="page all-tests">
      <header className="top-bar">
        <span className="hello">My tests</span>
        <Link to="/daily-test" className="small-link">◀ Daily Test</Link>
      </header>
      {child.activePrograms.map((pid) => {
        const p = content.programById[pid]
        if (!p || p.topics || p.routine || startsOn(child, pid)) return null
        return (
          <section key={pid}>
            <h2>{p.title}</h2>
            <div className="test-grid">
              {content.testsByProgram[pid].map((t) => {
                const s = sectionOf(pid, t.section)!
                const done = mainAttempt(attempts, pid, t.id)
                const open = canStart(pid, t.id, attempts, settings, child)
                const going = inProgressAttempt(attempts, pid, t.id)
                const locked = !done && !open
                const onClick = done ? () => nav(`/review/${done.id}`) : open ? () => nav(`/do/${pid}/${t.id}`) : undefined
                return (
                  <button key={t.id} className={`test-tile ${locked ? 'locked' : ''} ${open && !done ? 'today' : ''}`} style={{ ['--c' as string]: s.color }} disabled={locked} onClick={onClick}>
                    <span className="tile-day">{dayLabel(t)}</span>
                    <span className="tile-icon">{locked ? '🔒' : s.icon}</span>
                    <span className="tile-title">{t.title}</span>
                    <span className="tile-status">
                      {done
                        ? done.status === 'submitted'
                          ? '⏳ Being marked'
                          : done.status === 'marked'
                            ? `${done.marking?.total}/${done.marking?.max}`
                            : `${'★'.repeat(stars(done.score ?? 0, done.maxScore ?? 1))}${'☆'.repeat(3 - stars(done.score ?? 0, done.maxScore ?? 1))} ${done.score}/${done.maxScore}`
                        : going
                          ? 'Keep going ▶'
                          : open
                            ? p.onDemand ? 'Try it ▶' : 'Today ▶'
                            : ''}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
