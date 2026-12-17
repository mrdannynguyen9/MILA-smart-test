import { useState } from 'react'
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
  const [filter, setFilter] = useState<'all' | 'done' | 'todo'>('all')
  // A test counts as finished once any attempt at it is finished (retakes and practice included).
  const finished = (pid: string, tid: string) => attempts.some((x) => x.programId === pid && x.testId === tid && isFinished(x))
  // When it was last finished (retakes included), to list finished tests latest first.
  const lastDone = (pid: string, tid: string) =>
    Math.max(0, ...attempts.filter((x) => x.programId === pid && x.testId === tid && isFinished(x)).map((x) => x.finishedAt ?? 0))
  const programs = child.activePrograms.filter((pid) => content.programById[pid] && !content.programById[pid].routine)
  const all = programs.flatMap((pid) => content.testsByProgram[pid].map((t) => ({ pid, t })))
  const doneCount = all.filter(({ pid, t }) => finished(pid, t.id)).length
  return (
    <div className="parent-body">
      <div className="seg tests-filter">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All tests ({all.length})</button>
        <button className={filter === 'done' ? 'on' : ''} onClick={() => setFilter('done')}>Finished ({doneCount})</button>
        <button className={filter === 'todo' ? 'on' : ''} onClick={() => setFilter('todo')}>Not finished ({all.length - doneCount})</button>
      </div>
      {programs.map((pid) => {
        const p = content.programById[pid]
        const tests = content.testsByProgram[pid].filter((t) => filter === 'all' || (filter === 'done') === finished(pid, t.id))
        if (filter === 'done') tests.sort((x, y) => lastDone(pid, y.id) - lastDone(pid, x.id))
        const done = content.testsByProgram[pid].filter((t) => finished(pid, t.id)).length
        return (
          <details key={pid} className="panel tests-group" open>
            <summary>
              <h2>{p.title}</h2>
              <span className="muted">{done} of {content.testsByProgram[pid].length} finished</span>
            </summary>
            {tests.length === 0 ? (
              <p className="muted">{filter === 'done' ? 'None finished yet.' : 'All finished!'}</p>
            ) : (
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
                {tests.map((t) => {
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
            )}
          </details>
        )
      })}
    </div>
  )
}
