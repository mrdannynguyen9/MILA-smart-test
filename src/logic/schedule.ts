import type { Attempt, Child, Settings, Test } from '../types'
import { content } from '../content'
import { addDays, dayKey, testKey } from './util'
import { dateInYearLevel, stageOf, startsOn, yearLevelOn } from './plan'

export const isFinished = (a: Attempt) => a.status !== 'in-progress'

/** The attempt that counts for a test: the first finished non-retake one. */
export function mainAttempt(attempts: Attempt[], programId: string, testId: string) {
  return attempts
    .filter((a) => a.programId === programId && a.testId === testId && !a.isRetake && isFinished(a))
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0))[0]
}

export function inProgressAttempt(attempts: Attempt[], programId: string, testId: string) {
  return attempts.find((a) => a.programId === programId && a.testId === testId && a.status === 'in-progress')
}

export type TodayState =
  | { kind: 'ready'; test: Test; resume?: Attempt; dayNumber: number; total: number }
  | { kind: 'done-today'; doneTest: Test; doneAttempt: Attempt; next?: Test; dayNumber: number; total: number }
  | { kind: 'paused' }
  | { kind: 'finished'; total: number }
  /** Ongoing program: everything written so far is done; more is on the way. */
  | { kind: 'more-coming'; total: number }
  /** The next test belongs to a later school year. */
  | { kind: 'wait-year'; next: Test; opensOn?: Date; total: number }
  /** The child's start date for this program is still ahead. */
  | { kind: 'not-started'; startsOn: string }
  /** On-demand program (e.g. practice exams): nothing due, these are there to try any time. */
  | { kind: 'on-demand'; untried: Test[]; total: number; resume?: Attempt }
  | { kind: 'empty' }

/** The daily sequence: everything except bonus and checkpoint tests. */
export const dailyTests = (programId: string) => (content.testsByProgram[programId] ?? []).filter((t) => !t.bonus && !t.checkpoint)

const DAY = 86400000

export interface CheckpointStatus {
  /** The checkpoint to do now (due, or already started). */
  test?: Test
  resume?: Attempt
  /** When the next checkpoint falls due (ms), from the last checkpoint or the first session. */
  dueAt?: number
  /** Due (or due soon) but none written for the child's stage yet. */
  missing: boolean
}

/** Monthly (every N days) checkpoint tests: mixed, timed progress checks. */
export function checkpointStatus(programId: string, attempts: Attempt[], child?: Child, now = Date.now()): CheckpointStatus | undefined {
  const program = content.programById[programId]
  const every = program?.checkpointEveryDays
  if (!every) return undefined
  const cps = (content.testsByProgram[programId] ?? []).filter((t) => t.checkpoint)
  for (const t of cps) {
    const resume = inProgressAttempt(attempts, programId, t.id)
    if (resume) return { test: t, resume, missing: false }
  }
  const mine = attempts.filter((a) => a.programId === programId && !a.isRetake && isFinished(a))
  const isCp = (a: Attempt) => !!content.getTest(programId, a.testId)?.checkpoint
  const lastCp = Math.max(0, ...mine.filter(isCp).map((a) => a.finishedAt!))
  const firstDaily = Math.min(Infinity, ...mine.filter((a) => !isCp(a)).map((a) => a.finishedAt!))
  const anchor = lastCp || (firstDaily < Infinity ? firstDaily : 0)
  if (!anchor) return { missing: false }
  const dueAt = new Date(`${dayKey(anchor + every * DAY)}T00:00:00`).getTime()
  const level = child && yearLevelOn(child, new Date(now))
  const next = cps.find((t) => {
    if (mainAttempt(attempts, programId, t.id)) return false
    const st = stageOf(program, t.stage)
    return !st || level === undefined || st.yearLevel <= level
  })
  if (now < dueAt) return { dueAt, missing: !next }
  return next ? { test: next, dueAt, missing: false } : { dueAt, missing: true }
}

/** What the Today screen should show for one program. */
export function todayFor(programId: string, attempts: Attempt[], settings: Settings, child?: Child, now = Date.now()): TodayState {
  const seq = dailyTests(programId)
  if (!seq.length) return { kind: 'empty' }
  const program = content.programById[programId]
  const start = child && startsOn(child, programId, now)
  if (start) return { kind: 'not-started', startsOn: start }
  if (program?.onDemand) {
    const resume = attempts.find((a) => a.programId === programId && a.status === 'in-progress')
    return { kind: 'on-demand', untried: seq.filter((t) => !mainAttempt(attempts, programId, t.id)), total: seq.length, resume }
  }
  const cp = checkpointStatus(programId, attempts, child, now)
  if (cp?.resume && cp.test) return { kind: 'ready', test: cp.test, resume: cp.resume, dayNumber: cp.test.order, total: seq.length }
  const total = seq.length
  const next = seq.find((t) => !mainAttempt(attempts, programId, t.id))
  const today = dayKey(now)

  // Did he already finish a test in this program today?
  const doneToday = attempts
    .filter((a) => a.programId === programId && !a.isRetake && !a.learning && isFinished(a) && dayKey(a.finishedAt!) === today)
    .sort((a, b) => b.finishedAt! - a.finishedAt!)[0]

  if (!next) {
    if (doneToday) {
      const t = content.getTest(programId, doneToday.testId)!
      return { kind: 'done-today', doneTest: t, doneAttempt: doneToday, dayNumber: t.order, total }
    }
    if (cp?.test && !settings.paused) return { kind: 'ready', test: cp.test, dayNumber: cp.test.order, total }
    return program?.ongoing ? { kind: 'more-coming', total } : { kind: 'finished', total }
  }
  const resume = inProgressAttempt(attempts, programId, next.id)
  if (resume) return { kind: 'ready', test: next, resume, dayNumber: next.order, total }
  if (settings.paused) return { kind: 'paused' }

  // Multi-year programs: tests for a later school year wait until the child gets there.
  const stage = stageOf(program, next.stage)
  const level = child && yearLevelOn(child, new Date(now))
  if (stage && level !== undefined && level < stage.yearLevel)
    return { kind: 'wait-year', next, opensOn: dateInYearLevel(child!, stage.yearLevel, 1), total }

  if (doneToday && !settings.earlyUnlocks.includes(testKey(programId, next.id))) {
    const t = content.getTest(programId, doneToday.testId)!
    return { kind: 'done-today', doneTest: t, doneAttempt: doneToday, next, dayNumber: t.order, total }
  }
  // A checkpoint test that is due takes today's place; the daily sessions carry on tomorrow.
  if (cp?.test) return { kind: 'ready', test: cp.test, dayNumber: cp.test.order, total }
  return { kind: 'ready', test: next, dayNumber: next.order, total }
}

// ─── Daily Learning: each activity (test section) runs its own sequence, one a day ───

const learningTests = (programId: string, section: string) =>
  (content.testsByProgram[programId] ?? []).filter((t) => t.section === section && !t.bonus).sort((a, b) => a.order - b.order)

export type SectionState =
  | { kind: 'ready'; test: Test; resume?: Attempt }
  | { kind: 'done-today'; doneTest: Test; doneAttempt: Attempt }
  | { kind: 'none' }

/** Today's item of one Daily Learning activity (Reading, Skill of the Day, Problem of the Day). */
export function sectionToday(programId: string, section: string, attempts: Attempt[], now = Date.now()): SectionState {
  const seq = learningTests(programId, section)
  const ids = new Set(seq.map((t) => t.id))
  const today = dayKey(now)
  const doneToday = attempts
    .filter((a) => a.programId === programId && ids.has(a.testId) && !a.isRetake && isFinished(a) && dayKey(a.finishedAt!) === today)
    .sort((a, b) => b.finishedAt! - a.finishedAt!)[0]
  if (doneToday) return { kind: 'done-today', doneTest: seq.find((t) => t.id === doneToday.testId)!, doneAttempt: doneToday }
  const next = seq.find((t) => !mainAttempt(attempts, programId, t.id))
  if (!next) return { kind: 'none' }
  return { kind: 'ready', test: next, resume: inProgressAttempt(attempts, programId, next.id) }
}

export type SpellingState =
  | { kind: 'ready'; list: Test; step: number; earlier: Attempt[] }
  | { kind: 'done-today'; doneAttempt: Attempt; list?: Test }
  | { kind: 'none' }

/**
 * Spelling: one list over 5 sessions, one a day: 0 learn, 1–3 practise, 4 quiz (the list's own test).
 * Worked out from what has been saved, so it follows the child across iPads.
 */
export function spellingToday(programId: string, attempts: Attempt[], now = Date.now()): SpellingState {
  const lists = learningTests(programId, 'spelling')
  const ids = new Set(lists.map((t) => t.id))
  const mine = attempts.filter((a) => a.programId === programId && isFinished(a) && !a.isRetake && (ids.has(a.testId) || a.learning?.activity === 'spelling'))
  const today = mine.filter((a) => dayKey(a.finishedAt!) === dayKey(now)).sort((a, b) => b.finishedAt! - a.finishedAt!)[0]
  if (today) return { kind: 'done-today', doneAttempt: today, list: lists.find((t) => t.id === (today.learning?.list ?? today.testId)) }
  const list = lists.find((t) => !mainAttempt(attempts, programId, t.id))
  if (!list) return { kind: 'none' }
  const earlier = mine.filter((a) => a.learning?.list === list.id)
  return { kind: 'ready', list, step: Math.min(4, earlier.length), earlier }
}

/** Can the child open this test now (to do it)? */
export function canStart(programId: string, testId: string, attempts: Attempt[], settings: Settings, child?: Child) {
  const test = content.getTest(programId, testId)
  if (!test) return false
  if (inProgressAttempt(attempts, programId, testId)) return true
  if (test.bonus) return !mainAttempt(attempts, programId, testId)
  if (settings.retakesAllowed.includes(testKey(programId, testId))) return true
  // Practice topics can be redone as often as the child likes.
  if (content.programById[programId]?.topics) return !(child && startsOn(child, programId))
  if (content.programById[programId]?.onDemand) return !(child && startsOn(child, programId)) && !mainAttempt(attempts, programId, testId)
  // Daily Learning: each activity has its own sequence (and isn't paused by "Daily tests are on").
  if (content.programById[programId]?.routine) {
    if (test.section === 'spelling') {
      const sp = spellingToday(programId, attempts)
      return sp.kind === 'ready' && sp.step === 4 && sp.list.id === testId
    }
    const st = sectionToday(programId, test.section, attempts)
    return st.kind === 'ready' && st.test.id === testId
  }
  const s = todayFor(programId, attempts, settings, child)
  return s.kind === 'ready' && s.test.id === testId
}

/** Consecutive days (ending today or yesterday) with at least one finished test. */
export function streak(attempts: Attempt[], now = Date.now()) {
  // Tests only: Daily Learning has its own streak.
  const days = new Set(attempts.filter((a) => isFinished(a) && !a.learning).map((a) => dayKey(a.finishedAt!)))
  let d = dayKey(now)
  if (!days.has(d)) d = addDays(d, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}
