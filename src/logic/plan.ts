import type { Child, Program, Stage } from '../types'
import { dayKey } from './util'

/**
 * School years in Victoria: a child starts Prep (year 0) in the year they turn 5
 * if their birthday is on or before 30 April, otherwise the next year.
 * A parent can shift this by a year (`yearAdjust`) for an early start or a repeated year.
 */
export function prepYear(child: Child): number | undefined {
  if (!child.dob) return undefined
  const [y, m, d] = child.dob.split('-').map(Number)
  const born = m < 4 || (m === 4 && d <= 30) ? y + 5 : y + 6
  return born - (child.yearAdjust ?? 0)
}

/** School year in a calendar year: 0 = Prep, 3 = Year 3. Undefined without a date of birth. */
export function yearLevelIn(child: Child, calendarYear: number): number | undefined {
  const p = prepYear(child)
  return p === undefined ? undefined : calendarYear - p
}

export const yearLevelOn = (child: Child, date = new Date()) => yearLevelIn(child, date.getFullYear())

export function yearName(level: number | undefined) {
  if (level === undefined) return 'school year unknown'
  if (level < 0) return 'not at school yet'
  if (level === 0) return 'Prep'
  if (level > 12) return 'finished school'
  return `Year ${level}`
}

/** First day of a month in the calendar year the child is in a given school year. */
export function dateInYearLevel(child: Child, yearLevel: number, month: number, day = 1): Date | undefined {
  const p = prepYear(child)
  return p === undefined ? undefined : new Date(p + yearLevel, month - 1, day)
}

/** When the child sits this program's real test (approximate: first of the month). */
export const targetDate = (child: Child, program: Program) =>
  program.target ? dateInYearLevel(child, program.target.yearLevel, program.target.month, program.target.day) : undefined

/** Suggested first day for a program (never in the past). Undefined = start now. */
export function suggestedStart(child: Child, program: Program, today = new Date()): string | undefined {
  let d: Date | undefined
  if (program.startAt) d = dateInYearLevel(child, program.startAt.yearLevel, program.startAt.month)
  else if (program.startWeeksBefore && program.target) {
    const t = targetDate(child, program)
    if (t) d = new Date(t.getTime() - program.startWeeksBefore * 7 * 86400000)
  }
  if (!d || d <= today) return undefined
  return dayKey(d.getTime())
}

/** Start dates for newly turned-on programs. */
export function startsFor(child: Child, programs: Program[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of programs) {
    const s = suggestedStart(child, p)
    if (s) out[p.id] = s
  }
  return out
}

/** The child's chosen start date for a program, if it is still in the future. */
export function startsOn(child: Child, programId: string, now = Date.now()): string | undefined {
  const s = child.programStart?.[programId]
  return s && s > dayKey(now) ? s : undefined
}

export const stageOf = (program: Program, id: string | undefined): Stage | undefined =>
  id ? program.stages?.find((s) => s.id === id) : undefined

/** "5 years, 6 months" / "7 weeks" / "3 days" until a date. */
export function timeUntil(date: Date, now = new Date()) {
  const days = Math.round((date.getTime() - now.getTime()) / 86400000)
  if (days <= 0) return 'now'
  if (days < 21) return `${days} day${days === 1 ? '' : 's'}`
  if (days < 120) return `${Math.round(days / 7)} weeks`
  const months = Math.round(days / 30.44)
  const y = Math.floor(months / 12)
  const m = months % 12
  if (!y) return `${m} months`
  return `${y} year${y === 1 ? '' : 's'}${m ? `, ${m} month${m === 1 ? '' : 's'}` : ''}`
}

export const fmtMonthYear = (d: Date) => d.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })

/** "Thu, 1 Apr 2027" from "2027-04-01" (or a Date). */
export const fmtDay = (d: string | Date) =>
  (typeof d === 'string' ? new Date(`${d}T00:00:00`) : d).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** "Tuesday 15 December 2026". */
export const fmtLongDay = (d = new Date()) => d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Kid-facing countdown to the program's real test, e.g. "about 85 days until your NAPLAN test". */
export function countdown(child: Child, program: Program, now = new Date()): string | undefined {
  const td = targetDate(child, program)
  if (!td || !program.target) return undefined
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((td.getTime() - start.getTime()) / 86400000)
  const label = program.target.label
  if (days < 0) return undefined
  if (days === 0) return `your ${label} is around now. You've got this!`
  if (days === 1) return `your ${label} is about tomorrow!`
  if (days <= 120) return `about ${days} days until your ${label}`
  return `about ${timeUntil(td, now)} until your ${label}`
}
