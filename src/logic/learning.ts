import type { Attempt, Child, LearningActivity, LearningRecord } from '../types'
import { addDays, dayKey, uid } from './util'

export const LEARNING_PROGRAM = 'daily-learning'

export interface ActivityInfo {
  id: LearningActivity
  name: string
  icon: string
  minutes: string
  /** Built and has content. Others show as "coming soon". */
  ready: boolean
  blurb: string
}

/** The routine, in the order the child does it (decided 2026-12-16). */
export const ACTIVITIES: ActivityInfo[] = [
  { id: 'reading', name: 'Reading', icon: '📖', minutes: '15 min', ready: true, blurb: 'Read your own book, then tell us about it.' },
  { id: 'numbers', name: 'Number Practice', icon: '🔢', minutes: '10 min', ready: true, blurb: 'A 2-minute sprint, then mixed + − × ÷.' },
  { id: 'skill', name: 'Maths Skill of the Day', icon: '🧮', minutes: '20 min', ready: false, blurb: 'A short lesson and 24 questions.' },
  { id: 'problem', name: 'Problem of the Day', icon: '🧩', minutes: '5 min', ready: false, blurb: 'A puzzle that needs thinking.' },
  { id: 'spelling', name: 'Spelling', icon: '🔤', minutes: '5 min', ready: false, blurb: 'This week’s spelling words.' },
  { id: 'quickwrite', name: 'Quick Write', icon: '✏️', minutes: '5 min', ready: true, blurb: 'Write on paper for 5 minutes.' },
]

/** Activities the parent hasn't switched off. */
export const activitiesFor = (child: Child) => ACTIVITIES.filter((a) => !child.learning?.off?.includes(a.id))

const isLearning = (a: Attempt) => a.programId === LEARNING_PROGRAM && a.status !== 'in-progress' && !!a.learning

/** Finished records of one activity (newest first). */
export const recordsOf = (attempts: Attempt[], activity?: LearningActivity) =>
  attempts.filter((a) => isLearning(a) && (!activity || a.learning!.activity === activity)).sort((x, y) => (y.finishedAt ?? 0) - (x.finishedAt ?? 0))

export const doneToday = (attempts: Attempt[], activity: LearningActivity, now = Date.now()) =>
  recordsOf(attempts, activity).some((a) => dayKey(a.finishedAt!) === dayKey(now))

/** Days in a row (ending today or yesterday) with Reading and Number Practice both done. */
export function learningStreak(attempts: Attempt[], now = Date.now()) {
  const days = (act: LearningActivity) => new Set(recordsOf(attempts, act).map((a) => dayKey(a.finishedAt!)))
  const r = days('reading')
  const n = days('numbers')
  const both = (d: string) => r.has(d) && n.has(d)
  let d = dayKey(now)
  if (!both(d)) d = addDays(d, -1)
  let count = 0
  while (both(d)) {
    count++
    d = addDays(d, -1)
  }
  return count
}

/** A finished Daily Learning record, saved like a test attempt (same sync, backups, reports). */
export function learningAttempt(child: Child, record: LearningRecord, startedAt: number, score?: { right: number; total: number }): Attempt {
  const now = Date.now()
  return {
    id: uid(),
    childId: child.id,
    programId: LEARNING_PROGRAM,
    testId: `${record.activity}:${dayKey(now)}`,
    status: 'done',
    startedAt,
    finishedAt: now,
    answers: {},
    currentIndex: 0,
    ...(score ? { score: score.right, maxScore: score.total } : {}),
    learning: record,
  }
}
