import { useState } from 'react'
import { content, sectionOf } from '../../content'
import { isRealMode } from '../../logic/layout'
import { useTryout } from '../../tryout'
import type { Test } from '../../types'
import { ACTIVITIES, PREP_ACTIVITIES } from '../../logic/learning'
import { isPrep } from '../../logic/prep'
import { useReadyData } from '../../data/AppData'

/** Samples, built from the programs themselves so new programs and topics appear automatically. */
function samplesFor(programId: string, prep: boolean) {
  const p = content.programById[programId]
  const tests = content.testsByProgram[programId].filter((t) => !t.bonus)
  const out: { label: string; path: string; test?: Test; note?: string }[] = []
  if (p.routine) {
    if (!prep) {
      out.push({ label: '🌱 The whole day', path: '/daily-learning', note: 'Today’s tasks in order, as the child sees them' })
      for (const a of ACTIVITIES.filter((x) => x.ready)) out.push({ label: `${a.icon} ${a.name}`, path: `/dl/${a.id}`, note: `${a.minutes} · ${a.blurb}` })
      return out
    }
    // Prep: the same engine with the Prep tasks, tried as a child in Prep.
    out.push({ label: '🌱 Prep: the whole day', path: 'prep:/daily-learning', note: 'A Prep child’s first day, read aloud, tap answers' })
    const first = (section: string) => tests.filter((t) => t.section === section).sort((x, y) => x.order - y.order)[0]
    for (const a of PREP_ACTIVITIES) {
      const t = a.id === 'sound' ? first('sound') : a.id === 'reader' ? first('reader') : a.id === 'mathsfun' ? first('mathsfun') : undefined
      if (['sound', 'reader', 'mathsfun'].includes(a.id) && !t) continue
      out.push({ label: `Prep · ${a.icon} ${a.name}`, path: `prep:/prep/${t ? t.id : a.id}`, note: `${a.minutes} · ${t ? t.title : a.blurb}` })
    }
    return out
  }
  for (const s of p.sections) {
    if (p.topics) {
      if (content.getLesson(programId, s.id)) out.push({ label: `${s.icon} ${s.name}: lesson`, path: `/learn/${programId}/${s.id}`, note: 'Learn slides' })
      const set = tests.find((t) => t.section === s.id)
      if (set) out.push({ label: `${s.icon} ${set.title}`, path: `/do/${programId}/${set.id}`, test: set })
      continue
    }
    const inSection = tests.filter((t) => t.section === s.id && !t.checkpoint)
    const normal = inSection.find((t) => !isRealMode(t))
    const real = inSection.find((t) => isRealMode(t))
    for (const t of [normal, real]) if (t) out.push({ label: `${s.icon} ${t.title}`, path: `/do/${programId}/${t.id}`, test: t })
  }
  const cp = tests.find((t) => t.checkpoint)
  if (cp) out.push({ label: `🏁 ${cp.title}`, path: `/do/${programId}/${cp.id}`, test: cp })
  return out
}

const noteFor = (t?: Test) =>
  !t ? undefined : t.kind === 'writing' ? `Writing on paper · ${t.timeLimitMin} min` : `${t.questions.length} questions · ${t.timeLimitMin} min${isRealMode(t) ? ' · real test mode' : ''}`

/** Parent area tab: try any kind of test exactly as the children get it, without saving anything. */
export function TryIt() {
  const { start } = useTryout()
  const { child } = useReadyData()
  const prep = isPrep(child)
  // Only what the selected child does: their programs (Settings), and Prep or school-year Daily Learning.
  const programs = content.programs.filter((p) => child.activePrograms.includes(p.id))
  return (
    <div className="parent-body">
      <section className="panel">
        <h3>🧪 Try {child.name}’s tests yourself</h3>
        <p className="muted">
          These open the real test screens, exactly as the children see them, with the same questions, timer, parts, flags
          and review. Nothing you do here is saved or counted. Use ✕ Exit at the top to come back.
        </p>
        {programs.length === 0 && <p className="muted">{child.name} has no programs turned on yet (Settings).</p>}
      </section>
      {programs.map((p) => (
        <section key={p.id} className="panel">
          <h3>{p.title}</h3>
          <div className="try-list">
            {samplesFor(p.id, prep).map((s) => (
              <div key={s.path} className="try-row">
                <span>
                  <strong>{s.label}</strong>
                  <small className="muted">{s.note ?? noteFor(s.test)}</small>
                </span>
                <button className="mini-btn" onClick={() => start(s.path)}>Try ▶</button>
              </div>
            ))}
          </div>
          <AnyTest programId={p.id} prep={prep} onTry={start} />
        </section>
      ))}
    </div>
  )
}

/** Pick any other test in the program. */
const PREP_SECTIONS = ['sound', 'reader', 'mathsfun']

function AnyTest({ programId, prep, onTry }: { programId: string; prep: boolean; onTry: (path: string) => void }) {
  const routine = content.programById[programId].routine
  // Daily Learning holds both the Prep and the school-year sequences: list only the child's own.
  const tests = content.testsByProgram[programId].filter((t) => !routine || PREP_SECTIONS.includes(t.section) === prep)
  const [id, setId] = useState(tests[0]?.id ?? '')
  if (tests.length < 2) return null
  return (
    <div className="try-any">
      <span className="muted">Or any test:</span>
      <select value={id} onChange={(e) => setId(e.target.value)}>
        {tests.map((t) => (
          <option key={t.id} value={t.id}>
            {sectionOf(programId, t.section)?.icon} {t.title}
          </option>
        ))}
      </select>
      <button className="mini-btn" onClick={() => onTry(routine && prep ? `prep:/prep/${id}` : `/do/${programId}/${id}`)}>Try ▶</button>
    </div>
  )
}
