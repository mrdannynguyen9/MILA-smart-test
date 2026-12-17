import { useState } from 'react'
import { useReadyData } from '../../data/AppData'
import type { Attempt } from '../../types'
import { ALL_ACTIVITIES, activitiesFor, activityInfo, activityOf, learningStreak, recordsOf } from '../../logic/learning'
import { PREP_LEVEL_NAMES, isPrep, skillName, soundGrid, weeklySummary, wordGrid, type KnowStatus } from '../../logic/prep'
import { skillStats } from '../../logic/stats'
import { content } from '../../content'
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
  // Tasks that wait for content (Prep Little Reader before the first stories open) only count on days they were done.
  const dayTasks = (recs: Attempt[]) => tasks.filter((t) => !t.waiting || recs.some((a) => activityOf(a) === t.id))
  const fullDays = week.filter((d) => { const recs = byDay.get(d) ?? []; return dayTasks(recs).every((t) => recs.some((a) => activityOf(a) === t.id)) }).length
  const nums = recordsOf(attempts, 'numbers').slice(0, 10).reverse()
  const books = [...new Set(recordsOf(attempts, 'reading').map((a) => a.learning!.book?.title).filter(Boolean))]
  const level = child.learning?.numberLevel ?? startLevel(child)

  const prep = isPrep(child)
  const order = (a: Attempt) => { const i = tasks.findIndex((t) => t.id === activityOf(a)); return i < 0 ? 99 + ALL_ACTIVITIES.findIndex((t) => t.id === activityOf(a)) : i }

  return (
    <section className="panel">
      <h2>🌱 Daily Learning{prep ? ' (Prep)' : ''}</h2>
      {prep ? <PrepPanel fullDays={fullDays} /> : <>
      <div className="stat-row">
        <div className="stat">
          <span className="stat-num">{fullDays}<small>/7</small></span>
          <span className="muted">full days this week</span>
        </div>
        <div className="stat">
          <span className="stat-num">🔥 {learningStreak(attempts, Date.now(), child)}</span>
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
      <SkillList />
      </>}

      <h3>Day by day</h3>
      <p className="muted">Tap a day to review what {child.name} did.</p>
      <div className="learn-days">
        {days.map((d) => {
          const recs = byDay.get(d) ?? []
          const need = dayTasks(recs)
          const done = need.filter((t) => recs.some((a) => activityOf(a) === t.id))
          const status = done.length === need.length ? 'full' : done.length ? 'part' : 'none'
          return (
            <div key={d} className={`learn-day ${status}`}>
              <button className="learn-day-head" onClick={() => setOpen(open === d ? null : d)} disabled={!recs.length}>
                <span className="learn-day-date">{d === today ? 'Today' : fmtDay(d)}</span>
                <span className="learn-day-icons">
                  {tasks.map((t) => (
                    <span key={t.id} title={t.name} className={recs.some((a) => activityOf(a) === t.id) ? 'on' : 'off'}>{t.icon}</span>
                  ))}
                </span>
                <span className="muted">{status === 'full' ? '✅ All done' : status === 'part' ? `${done.length} of ${need.length}` : 'Not done'}</span>
                {recs.length > 0 && <span className="muted">{open === d ? '▲' : '▼'}</span>}
              </button>
              {open === d && (
                <div className="learn-day-body">
                  {recs
                    .slice()
                    .sort((x, y) => order(x) - order(y))
                    .map((a) => {
                      const info = activityInfo(activityOf(a), child)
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
  if (!a.learning) return `${content.getTest(a.programId, a.testId)?.title ?? ''} · ${a.score}/${a.maxScore} right`
  const r = a.learning
  if (r.taps || ['sound', 'reader', 'words', 'mathsfun', 'letters'].includes(r.activity)) {
    const t = content.getTest(a.programId, a.testId)
    const right = r.taps?.filter((x) => x.correct).length ?? 0
    const parts = [
      r.activity === 'letters' ? `letter ${r.letter}` : t?.title ?? (r.review ? 'review day' : ''),
      r.word ? `new word “${r.word}”` : '',
      r.taps?.length ? `${right}/${r.taps.length} right first time` : '',
      r.activity === 'numbers' ? `level ${r.level}` : '',
      r.readAlone === 'self' ? 'read it alone' : r.readAlone === 'help' ? 'read with help' : r.readAlone === 'listened' ? 'listened' : '',
    ]
    return parts.filter(Boolean).join(' · ')
  }
  if (r.activity === 'numbers') {
    const p = r.items?.filter((i) => i.phase === 'practice') ?? []
    return `⚡ ${r.sprint ?? 0} sprint · ${p.filter((i) => i.correct).length}/${p.length} practice · level ${r.level}`
  }
  if (r.activity === 'reading') return `“${r.book?.title}” · ${r.minutes} min${r.book?.pages ? ` · ${r.book.pages} pages` : ''}`
  if (r.activity === 'quickwrite') return `${r.minutes} min on paper`
  if (r.activity === 'problem') return `${a.score}/${a.maxScore} right first time${r.hints?.length ? ` · 💡 ${r.hints.length} hint${r.hints.length > 1 ? 's' : ''}` : ''}`
  if (r.activity === 'spelling') return `${content.getTest(a.programId, r.list ?? '')?.title ?? ''} · ${r.step === 0 ? 'learn' : `practise ${r.step}`} · ${r.words?.filter((w) => w.correct).length}/${r.words?.length} right`
  return ''
}

/** 🧮 Skill of the Day: how each maths skill is going, lowest first. */
function SkillList() {
  const { attempts } = useReadyData()
  const stats = skillStats('daily-learning', attempts).filter((s) => s.total).sort((a, b) => a.pct - b.pct)
  const skills = (content.testsByProgram['daily-learning'] ?? []).filter((t) => t.section === 'skill')
  const done = skills.filter((t) => attempts.some((a) => a.programId === 'daily-learning' && a.testId === t.id && a.status !== 'in-progress')).length
  if (!skills.length) return null
  return (
    <div className="info-box">
      <strong>🧮 Maths Skill of the Day:</strong> {done} of {skills.length} skills done
      {stats.length > 0 && (
        <div className="skill-chips">
          {stats.map((s) => (
            <span key={s.skill} className={`chip ${s.pct >= 85 ? 'good' : s.pct < 60 ? 'bad' : ''}`}>{s.label} {s.pct}%</span>
          ))}
        </div>
      )}
    </div>
  )
}

const KNOW: Record<KnowStatus, string> = { 'not-yet': 'not yet', learning: 'learning', knows: 'knows it' }

/** Prep: the week in a few lines, what he knows (sounds, Magic Words) and his number level. */
function PrepPanel({ fullDays }: { fullDays: number }) {
  const { child, attempts } = useReadyData()
  const w = weeklySummary(attempts)
  const sounds = soundGrid(attempts)
  const words = wordGrid(attempts)
  const level = child.learning?.prepLevel ?? 1
  return (
    <>
      <div className="stat-row">
        <div className="stat"><span className="stat-num">{fullDays}<small>/7</small></span><span className="muted">full days this week</span></div>
        <div className="stat"><span className="stat-num">🔥 {learningStreak(attempts, Date.now(), child)}</span><span className="muted">days in a row (sound + numbers)</span></div>
        <div className="stat"><span className="stat-num">{sounds.filter((s) => s.status === 'knows').length}<small>/{sounds.length}</small></span><span className="muted">sounds known</span></div>
        <div className="stat"><span className="stat-num">{level}</span><span className="muted">number level: {PREP_LEVEL_NAMES[level]}</span></div>
      </div>
      <div className="info-box">
        <h3>📅 This week</h3>
        <p>
          {child.name} did Daily Learning on <strong>{w.days} of 7 days</strong>.
          {w.newSounds.length > 0 && <> New sounds: <strong>{w.newSounds.join(', ')}</strong>.</>}
          {w.newWords.length > 0 && <> New Magic Words: <strong>{w.newWords.join(', ')}</strong>.</>}
          {w.stories > 0 && <> Stories: <strong>{w.stories}</strong> ({w.storiesSelf} read alone).</>}
        </p>
        {w.practise.length > 0 ? (
          <p>To practise together: {w.practise.map((p) => `${skillName(p.skill)} (${p.n} missed)`).join(', ')}.</p>
        ) : w.days > 0 ? <p>Nothing missed this week. 🌟</p> : null}
      </div>
      <h3>🔤 Sounds</h3>
      <div className="know-grid">
        {sounds.map((s) => <span key={s.sound} className={`know ${s.status}`} title={KNOW[s.status]}>{s.sound}</span>)}
      </div>
      <h3>⭐ Magic Words</h3>
      <div className="know-grid">
        {words.map((s) => <span key={s.word} className={`know ${s.status}`} title={KNOW[s.status]}>{s.word}</span>)}
      </div>
      <p className="muted"><span className="know knows mini">knows it</span> right first time on 3 different days · <span className="know learning mini">learning</span> · <span className="know not-yet mini">not yet</span></p>
    </>
  )
}
