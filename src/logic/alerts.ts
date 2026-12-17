import { isPrep } from './prep'
import type { Attempt, Child, FamilyDoc } from '../types'
import { content } from '../content'
import calendar from '../content/test-calendar.json'
import { checkpointStatus, dailyTests, mainAttempt } from './schedule'
import { dateInYearLevel, fmtDay, fmtMonthYear } from './plan'
import { dayKey } from './util'

export interface ParentAlert {
  level: 'warn' | 'info'
  text: string
  /** Which child it is about (to switch to them). */
  childId?: string
}

const DAY = 86400000
/** Warn this many days before practice runs out. */
const LOW_DAYS = 21

/**
 * Reminders for the parent across all children:
 * - an ongoing program (e.g. selective) is about to run out of sessions written so far;
 * - a real test is coming up and has no practice program yet, or its program isn't turned on.
 */
export function parentAlerts(children: Child[], allAttempts: Attempt[], family: FamilyDoc | null, now = Date.now()): ParentAlert[] {
  const out: ParentAlert[] = []

  // 0. Backup every 3 months, once there are results worth keeping.
  const finished = allAttempts.filter((a) => a.status !== 'in-progress').length
  const last = family?.lastBackupAt
  if (finished >= 10 && (!last || now - last > 90 * DAY))
    out.push({
      level: 'info',
      text: last
        ? `Time for a backup: the last one was on ${fmtDay(new Date(last))}. Settings → Download backup.`
        : `Keep your own copy of the results: Settings → Download backup.`,
    })
  const today = dayKey(now)
  for (const child of children) {
    const attempts = allAttempts.filter((a) => a.childId === child.id)

    // 1. Running low on sessions
    for (const pid of child.activePrograms) {
      const program = content.programById[pid]
      if (!program?.ongoing) continue
      if (program.topics) continue
      if (program.onDemand) {
        // Papers to try whenever: only worth a reminder once every one has been tried.
        const untried = dailyTests(pid).filter((t) => !mainAttempt(attempts, pid, t.id)).length
        if (!untried)
          out.push({ level: 'info', childId: child.id, text: `${program.shortTitle}: ${child.name} has tried every paper so far. Ask Claude to write the next practice exam.` })
        continue
      }
      if (program.routine) {
        // Daily Learning: each written activity runs out on its own (spelling: 5 sessions per list).
        const sections: (readonly [string, string, number])[] = isPrep(child)
          ? [['sound', 'Sound of the Day lessons', 2], ['reader', 'Little Reader stories', 1], ['mathsfun', 'Maths Fun activities', 1]]
          : [['reading', 'Reading texts', 1], ['skill', 'Maths Skill of the Day lessons', 1], ['problem', 'Problems of the Day', 1], ['spelling', 'Spelling lists', 5]]
        for (const [section, name, per] of sections) {
          const left = (content.testsByProgram[pid] ?? []).filter((t) => t.section === section && !mainAttempt(attempts, pid, t.id)).length
          if (left * per <= LOW_DAYS)
            out.push({ level: 'warn', childId: child.id, text: `Daily Learning: ${child.name} has ${left ? `${left} ${name} left` : `done all the ${name} written so far`}. Ask Claude to write the next block.` })
        }
        continue
      }
      const seq = dailyTests(pid)
      const remaining = seq.filter((t) => !mainAttempt(attempts, pid, t.id)).length
      const start = child.programStart?.[pid]
      const from = start && start > today ? new Date(`${start}T00:00:00`).getTime() : now
      const runsOut = from + remaining * DAY
      // A checkpoint test falls due soon but none is written for this stage yet.
      const cp = checkpointStatus(pid, attempts, child, now)
      if (cp?.missing && cp.dueAt && cp.dueAt - now <= 14 * DAY)
        out.push({
          level: 'warn',
          childId: child.id,
          text: `${program.shortTitle}: ${child.name}'s next checkpoint test is due ${cp.dueAt <= now ? 'now' : `on ${fmtDay(new Date(cp.dueAt))}`}, but there isn't one written yet. Ask Claude to write the next checkpoint.`,
        })
      if (runsOut - now > LOW_DAYS * DAY) continue
      out.push({
        level: 'warn',
        childId: child.id,
        text: remaining
          ? `${program.shortTitle}: ${child.name} has ${remaining} session${remaining === 1 ? '' : 's'} left (until about ${fmtDay(new Date(runsOut))}). Ask Claude to write the next block.`
          : `${program.shortTitle}: ${child.name} has done every session written so far. Ask Claude to write the next block.`,
      })
    }

    // 2. Upcoming real tests
    if (!child.dob) continue
    for (const t of calendar.tests) {
      const date = dateInYearLevel(child, t.yearLevel, t.month, (t as { day?: number }).day)
      if (!date || date.getTime() < now) continue
      const remindFrom = new Date(date)
      remindFrom.setMonth(remindFrom.getMonth() - t.remindMonthsBefore)
      if (remindFrom.getTime() > now) continue
      const programs = t.programs.filter((p) => content.programById[p])
      if (!programs.length)
        out.push({
          level: 'warn',
          childId: child.id,
          text: `${t.label} is in ${fmtMonthYear(date)} for ${child.name}, and there's no practice program for it yet. Ask Claude to create one.`,
        })
      else if (!programs.some((p) => child.activePrograms.includes(p)))
        out.push({
          level: 'info',
          childId: child.id,
          text: `${t.label} is in ${fmtMonthYear(date)} for ${child.name}. Turn on ${programs.map((p) => content.programById[p].title).join(' or ')} in Settings.`,
        })
    }
  }
  return out
}
