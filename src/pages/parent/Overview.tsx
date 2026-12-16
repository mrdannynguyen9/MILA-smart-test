import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Attempt, Child, Program, Test } from '../../types'
import { useReadyData } from '../../data/AppData'
import { content, sectionOf, dayLabel } from '../../content'
import { checkpointStatus, dailyTests, isFinished, mainAttempt, streak, todayFor } from '../../logic/schedule'
import { sectionTrend, skillStats } from '../../logic/stats'
import { addDays, dayKey, fmtDate, testKey } from '../../logic/util'
import { TrendChart } from '../../components/TrendChart'
import { downloadReport, resultsReport } from '../../logic/report'
import { fmtDay, fmtMonthYear, targetDate, timeUntil, yearLevelOn, yearName } from '../../logic/plan'
import type { TodayState } from '../../logic/schedule'
import { LearningOverview } from './LearningOverview'

export function Overview() {
  const { child, attempts, settings, saveSettings } = useReadyData()
  return (
    <div className="parent-body">
      <ReportBar />
      {!child.dob && (
        <div className="info-box next-box">
          <strong>Add {child.name}'s date of birth</strong> in{' '}
          <Link to="/parent/settings">Settings</Link> so SmartTest can work out their school year and plan each test at the right time.
        </div>
      )}
      {child.activePrograms.map((pid) => {
        const p = content.programById[pid]
        if (!p) return null
        if (p.routine) return <LearningOverview key={pid} />
        const seq = dailyTests(pid)
        const done = seq.filter((t) => mainAttempt(attempts, pid, t.id)).length
        const state = todayFor(pid, attempts, settings, child)
        const weak = skillStats(pid, attempts)
          .filter((s) => s.total >= 3)
          .sort((a, b) => a.pct - b.pct)
          .slice(0, 3)
          .filter((s) => s.pct < 80)
        const toMark = attempts.filter((a) => a.programId === pid && a.status === 'submitted')
        return (
          <section key={pid} className="panel">
            <h2>{p.title}</h2>
            <PlanBox program={p} child={child} state={state} remaining={seq.length - done} />
            <CheckpointBox program={p} child={child} attempts={attempts} />
            <div className="stat-row">
              <div className="stat">
                <span className="stat-num">
                  {done}<small>/{seq.length}</small>
                </span>
                <span className="muted">{p.onDemand ? 'parts tried' : p.ongoing ? 'sessions done' : 'days done'}</span>
              </div>
              <div className="stat">
                <span className="stat-num">🔥 {streak(attempts)}</span>
                <span className="muted">days in a row</span>
              </div>
              <div className="stat">
                <span className="stat-num small">
                  {state.kind === 'ready'
                    ? state.resume ? 'Started, not finished' : 'Not done yet'
                    : state.kind === 'done-today' ? '✅ Done' : state.kind === 'paused' ? '🌴 Paused' : state.kind === 'finished' ? '🏆 All done'
                    : state.kind === 'on-demand' ? (state.resume ? 'Started one' : 'Any time') : state.kind === 'not-started' ? '⏳ Not started' : state.kind === 'more-coming' ? '⏳ Waiting for more' : state.kind === 'wait-year' ? '🏅 Year done' : '—'}
                </span>
                <span className="muted">today</span>
              </div>
            </div>

            {state.kind === 'done-today' && state.next && (
              <button
                className="big-btn"
                disabled={settings.earlyUnlocks.includes(testKey(pid, state.next.id))}
                onClick={() => saveSettings({ ...settings, earlyUnlocks: [...settings.earlyUnlocks, testKey(pid, state.next!.id)] })}
              >
                {settings.earlyUnlocks.includes(testKey(pid, state.next.id)) ? `Unlocked: ${state.next.title}` : `Unlock the next test now (Day ${state.next.order})`}
              </button>
            )}

            {toMark.length > 0 && (
              <div className="info-box next-box">
                <h3>📝 Writing waiting to be marked</h3>
                <ul>
                  {toMark.map((a) => (
                    <li key={a.id}>
                      <Link to={`/parent/attempt/${a.id}`}>{content.getTest(pid, a.testId)?.title}</Link>
                    </li>
                  ))}
                </ul>
                <p className="muted">Take a photo of the writing and send it to Claude to mark. Then tap the title above to enter the marks.</p>
              </div>
            )}

            {weak.length > 0 && (
              <div className="info-box">
                <h3>🎯 Needs practice</h3>
                <ul className="weak-list">
                  {weak.map((s) => (
                    <li key={s.skill}>
                      <span>{sectionOf(pid, s.section)?.icon} {s.label}</span>
                      <strong>{s.pct}%</strong>
                      <span className="muted">({s.right}/{s.total})</span>
                    </li>
                  ))}
                </ul>
                <Link to="/parent/skills" className="small-link">All skills ▶</Link>
              </div>
            )}

            <h3>Scores over time</h3>
            <div className="trend-grid">
              {p.sections.map((s) => (
                <TrendChart
                  key={s.id}
                  name={`${s.icon} ${s.name}`}
                  color={s.color}
                  points={sectionTrend(pid, s.id, attempts)}
                  totalTests={seq.filter((t) => t.section === s.id).length}
                />
              ))}
            </div>
          </section>
        )
      })}

      <section className="panel">
        <h3>Last 5 weeks</h3>
        <Calendar />
      </section>
    </div>
  )
}

function Calendar() {
  const { attempts, child } = useReadyData()
  const [picked, setPicked] = useState<string | null>(null)
  type Item = { attempt: Attempt; test: Test; color: string; icon: string }
  const byDay = new Map<string, Item[]>()
  for (const a of attempts.filter(isFinished)) {
    const t = content.getTest(a.programId, a.testId)
    if (!t) continue
    const s = sectionOf(a.programId, t.section)
    const k = dayKey(a.finishedAt!)
    byDay.set(k, [...(byDay.get(k) ?? []), { attempt: a, test: t, color: s?.color ?? '#888', icon: s?.icon ?? '' }])
  }
  const today = dayKey()
  const start = (() => {
    const d = new Date()
    const back = (d.getDay() + 6) % 7 // back to Monday
    return addDays(today, -back - 28)
  })()
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i))
  // Legend: the sections of the programs this child has on.
  const legend = child.activePrograms
    .flatMap((pid) => content.programById[pid]?.sections ?? [])
    .filter((s, i, all) => all.findIndex((x) => x.name === s.name) === i)
  const pickedItems = picked ? byDay.get(picked) ?? [] : []

  return (
    <>
      <div className="calendar">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="cal-head">{d}</span>)}
        {days.map((d) => {
          const items = byDay.get(d) ?? []
          return (
            <button
              key={d}
              className={`cal-day ${d === today ? 'today' : ''} ${d > today ? 'future' : ''} ${d === picked ? 'picked' : ''}`}
              disabled={!items.length}
              onClick={() => setPicked(d === picked ? null : d)}
              aria-label={`${d}: ${items.map((x) => x.test.title).join(', ') || 'no tests'}`}
            >
              <span className="cal-num">{Number(d.slice(8))}</span>
              <span className="cal-dots">{items.map((x, i) => <i key={i} style={{ background: x.color }} />)}</span>
            </button>
          )
        })}
      </div>
      <div className="cal-legend">
        <span className="muted">Each dot is a finished test:</span>
        {legend.map((s) => (
          <span key={s.id} className="legend-item">
            <i style={{ background: s.color }} /> {s.icon} {s.name}
          </span>
        ))}
      </div>
      {picked ? (
        <div className="info-box cal-detail">
          <h3>{fmtDate(new Date(picked + 'T12:00').getTime())}</h3>
          <ul>
            {pickedItems.map((x) => (
              <li key={x.attempt.id}>
                <i className="legend-dot" style={{ background: x.color }} /> {x.icon}{' '}
                <Link to={`/parent/attempt/${x.attempt.id}`}>{dayLabel(x.test)}: {x.test.title}</Link>{' '}
                <span className="muted">
                  {x.test.kind === 'quiz'
                    ? `${x.attempt.score}/${x.attempt.maxScore}`
                    : x.attempt.marking
                      ? `${x.attempt.marking.total}/${x.attempt.marking.max}`
                      : 'waiting to be marked'}
                  {x.attempt.isRetake && ' (retake)'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="muted small">Tap a day with a dot to see what was done.</p>
      )}
    </>
  )
}

/** Where this program is heading for this child: the test date, the current stage, and whether more content is needed. */
function PlanBox({ program, child, state, remaining }: { program: Program; child: Child; state: TodayState; remaining: number }) {
  const lines: React.ReactNode[] = []
  const td = targetDate(child, program)
  if (program.target && td)
    lines.push(
      <>🎯 <strong>{program.target.label}</strong>: around {fmtMonthYear(td)}, in {yearName(program.target.yearLevel)}. {td > new Date() ? `${timeUntil(td)} to go.` : ''}</>,
    )
  if (state.kind === 'not-started')
    lines.push(<>⏳ Starts on <strong>{fmtDay(state.startsOn)}</strong>. Change this in <Link to="/parent/settings">Settings</Link>.</>)
  const level = yearLevelOn(child)
  const stage = level === undefined ? undefined : [...(program.stages ?? [])].filter((s) => s.yearLevel <= level).pop()
  if (stage) lines.push(<>📍 Now: <strong>{stage.title}</strong>. {stage.description}</>)
  if (state.kind === 'wait-year')
    lines.push(
      <>
        🏅 The next sessions are for {yearName(program.stages?.find((s) => s.id === state.next.stage)?.yearLevel)}
        {state.opensOn ? ` and open in ${fmtMonthYear(state.opensOn)}` : ''}.
      </>,
    )
  if (program.topics) {
    lines.push(<>🧩 {program.sections.length} topics, each with a short lesson and practice sets that can be redone. {child.name} opens them from the Practice button on the Today screen.</>)
    const seen = child.lessonsSeen?.filter((k) => k.startsWith(`${program.id}/`)).length ?? 0
    lines.push(<>📘 Lessons finished: {seen} of {program.sections.length}.</>)
  } else if (program.onDemand && state.kind === 'on-demand') {
    lines.push(<>🎯 Optional papers at the real exam level: {child.name} can try them any time from the Today screen or All tests.</>)
    if (!remaining) lines.push(<span className="warn">⚠️ {child.name} has tried every paper written so far. Ask Claude to write the next practice exam.</span>)
  } else if (program.ongoing && state.kind !== 'not-started' && state.kind !== 'wait-year') {
    if (state.kind === 'more-coming' || remaining === 0)
      lines.push(<span className="warn">⚠️ {child.name} has done every session written so far. Ask Claude to write the next block of {program.shortTitle} sessions.</span>)
    else if (remaining <= 14)
      lines.push(
        <span className="warn">
          ⚠️ Only {remaining} session{remaining === 1 ? '' : 's'} left (about {remaining} day{remaining === 1 ? '' : 's'}). Ask Claude to write the next block by{' '}
          {fmtDay(new Date(Date.now() + remaining * 86400000))}.
        </span>,
      )
    else lines.push(<>📚 {remaining} sessions ready (about {Math.round(remaining / 7)} weeks of daily practice).</>)
  }
  if (!lines.length) return null
  return (
    <ul className="plan-box">
      {lines.map((l, i) => <li key={i}>{l}</li>)}
    </ul>
  )
}

/** Monthly checkpoint tests: each one's score, by section, and when the next is due. */
function CheckpointBox({ program, child, attempts }: { program: Program; child: Child; attempts: Attempt[] }) {
  const cps = content.testsByProgram[program.id].filter((t) => t.checkpoint)
  if (!program.checkpointEveryDays) return null
  const status = checkpointStatus(program.id, attempts, child)
  const prefixes = program.skillSections ?? {}
  const sections = program.sections.filter((s) => Object.values(prefixes).includes(s.id) && s.id !== 'writing')
  const rows = cps
    .map((t) => ({ t, a: mainAttempt(attempts, program.id, t.id) }))
    .filter((r): r is { t: Test; a: Attempt } => !!r.a)
    .sort((x, y) => x.a.finishedAt! - y.a.finishedAt!)
  const bySection = (t: Test, a: Attempt, sectionId: string) => {
    if (t.kind !== 'quiz') return undefined
    const qs = t.questions.filter((q) => prefixes[q.skill.split('.')[0]] === sectionId)
    if (!qs.length) return undefined
    return Math.round((100 * qs.filter((q) => a.answers[q.id]?.correct).length) / qs.length)
  }
  return (
    <div className="checkpoints">
      <h3>🏁 Monthly checkpoint tests</h3>
      {rows.length ? (
        <table className="cp-table">
          <thead>
            <tr>
              <th>Test</th>
              <th>Date</th>
              <th>Score</th>
              {sections.map((s) => <th key={s.id} title={s.name}>{s.icon}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, a }) => (
              <tr key={t.id}>
                <td><Link to={`/parent/attempt/${a.id}`}>{t.title}</Link></td>
                <td>{fmtDate(a.finishedAt!)}</td>
                <td><strong>{Math.round((100 * (a.score ?? 0)) / (a.maxScore || 1))}%</strong></td>
                {sections.map((s) => {
                  const v = bySection(t, a, s.id)
                  return <td key={s.id} className={v === undefined ? '' : v >= 80 ? 'good-ink' : v < 50 ? 'bad-ink' : ''}>{v === undefined ? '–' : `${v}%`}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">A mixed, timed check-up every {Math.round(program.checkpointEveryDays / 7)} weeks, in place of that day's practice. The first one comes about {Math.round(program.checkpointEveryDays / 7)} weeks after {child.name} starts.</p>
      )}
      {status?.test && !status.resume && <p className="muted">Next checkpoint: <strong>due now</strong> (it's on {child.name}'s Today screen).</p>}
      {status?.resume && <p className="muted">{child.name} has started a checkpoint test.</p>}
      {!status?.test && status?.dueAt && <p className="muted">Next checkpoint: due {fmtDay(new Date(status.dueAt))}.</p>}
    </div>
  )
}

/** Download all of this child's results as one file to send to Claude. */
function ReportBar() {
  const { child, attempts } = useReadyData()
  const [days, setDays] = useState(30)
  return (
    <div className="report-bar">
      <span>⬇️ Results report for Claude:</span>
      <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
        <option value={7}>last 7 days</option>
        <option value={30}>last 30 days</option>
        <option value={90}>last 3 months</option>
        <option value={0}>everything</option>
      </select>
      <button
        className="mini-btn"
        onClick={() => downloadReport(resultsReport(child, attempts, days ? Date.now() - days * 86400000 : 0), `${child.name}-results`)}
      >
        Download
      </button>
    </div>
  )
}
