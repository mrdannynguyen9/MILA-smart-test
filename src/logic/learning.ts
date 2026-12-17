import type { Attempt, Child, LearningActivity, LearningRecord, Settings } from '../types'
import { content } from '../content'
import { sectionToday, spellingToday } from './schedule'
import { isPrep, letterToday, readerToday, soundToday, wordsToday } from './prep'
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
  /** Shown instead of "Coming soon" while it has nothing for today. */
  waiting?: string
}

/** The routine, in the order the child does it (decided 2026-12-16). */
export const ACTIVITIES: ActivityInfo[] = [
  { id: 'reading', name: 'Reading', icon: '📖', minutes: '15 min', ready: true, blurb: 'Read today’s text and answer 8 questions.' },
  { id: 'numbers', name: 'Number Practice', icon: '🔢', minutes: '10 min', ready: true, blurb: 'A 2-minute sprint, then mixed + − × ÷.' },
  { id: 'skill', name: 'Maths Skill of the Day', icon: '🧮', minutes: '20 min', ready: true, blurb: 'A short lesson and 24 questions.' },
  { id: 'problem', name: 'Problem of the Day', icon: '🧩', minutes: '5 min', ready: true, blurb: 'Two puzzles that need thinking. There’s a hint if you’re stuck.' },
  { id: 'spelling', name: 'Spelling', icon: '🔤', minutes: '5 min', ready: true, blurb: 'This week’s spelling words.' },
  { id: 'quickwrite', name: 'Quick Write', icon: '✏️', minutes: '5 min', ready: true, blurb: 'Write on paper for 5 minutes.' },
]

/** Prep (docs/PREP-LEARNING-PLAN.md): short, read aloud, tap answers. Same engine, its own tasks. */
export const PREP_ACTIVITIES: ActivityInfo[] = [
  { id: 'sound', name: 'Sound of the Day', icon: '🔤', minutes: '3 min', ready: true, blurb: 'Today’s letter and its sound, with pictures.' },
  { id: 'reader', name: 'Little Reader', icon: '📖', minutes: '4 min', ready: true, blurb: 'A little story to listen to, then read.', waiting: 'The next story opens with your next new sound' },
  { id: 'words', name: 'Magic Words', icon: '⭐', minutes: '2 min', ready: true, blurb: 'Find the Magic Words.' },
  { id: 'numbers', name: 'Number Practice', icon: '🔢', minutes: '3 min', ready: true, blurb: 'Counting and numbers with pictures.' },
  { id: 'mathsfun', name: 'Maths Fun', icon: '🧩', minutes: '3 min', ready: true, blurb: 'Patterns, shapes and more.' },
  { id: 'letters', name: 'Letter Writing', icon: '✏️', minutes: '2 min', ready: true, blurb: 'Write today’s letter on paper.', waiting: 'After your first sound' },
]

/** Every activity, for looking up names and icons. */
export const ALL_ACTIVITIES: ActivityInfo[] = [...ACTIVITIES, ...PREP_ACTIVITIES.filter((p) => !ACTIVITIES.some((a) => a.id === p.id))]
export const activityInfo = (id: LearningActivity | undefined, child?: Child) =>
  (child && isPrep(child) ? PREP_ACTIVITIES : ACTIVITIES).find((a) => a.id === id) ?? ALL_ACTIVITIES.find((a) => a.id === id)

/** The child's set of tasks (Prep or school), minus the ones the parent switched off. */
export const activitiesFor = (child: Child) => (isPrep(child) ? PREP_ACTIVITIES : ACTIVITIES).filter((a) => !child.learning?.off?.includes(a.id))

/** Which activity a Daily Learning attempt is: its record, or (Skill of the Day) its test's section. */
export function activityOf(a: Attempt): LearningActivity | undefined {
  if (a.programId !== LEARNING_PROGRAM) return undefined
  return a.learning?.activity ?? (content.getTest(a.programId, a.testId)?.section as LearningActivity | undefined)
}

const isLearning = (a: Attempt) => a.programId === LEARNING_PROGRAM && a.status !== 'in-progress' && !a.isRetake && !!activityOf(a)

/** Finished records of one activity (newest first). */
export const recordsOf = (attempts: Attempt[], activity?: LearningActivity) =>
  attempts.filter((a) => isLearning(a) && (!activity || activityOf(a) === activity)).sort((x, y) => (y.finishedAt ?? 0) - (x.finishedAt ?? 0))

const STEP_NAMES = ['Learn the words', 'Practise', 'Practise', 'Practise', 'Quiz']

/** What today's item of an activity is (title shown on the checklist), and whether there is one. */
export function todayItem(attempts: Attempt[], id: LearningActivity, child?: Child): { available: boolean; title?: string } {
  if (id === 'sound') {
    if (!child) return { available: false }
    const s = soundToday(child, attempts)
    if (s.kind === 'none') return { available: false }
    if (s.kind === 'review') return { available: true, title: 'Review day' }
    return { available: true, title: s.kind === 'ready' ? s.test.title : content.getTest(LEARNING_PROGRAM, s.doneAttempt.testId)?.title ?? 'Review day' }
  }
  if (id === 'reader') {
    const s = readerToday(attempts)
    return s.kind === 'none' ? { available: false } : { available: true, title: s.kind === 'ready' ? s.test.title : content.getTest(LEARNING_PROGRAM, s.doneAttempt.testId)?.title }
  }
  if (id === 'words') {
    const s = wordsToday(attempts)
    if (s.kind === 'none') return { available: false }
    if (s.kind === 'done-today') return { available: true, title: s.doneAttempt.learning?.word ? `New word: ${s.doneAttempt.learning.word}` : 'Review' }
    return { available: true, title: s.newWord ? `New word: ${s.newWord.word}` : 'Review' }
  }
  if (id === 'letters') {
    const s = letterToday(attempts)
    if (s.kind !== 'none') return { available: true, title: `Letter ${s.letter}` }
    // Before the very first sound is done: today's letter is the one being learnt today.
    const first = child ? soundToday(child, attempts) : undefined
    return first?.kind === 'ready' ? { available: true, title: `Letter ${first.test.sound}` } : { available: false }
  }
  if (id === 'mathsfun') {
    const s = sectionToday(LEARNING_PROGRAM, id, attempts)
    return s.kind === 'none' ? { available: false } : { available: true, title: s.kind === 'ready' ? s.test.title : s.doneTest.title }
  }
  if (id === 'reading' || id === 'skill' || id === 'problem') {
    const s = sectionToday(LEARNING_PROGRAM, id, attempts)
    return s.kind === 'none' ? { available: false } : { available: true, title: s.kind === 'ready' ? s.test.title : s.doneTest.title }
  }
  if (id === 'spelling') {
    const s = spellingToday(LEARNING_PROGRAM, attempts)
    if (s.kind === 'none') return { available: false }
    if (s.kind === 'done-today') return { available: true, title: s.list?.title }
    return { available: true, title: `${s.list.title} · ${STEP_NAMES[s.step]}${s.step >= 1 && s.step <= 3 ? ` ${s.step} of 3` : ''}` }
  }
  return { available: true }
}

/**
 * Today's tasks: the activities that are on and built. Written-content activities only count while there is
 * one to do or one was done today (not when everything written so far is finished).
 */
export function tasksToday(child: Child, attempts: Attempt[], _settings?: Settings) {
  return activitiesFor(child).filter((a) => a.ready && todayItem(attempts, a.id, child).available)
}

export const doneToday = (attempts: Attempt[], activity: LearningActivity, now = Date.now()) =>
  recordsOf(attempts, activity).some((a) => dayKey(a.finishedAt!) === dayKey(now))

/** Days in a row (ending today or yesterday) with the core tasks done: Reading + Number Practice (Prep: Sound of the Day + Number Practice). */
export function learningStreak(attempts: Attempt[], now = Date.now(), child?: Child) {
  const days = (act: LearningActivity) => new Set(recordsOf(attempts, act).map((a) => dayKey(a.finishedAt!)))
  const r = days(child && isPrep(child, now) ? 'sound' : 'reading')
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
