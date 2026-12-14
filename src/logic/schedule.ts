import type { Attempt, Settings, Test } from '../types'
import { content } from '../content'
import { addDays, dayKey, testKey } from './util'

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
  | { kind: 'empty' }

/** What the Today screen should show for one program. */
export function todayFor(programId: string, attempts: Attempt[], settings: Settings, now = Date.now()): TodayState {
  const seq = (content.testsByProgram[programId] ?? []).filter((t) => !t.bonus)
  if (!seq.length) return { kind: 'empty' }
  const total = seq.length
  const next = seq.find((t) => !mainAttempt(attempts, programId, t.id))
  const today = dayKey(now)

  // Did he already finish a test in this program today?
  const doneToday = attempts
    .filter((a) => a.programId === programId && !a.isRetake && isFinished(a) && dayKey(a.finishedAt!) === today)
    .sort((a, b) => b.finishedAt! - a.finishedAt!)[0]

  if (!next) {
    if (doneToday) {
      const t = content.getTest(programId, doneToday.testId)!
      return { kind: 'done-today', doneTest: t, doneAttempt: doneToday, dayNumber: t.order, total }
    }
    return { kind: 'finished', total }
  }
  const resume = inProgressAttempt(attempts, programId, next.id)
  if (resume) return { kind: 'ready', test: next, resume, dayNumber: next.order, total }
  if (settings.paused) return { kind: 'paused' }

  if (doneToday && !settings.earlyUnlocks.includes(testKey(programId, next.id))) {
    const t = content.getTest(programId, doneToday.testId)!
    return { kind: 'done-today', doneTest: t, doneAttempt: doneToday, next, dayNumber: t.order, total }
  }
  return { kind: 'ready', test: next, dayNumber: next.order, total }
}

/** Can the child open this test now (to do it)? */
export function canStart(programId: string, testId: string, attempts: Attempt[], settings: Settings) {
  const test = content.getTest(programId, testId)
  if (!test) return false
  if (inProgressAttempt(attempts, programId, testId)) return true
  if (test.bonus) return !mainAttempt(attempts, programId, testId)
  if (settings.retakesAllowed.includes(testKey(programId, testId))) return true
  const s = todayFor(programId, attempts, settings)
  return s.kind === 'ready' && s.test.id === testId
}

/** Consecutive days (ending today or yesterday) with at least one finished test. */
export function streak(attempts: Attempt[], now = Date.now()) {
  const days = new Set(attempts.filter(isFinished).map((a) => dayKey(a.finishedAt!)))
  let d = dayKey(now)
  if (!days.has(d)) d = addDays(d, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}
