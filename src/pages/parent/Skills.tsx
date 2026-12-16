import { useReadyData } from '../../data/AppData'
import { content } from '../../content'
import { skillStats } from '../../logic/stats'

export function Skills() {
  const { child, attempts } = useReadyData()
  return (
    <div className="parent-body">
      {child.activePrograms.map((pid) => {
        const p = content.programById[pid]
        if (!p || p.routine) return null
        const stats = skillStats(pid, attempts)
        return (
          <section key={pid} className="panel">
            <h2>{p.title}</h2>
            <p className="muted">Based on the first try of each test. Weakest skills first.</p>
            {stats.length === 0 && <p>No finished tests yet.</p>}
            {p.sections.map((s) => {
              const rows = stats.filter((x) => x.section === s.id).sort((a, b) => a.pct - b.pct)
              if (!rows.length) return null
              return (
                <div key={s.id} className="skill-group">
                  <h3>
                    {s.icon} {s.name}
                  </h3>
                  <table className="skill-table">
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.skill}>
                          <td>{r.label}</td>
                          <td className="bar-cell">
                            <span className="bar">
                              <span style={{ width: `${r.pct}%`, background: s.color }} />
                            </span>
                          </td>
                          <td className="num">{r.pct}%</td>
                          <td className="muted num">
                            {r.right}/{r.total}
                          </td>
                          <td>{r.total < 3 ? <span className="muted">few questions</span> : r.pct < 60 ? <span className="tag bad">Practise</span> : r.pct >= 85 ? <span className="tag good">Strong</span> : null}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
