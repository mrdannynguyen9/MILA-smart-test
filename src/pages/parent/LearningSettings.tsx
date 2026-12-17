import { useReadyData } from '../../data/AppData'
import type { LearningActivity } from '../../types'
import { ACTIVITIES, PREP_ACTIVITIES } from '../../logic/learning'
import { PREP_LEVEL_NAMES, PREP_MAX_LEVEL, isPrep, soundLessons } from '../../logic/prep'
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
  const prep = isPrep(child)
  return (
    <section className="panel">
      <h3>🌱 Daily Learning</h3>
      <p className="muted">The tasks in {child.name}'s day, in order. A day is finished when every task that's on is done.</p>
      {(prep ? PREP_ACTIVITIES : ACTIVITIES).map((a) => (
        <Toggle
          key={a.id}
          on={!off.includes(a.id)}
          label={`${a.icon} ${a.name}`}
          sub={a.ready ? `${a.minutes} · ${a.blurb}` : `${a.blurb} Coming soon.`}
          onChange={() => toggle(a.id)}
        />
      ))}
      {prep ? <PrepSettings /> : <label className="field">
        <span>Number Practice level</span>
        <select value={level} onChange={(e) => set({ numberLevel: Number(e.target.value), numberUpStreak: 0 })}>
          {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}: {LEVEL_NAMES[n]}</option>)}
        </select>
        <small className="muted">It goes up by itself after 2 days in a row at 90% or more, and down after a day under 60%.</small>
      </label>}
    </section>
  )
}

/** Prep: follow the school's phonics (tick the sounds taught), and the Number Practice level. */
function PrepSettings() {
  const { child, saveChild } = useReadyData()
  const l = child.learning ?? {}
  const set = (patch: Partial<typeof l>) => saveChild({ ...child, learning: { ...l, ...patch } })
  const school = l.schoolSounds
  const sounds = soundLessons().map((t) => t.sound ?? '').filter(Boolean)
  const level = l.prepLevel ?? 1
  return (
    <>
      <Toggle
        on={!!school}
        label="🏫 Follow the school's sounds"
        sub={school ? 'New sounds only once the class has done them. Tick each sound as school teaches it.' : 'Off: the app teaches 3 new sounds a week (Mon, Wed, Fri) and reviews on other days.'}
        onChange={() => set({ schoolSounds: school ? undefined : [] })}
      />
      {school && (
        <div className="know-grid">
          {sounds.map((x) => (
            <button key={x} className={`know ${school.includes(x) ? 'knows' : ''}`} onClick={() => set({ schoolSounds: school.includes(x) ? school.filter((y) => y !== x) : [...school, x] })}>
              {x}
            </button>
          ))}
        </div>
      )}
      <label className="field">
        <span>Number Practice level</span>
        <select value={level} onChange={(e) => set({ prepLevel: Number(e.target.value), prepUpStreak: 0 })}>
          {Array.from({ length: PREP_MAX_LEVEL }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}: {PREP_LEVEL_NAMES[n]}</option>)}
        </select>
        <small className="muted">It goes up by itself after 2 days in a row at 90% or more, and down after a day under 60%.</small>
      </label>
    </>
  )
}
