import { useReadyData } from '../../data/AppData'
import type { LearningActivity } from '../../types'
import { ACTIVITIES } from '../../logic/learning'
import { LEVEL_NAMES, MAX_LEVEL, startLevel } from '../../logic/numbers'
import { Toggle } from './ParentSettings'

/** Parent settings for 🌱 Daily Learning: which tasks are in the day, reading time, number level. */
export function LearningSettings() {
  const { child, saveChild } = useReadyData()
  const l = child.learning ?? {}
  const off = l.off ?? []
  const set = (patch: Partial<typeof l>) => saveChild({ ...child, learning: { ...l, ...patch } })
  const toggle = (id: LearningActivity) => set({ off: off.includes(id) ? off.filter((x) => x !== id) : [...off, id] })
  const level = l.numberLevel ?? startLevel(child)
  return (
    <section className="panel">
      <h3>🌱 Daily Learning</h3>
      <p className="muted">The tasks in {child.name}'s day, in order. A day is finished when every task that's on is done.</p>
      {ACTIVITIES.map((a) => (
        <Toggle
          key={a.id}
          on={!off.includes(a.id)}
          label={`${a.icon} ${a.name}`}
          sub={a.ready ? `${a.minutes} · ${a.blurb}` : `${a.blurb} Coming soon.`}
          onChange={() => toggle(a.id)}
        />
      ))}
      <label className="field">
        <span>Reading time</span>
        <select value={l.readingMinutes ?? 15} onChange={(e) => set({ readingMinutes: Number(e.target.value) })}>
          {[10, 15, 20, 25, 30].map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </label>
      <label className="field">
        <span>Number Practice level</span>
        <select value={level} onChange={(e) => set({ numberLevel: Number(e.target.value), numberUpStreak: 0 })}>
          {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}: {LEVEL_NAMES[n]}</option>)}
        </select>
        <small className="muted">It goes up by itself after 2 days in a row at 90% or more, and down after a day under 60%.</small>
      </label>
    </section>
  )
}
