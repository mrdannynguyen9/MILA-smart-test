import { useState } from 'react'
import { useReadyData } from '../../data/AppData'
import type { Attempt } from '../../types'
import { ACTIVITIES, activitiesFor, learningStreak, recordsOf } from '../../logic/learning'
import { LEVEL_NAMES, startLevel } from '../../logic/numbers'
import { addDays, dayKey } from '../../logic/util'
import { LearningRecordView } from '../learning/LearningReview'

const fmtDay = (k: string) => new Date(k + 'T12:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })

/** Parent Overview: 🌱 Daily Learning, with every day's tasks and a review of each one. */
export function LearningOverview() {
  const { child, attempts } = useReadyData()
  const tasks = activitiesFor(child).filter((a) => a.ready)
  const all = recordsOf(attempts)
  const byDay = new Map<string, Attempt[]>()
  for (const a of all) byDay.set(dayKey(a.finishedAt!), [...(byDay.get(dayKey(a.finishedAt!)) ?? []), a])
  const today = dayKey()
  const [shown, setShown] = useState(14)
  const [open, setOpen] = useState<string | null>(null)
  const days = Array.from({ length: shown }, (_, i) => addDays(today, -i))
  const week = days.slice(0, 7)
  const fullDays = week.filter((d) => tasks.every((t) => byDay.get(d)?.some((a) => a.learning!.activity === t.id))).length
  const nums = recordsOf(attempts, 'numbers').slice(0, 10).reverse()
  const books = [...new Set(recordsOf(attempts, 'reading').map((a) => a.learning!.book?.title).filter(Boolean))]
  const level = child.learning?.numberLevel ?? startLevel(child)

  return (
    <section className="panel">
      <h2>🌱 Daily Learning</h2>
      <div className="stat-row">
        <div className="stat">
          <span className="stat-num">{fullDays}<small>/7</small></span>
          <span className="muted">full days this week</span>
        </div>
        <div className="stat">
          <span className="stat-num">🔥 {learningStreak(attempts)}</span>
          <span className="muted">days in a row (reading + numbers)</span>
        </div>
        <div className="stat">
          <span className="stat-num">{level}</span>
          <span className="muted">number level: {LEVEL_NAMES[level]}</span>
        </div>
        <div className="stat">
          <span className="stat-num">⚡ {child.learning?.sprintBest ?? 0}</span>
          <span className="muted">best sprint</span>
        </div>
      </div>
      {nums.length > 1 && (
        <p className="muted">
          Last sprints: {nums.map((a) => a.learning!.sprint ?? 0).join(' → ')} · Practice accuracy:{' '}
          {nums.map((a) => { const p = a.learning!.items?.filter((i) => i.phase === 'practice') ?? []; return p.length ? `${Math.round((100 * p.filter((i) => i.correct).length) / p.length)}%` : '–' }).join(' → ')}
        </p>
      )}
      {books.length > 0 && <p className="muted">📚 Books: {books.slice(0, 6).join(', ')}</p>}

      <h3>Day by day</h3>
      <p className="muted">Tap a day to review what {child.name} did.</p>
      <div className="learn-days">
        {days.map((d) => {
          const recs = byDay.get(d) ?? []
          const done = tasks.filter((t) => recs.some((a) => a.learning!.activity === t.id))
          const status = done.length === tasks.length ? 'full' : done.length ? 'part' : 'none'
          return (
            <div key={d} className={`learn-day ${status}`}>
              <button className="learn-day-head" onClick={() => setOpen(open === d ? null : d)} disabled={!recs.length}>
                <span className="learn-day-date">{d === today ? 'Today' : fmtDay(d)}</span>
                <span className="learn-day-icons">
                  {tasks.map((t) => (
                    <span key={t.id} title={t.name} className={recs.some((a) => a.learning!.activity === t.id) ? 'on' : 'off'}>{t.icon}</span>
                  ))}
                </span>
                <span className="muted">{status === 'full' ? '✅ All done' : status === 'part' ? `${done.length} of ${tasks.length}` : 'Not done'}</span>
                {recs.length > 0 && <span className="muted">{open === d ? '▲' : '▼'}</span>}
              </button>
              {open === d && (
                <div className="learn-day-body">
                  {recs
                    .slice()
                    .sort((x, y) => ACTIVITIES.findIndex((a) => a.id === x.learning!.activity) - ACTIVITIES.findIndex((a) => a.id === y.learning!.activity))
                    .map((a) => {
                      const info = ACTIVITIES.find((x) => x.id === a.learning!.activity)
                      return (
                        <details key={a.id} className="learn-rec">
                          <summary>
                            {info?.icon} <strong>{info?.name}</strong> <span className="muted">{summaryOf(a)}</span>
                          </summary>
                          <LearningRecordView attempt={a} parent />
                        </details>
                      )
                    })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {all.length && shown < 120 ? <button className="small-link" onClick={() => setShown(shown + 14)}>Show earlier days</button> : null}
    </section>
  )
}

export function summaryOf(a: Attempt) {
  const r = a.learning!
  if (r.activity === 'numbers') {
    const p = r.items?.filter((i) => i.phase === 'practice') ?? []
    return `⚡ ${r.sprint ?? 0} sprint · ${p.filter((i) => i.correct).length}/${p.length} practice · level ${r.level}`
  }
  if (r.activity === 'reading') return `“${r.book?.title}” · ${r.minutes} min${r.book?.pages ? ` · ${r.book.pages} pages` : ''}`
  if (r.activity === 'quickwrite') return `${r.minutes} min on paper`
  return ''
}
