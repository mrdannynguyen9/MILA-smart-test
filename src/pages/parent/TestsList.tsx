import { Link } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { content, sectionOf } from '../../content'
import { inProgressAttempt, isFinished, mainAttempt } from '../../logic/schedule'
import { fmtDate, fmtDuration, pct, testKey } from '../../logic/util'

export function TestsList() {
  const { child, attempts, settings, saveSettings } = useReadyData()
  const toggleRetake = (key: string) =>
    saveSettings({
      ...settings,
      retakesAllowed: settings.retakesAllowed.includes(key) ? settings.retakesAllowed.filter((k) => k !== key) : [...settings.retakesAllowed, key],
    })
  return (
    <div className="parent-body">
      {child.activePrograms.map((pid) => {
        const p = content.programById[pid]
        if (!p) return null
        return (
          <section key={pid} className="panel">
            <h2>{p.title}</h2>
            <table className="tests-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Test</th>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Time</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {content.testsByProgram[pid].map((t) => {
                  const s = sectionOf(pid, t.section)!
                  const a = mainAttempt(attempts, pid, t.id)
                  const going = inProgressAttempt(attempts, pid, t.id)
                  const retakes = attempts.filter((x) => x.programId === pid && x.testId === t.id && x.isRetake && isFinished(x))
                  const key = testKey(pid, t.id)
                  return (
                    <tr key={t.id}>
                      <td>{t.bonus ? 'Bonus' : t.checkpoint ? '🏁' : t.order}</td>
                      <td>
                        <span style={{ color: s.color }}>{s.icon}</span> {a ? <Link to={`/parent/attempt/${a.id}`}>{t.title}</Link> : t.title}
                        {retakes.map((r) => (
                          <div key={r.id} className="muted small">
                            ↻ <Link to={`/parent/attempt/${r.id}`}>Retake {fmtDate(r.finishedAt!)}: {r.score}/{r.maxScore}</Link>
                          </div>
                        ))}
                      </td>
                      <td className="muted">{a ? fmtDate(a.finishedAt!) : going ? 'started' : ''}</td>
                      <td className="num">
                        {a?.status === 'done' && `${a.score}/${a.maxScore} (${pct(a.score ?? 0, a.maxScore ?? 1)}%)`}
                        {a?.status === 'submitted' && <span className="tag bad">To mark</span>}
                        {a?.status === 'marked' && `${a.marking?.total}/${a.marking?.max}`}
                      </td>
                      <td className="muted num">{a && t.kind === 'quiz' ? fmtDuration(Object.values(a.answers).reduce((x, r) => x + r.timeMs, 0)) : ''}</td>
                      <td>
                        <div className="row-btns">
                        <Link className="mini-btn" to={`/parent/preview/${pid}/${t.id}`}>👀 Preview</Link>
                        {a && t.kind === 'quiz' && (
                          <button className={`mini-btn ${settings.retakesAllowed.includes(key) ? 'on' : ''}`} onClick={() => toggleRetake(key)}>
                            {settings.retakesAllowed.includes(key) ? 'Retake allowed ✓' : 'Allow retake'}
                          </button>
                        )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        )
      })}
    </div>
  )
}
