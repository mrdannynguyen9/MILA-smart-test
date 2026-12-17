// Prep Daily Learning (docs/PREP-LEARNING-PLAN.md): which sound, story, Magic Word and letter come today,
// Prep Number Practice questions, and what the parent sees (sounds and words known, the weekly summary).
// Everything is worked out from the saved attempts, so it follows the child across iPads.
import type { Attempt, Child, Question, QuizTest, TapItem } from '../types'
import { content } from '../content'
import magic from '../content/programs/daily-learning/magicwords.json'
import { yearLevelOn } from './plan'
import { isFinished, mainAttempt } from './schedule'
import { addDays, dayKey, seededShuffle } from './util'

export const PREP_PROGRAM = 'daily-learning'

/** Prep (or not at school yet): the Prep set of Daily Learning tasks. */
export function isPrep(child: Child, now = Date.now()) {
  const y = yearLevelOn(child, new Date(now))
  return y !== undefined && y <= 0
}

export interface MagicWord {
  word: string
  sentence: string
}
export const MAGIC_WORDS: MagicWord[] = magic.words

const weekday = (now: number) => new Date(now).getDay() // 0 Sunday … 6 Saturday
const isWeekend = (now: number) => weekday(now) === 0 || weekday(now) === 6

const quizzes = (section: string) =>
  (content.testsByProgram[PREP_PROGRAM] ?? [])
    .filter((t): t is QuizTest => t.section === section && t.kind === 'quiz' && !t.bonus)
    .sort((a, b) => a.order - b.order)

export const soundLessons = () => quizzes('sound')
export const readerStories = () => quizzes('reader')

const finished = (attempts: Attempt[]) => attempts.filter((a) => a.programId === PREP_PROGRAM && isFinished(a) && !a.isRetake)

/** Finished records of a Prep activity: its lesson tests, or saved records with that activity. */
function recordsOfPrep(attempts: Attempt[], activity: string, section = activity) {
  const ids = new Set(quizzes(section).map((t) => t.id))
  return finished(attempts)
    .filter((a) => a.learning?.activity === activity || ids.has(a.testId))
    .sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0))
}
const doneOn = (recs: Attempt[], now: number) => recs.filter((a) => dayKey(a.finishedAt!) === dayKey(now)).pop()

/** Sounds whose lesson is done, in the order they were learnt. */
export function learntSounds(attempts: Attempt[]) {
  return soundLessons()
    .map((t) => ({ t, a: mainAttempt(attempts, PREP_PROGRAM, t.id) }))
    .filter((x) => x.a)
    .sort((x, y) => (x.a!.finishedAt ?? 0) - (y.a!.finishedAt ?? 0))
    .map((x) => x.t)
}

// ─── 🔤 Sound of the Day ───

export type SoundState =
  | { kind: 'ready'; test: QuizTest }
  | { kind: 'review'; questions: Question[]; sounds: string[] }
  | { kind: 'done-today'; doneAttempt: Attempt }
  | { kind: 'none' }

/**
 * A new sound on weekdays when allowed: if the parent ticks the sounds taught at school, only those;
 * otherwise the app's own pace, 3 new sounds a week (Mon, Wed, Fri). Other days and weekends: a review of
 * sounds already learnt (6 questions from their lessons). The very first sound comes on any day.
 */
export function soundToday(child: Child, attempts: Attempt[], now = Date.now()): SoundState {
  const today = doneOn(recordsOfPrep(attempts, 'sound'), now)
  if (today) return { kind: 'done-today', doneAttempt: today }
  const learnt = learntSounds(attempts)
  const school = child.learning?.schoolSounds
  const next = soundLessons().find((t) => !mainAttempt(attempts, PREP_PROGRAM, t.id) && (!school || school.includes(t.sound ?? '')))
  const day = weekday(now)
  const newDay = !learnt.length || (!isWeekend(now) && (school ? true : day === 1 || day === 3 || day === 5))
  if (next && newDay) return { kind: 'ready', test: next }
  if (!learnt.length) return { kind: 'none' }
  return { kind: 'review', ...soundReview(learnt, dayKey(now)) }
}

/** Review day: 6 questions from the lessons of learnt sounds, mostly the latest 5 (same set all day). */
function soundReview(learnt: QuizTest[], seed: string) {
  const recent = learnt.slice(-5)
  const pool = recent.flatMap((t) => t.questions.map((q) => ({ q, t })))
  const older = learnt.slice(0, -5).flatMap((t) => t.questions.map((q) => ({ q, t })))
  const picked = [...seededShuffle(pool, seed).slice(0, 4), ...seededShuffle(older.length ? older : pool, seed + 'x').slice(0, 2)]
  const seen = new Set<string>()
  const qs: Question[] = []
  for (const { q, t } of picked) {
    const key = `${t.id}-${q.id}`
    if (seen.has(key)) continue
    seen.add(key)
    qs.push({ ...q, id: key })
  }
  return { questions: qs.slice(0, 6), sounds: recent.map((t) => t.sound ?? '') }
}

// ─── ⭐ Magic Words ───

export type WordsState =
  | { kind: 'ready'; newWord?: MagicWord; known: MagicWord[] }
  | { kind: 'done-today'; doneAttempt: Attempt }
  | { kind: 'none' }

/** Words introduced so far (in list order). */
export function knownWords(attempts: Attempt[]) {
  const n = recordsOfPrep(attempts, 'words').filter((a) => a.learning?.word).length
  return MAGIC_WORDS.slice(0, n)
}

/** A new word every second session on weekdays (the first session always), then review of known words. */
export function wordsToday(attempts: Attempt[], now = Date.now()): WordsState {
  if (!MAGIC_WORDS.length) return { kind: 'none' }
  const recs = recordsOfPrep(attempts, 'words')
  const today = doneOn(recs, now)
  if (today) return { kind: 'done-today', doneAttempt: today }
  const known = knownWords(attempts)
  const sinceNew = recs.length - 1 - recs.map((a) => !!a.learning?.word).lastIndexOf(true)
  const wantNew = !known.length || (!isWeekend(now) && sinceNew >= 1)
  const newWord = wantNew && known.length < MAGIC_WORDS.length ? MAGIC_WORDS[known.length] : undefined
  return { kind: 'ready', newWord, known }
}

/** Today's Magic Words taps: find the word among 3 (4 once 4 words are known). */
export function wordTaps(state: Extract<WordsState, { kind: 'ready' }>, seed: string) {
  const all = state.newWord ? [...state.known, state.newWord] : state.known
  const targets = seededShuffle(
    [...(state.newWord ? [state.newWord, state.newWord] : []), ...seededShuffle(all, seed).slice(0, 6)],
    seed + 't',
  ).slice(0, 6)
  const others = MAGIC_WORDS.filter((w) => !all.includes(w))
  return targets.map((w, i) => {
    const n = all.length >= 4 ? 4 : 3
    const distract = seededShuffle([...all.filter((x) => x !== w), ...others.slice(0, 4)], `${seed}${i}`).slice(0, n - 1)
    return { word: w, choices: seededShuffle([w, ...distract], `${seed}c${i}`).map((x) => x.word) }
  })
}

// ─── 📖 Little Reader ───

export type ReaderState = { kind: 'ready'; test: QuizTest } | { kind: 'done-today'; doneAttempt: Attempt } | { kind: 'none' }

/** The next story whose sounds and Magic Words he knows. None yet → the task waits. */
export function readerToday(attempts: Attempt[], now = Date.now()): ReaderState {
  const today = doneOn(recordsOfPrep(attempts, 'reader'), now)
  if (today) return { kind: 'done-today', doneAttempt: today }
  const sounds = new Set(learntSounds(attempts).map((t) => t.sound))
  const words = new Set(knownWords(attempts).map((w) => w.word.toLowerCase()))
  const next = readerStories().find(
    (t) =>
      !mainAttempt(attempts, PREP_PROGRAM, t.id) &&
      (t.needsSounds ?? []).every((s) => sounds.has(s)) &&
      (t.needsWords ?? []).every((w) => words.has(w.toLowerCase())),
  )
  return next ? { kind: 'ready', test: next } : { kind: 'none' }
}

// ─── ✏️ Letter Writing ───

/** Today's letter: the sound learnt today, otherwise the latest one. */
export function letterToday(attempts: Attempt[], now = Date.now()) {
  const recs = recordsOfPrep(attempts, 'letters')
  const today = doneOn(recs, now)
  const learnt = learntSounds(attempts)
  if (!learnt.length) return { kind: 'none' as const }
  const letter = learnt[learnt.length - 1].sound ?? ''
  return today ? { kind: 'done-today' as const, doneAttempt: today, letter: today.learning?.letter ?? letter } : { kind: 'ready' as const, letter }
}

// ─── 🔢 Prep Number Practice (generated, tap answers) ───

export const PREP_LEVEL_NAMES: Record<number, string> = {
  1: 'Counting to 5, how many dots',
  2: 'Counting to 10, more or fewer, before and after',
  3: 'Counting to 20, ten frames, making 5 and 10',
  4: 'Adding and taking away to 10, sharing',
  5: 'To 20: making 10, doubles, sharing',
}
export const PREP_MAX_LEVEL = 5

export interface PrepNumberItem {
  /** Shown above the choices (e.g. a row of apples), or an SVG picture. */
  show?: string
  svg?: string
  text: string
  say: string
  choices: string[]
  answer: string
  skill: string
}

const rnd = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1))
const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]
const THINGS: [string, string][] = [
  ['🍎', 'apples'], ['⭐', 'stars'], ['🐟', 'fish'], ['🚗', 'cars'], ['🦆', 'ducks'],
  ['🍓', 'strawberries'], ['🐞', 'ladybirds'], ['⚽', 'balls'], ['🌸', 'flowers'], ['🐸', 'frogs'],
]
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']

/** Rows of 5, like a ten frame, so they are easy to count. */
const group = (emoji: string, n: number) =>
  Array.from({ length: Math.ceil(n / 5) }, (_, r) => emoji.repeat(Math.min(5, n - r * 5))).join('\n')

/** 4 number choices: the answer and close numbers (≥ 0), shuffled. */
function numChoices(answer: number, max: number) {
  const set = new Set([answer])
  for (const d of [1, -1, 2, -2, 3, -3, 4]) {
    if (set.size >= 4) break
    const v = answer + d
    if (v >= 0 && v <= Math.max(max, answer + 4)) set.add(v)
  }
  return [...set].sort(() => Math.random() - 0.5).map(String)
}

function dice(n: number) {
  const P: Record<number, [number, number][]> = {
    1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]], 6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
  }
  const dots = P[n].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='9' fill='#1F2A44'/>`).join('')
  return `<svg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'><rect x='4' y='4' width='92' height='92' rx='16' fill='#fff' stroke='#1F2A44' stroke-width='4'/>${dots}</svg>`
}

function tenFrame(n: number) {
  const frames = Math.ceil(Math.max(n, 1) / 10)
  let out = ''
  for (let f = 0; f < frames; f++)
    for (let i = 0; i < 10; i++) {
      const x = 10 + (i % 5) * 44 + f * 240
      const y = 10 + Math.floor(i / 5) * 44
      out += `<rect x='${x}' y='${y}' width='44' height='44' fill='#fff' stroke='#1F2A44' stroke-width='3'/>`
      if (f * 10 + i < n) out += `<circle cx='${x + 22}' cy='${y + 22}' r='15' fill='#E0533D'/>`
    }
  return `<svg viewBox='0 0 ${frames * 240} 108' xmlns='http://www.w3.org/2000/svg'>${out}</svg>`
}

export function prepNumberItem(level: number): PrepNumberItem {
  const [e, name] = pick(THINGS)
  const kinds: string[] =
    level <= 1 ? ['count', 'count', 'dice', 'after'] :
    level === 2 ? ['count', 'dice', 'more', 'after', 'before', 'numeral'] :
    level === 3 ? ['count', 'frame', 'make', 'between', 'more'] :
    level === 4 ? ['add', 'take', 'share', 'make', 'frame'] :
    ['add', 'take', 'make10', 'double', 'share', 'count']
  const k = pick(kinds)
  const max = level <= 1 ? 5 : level === 2 ? 10 : level === 3 ? 20 : level === 4 ? 10 : 20
  switch (k) {
    case 'count': {
      const n = rnd(level <= 1 ? 1 : 3, Math.min(max, level >= 3 ? 15 : max))
      return { show: group(e, n), text: `How many ${name}?`, say: `How many ${name}? Count them.`, choices: numChoices(n, max), answer: String(n), skill: 'prep.count' }
    }
    case 'dice': {
      const n = rnd(1, level <= 1 ? 5 : 6)
      return { svg: dice(n), text: 'How many dots?', say: 'How many dots? Try to see it without counting.', choices: numChoices(n, 6), answer: String(n), skill: 'prep.subitise' }
    }
    case 'frame': {
      const n = rnd(level <= 3 ? 6 : 8, level <= 3 ? 20 : 10)
      return { svg: tenFrame(n), text: 'How many counters?', say: 'How many counters? Each frame holds ten.', choices: numChoices(n, 20), answer: String(n), skill: 'prep.count' }
    }
    case 'after': {
      const n = rnd(1, level <= 1 ? 8 : 9)
      return { show: `${n}, ?`, text: `What number comes after ${n}?`, say: `What number comes after ${WORDS[n]}?`, choices: numChoices(n + 1, 10), answer: String(n + 1), skill: 'prep.order' }
    }
    case 'before': {
      const n = rnd(2, 10)
      return { show: `?, ${n}`, text: `What number comes before ${n}?`, say: `What number comes before ${WORDS[n]}?`, choices: numChoices(n - 1, 10), answer: String(n - 1), skill: 'prep.order' }
    }
    case 'between': {
      const n = rnd(2, 18)
      return { show: `${n - 1}, ?, ${n + 1}`, text: `What number goes in the middle?`, say: `${WORDS[n - 1]}, something, ${WORDS[n + 1]}. What number goes in the middle?`, choices: numChoices(n, 20), answer: String(n), skill: 'prep.order' }
    }
    case 'numeral': {
      const n = rnd(0, 10)
      return { text: `Tap the number ${WORDS[n]}.`, say: `Tap the number ${WORDS[n]}.`, choices: numChoices(n, 10), answer: String(n), skill: 'prep.count' }
    }
    case 'more': {
      const a = rnd(1, level <= 2 ? 8 : 12)
      let b = rnd(1, level <= 2 ? 8 : 12)
      if (b === a) b = a + rnd(1, 3)
      const fewer = Math.random() < 0.4
      const [e2, name2] = pick(THINGS.filter(([x]) => x !== e))
      const right = fewer ? (a < b ? e : e2) : a > b ? e : e2
      return {
        show: `${group(e, a)}\n\n${group(e2, b)}`,
        text: `Are there ${fewer ? 'fewer' : 'more'} ${name} or ${name2}?`,
        say: `Look at the ${name} and the ${name2}. Which are there ${fewer ? 'fewer' : 'more'} of?`,
        choices: [e, e2],
        answer: right,
        skill: 'prep.compare',
      }
    }
    case 'make': {
      const total = level <= 3 ? pick([5, 5, 10]) : 10
      const a = rnd(1, total - 1)
      return { show: `${group('🔴', a)}  +  ?`, text: `${a} and how many make ${total}?`, say: `${WORDS[a]} and how many more make ${WORDS[total]}?`, choices: numChoices(total - a, total), answer: String(total - a), skill: 'prep.partwhole' }
    }
    case 'make10': {
      const a = rnd(1, 9)
      return { svg: tenFrame(a), text: `How many more to make 10?`, say: `There are ${WORDS[a]}. How many more to make ten?`, choices: numChoices(10 - a, 10), answer: String(10 - a), skill: 'prep.partwhole' }
    }
    case 'add': {
      const top = level <= 4 ? 10 : 20
      const a = rnd(1, Math.min(9, top - 1))
      const b = rnd(1, Math.min(top - a, 6))
      return { show: `${group(e, a)}\n+\n${group(e, b)}`, text: `${a} ${name}, and ${b} more come. How many now?`, say: `There are ${WORDS[a]} ${name}. ${WORDS[b]} more come. How many ${name} now?`, choices: numChoices(a + b, top), answer: String(a + b), skill: 'prep.addsub' }
    }
    case 'take': {
      const top = level <= 4 ? 10 : 20
      const a = rnd(3, top)
      const b = rnd(1, Math.min(a - 1, 5))
      return { show: group(e, a), text: `${a} ${name}. ${b} go away. How many are left?`, say: `There are ${WORDS[a]} ${name}. ${WORDS[b]} go away. How many are left?`, choices: numChoices(a - b, top), answer: String(a - b), skill: 'prep.addsub' }
    }
    case 'double': {
      const a = rnd(1, 5)
      return { show: `${group(e, a)}\n+\n${group(e, a)}`, text: `Double ${a}. How many?`, say: `${WORDS[a]} and ${WORDS[a]} more. How many altogether?`, choices: numChoices(a * 2, 10), answer: String(a * 2), skill: 'prep.addsub' }
    }
    default: {
      // share
      const kids = pick([2, 2, 3])
      const each = rnd(1, level <= 4 ? 3 : 5)
      return { show: group(e, kids * each), text: `${kids * each} ${name} shared by ${kids} children. How many each?`, say: `Share ${WORDS[kids * each]} ${name} fairly between ${WORDS[kids]} children. How many does each child get?`, choices: numChoices(each, 10), answer: String(each), skill: 'prep.share' }
    }
  }
}

/** Everyone starts Prep Number Practice at level 1; it moves up by itself. */
export const prepStartLevel = (_child: Child) => 1

/** Up after 2 sessions in a row at 90%+, down after one under 60% (like Number Practice). */
export function prepNextLevel(level: number, right: number, total: number, upStreak: number) {
  const p = total ? right / total : 0
  if (p >= 0.9) return upStreak + 1 >= 2 ? { level: Math.min(PREP_MAX_LEVEL, level + 1), upStreak: 0 } : { level, upStreak: upStreak + 1 }
  if (p < 0.6) return { level: Math.max(1, level - 1), upStreak: 0 }
  return { level, upStreak: 0 }
}

// ─── Parent: what he knows ───

export type KnowStatus = 'not-yet' | 'learning' | 'knows'

/** Right first time, per skill, on how many different days (from lessons, reviews and taps). */
function rightDaysBySkill(attempts: Attempt[]) {
  const days = new Map<string, Set<string>>()
  const add = (skill: string, ok: boolean, t: number) => {
    if (!ok) return
    if (!days.has(skill)) days.set(skill, new Set())
    days.get(skill)!.add(dayKey(t))
  }
  for (const a of finished(attempts)) {
    const t = a.finishedAt ?? a.startedAt
    // Prep records keep every first try in `taps`; older test-style attempts only have answers.
    if (a.learning?.taps) for (const tap of a.learning.taps) add(tap.skill, tap.correct, t)
    else {
      const test = content.getTest(a.programId, a.testId)
      if (test?.kind === 'quiz') for (const q of test.questions) if (a.answers[q.id]) add(q.skill, a.answers[q.id].correct, t)
    }
  }
  return days
}

/** Each sound: not yet (no lesson), learning (lesson done), knows it (right first time on 3 different days). */
export function soundGrid(attempts: Attempt[]) {
  const days = rightDaysBySkill(attempts)
  return soundLessons().map((t) => {
    const learnt = !!mainAttempt(attempts, PREP_PROGRAM, t.id)
    const n = days.get(`sound.${t.sound}`)?.size ?? 0
    return { sound: t.sound ?? '', status: (!learnt ? 'not-yet' : n >= 3 ? 'knows' : 'learning') as KnowStatus }
  })
}

export function wordGrid(attempts: Attempt[]) {
  const days = rightDaysBySkill(attempts)
  const known = knownWords(attempts).length
  return MAGIC_WORDS.map((w, i) => {
    const n = days.get(`word.${w.word.toLowerCase()}`)?.size ?? 0
    return { word: w.word, status: (i >= known ? 'not-yet' : n >= 3 ? 'knows' : 'learning') as KnowStatus }
  })
}

/** The last 7 days: what he learnt and what to practise together. */
export function weeklySummary(attempts: Attempt[], now = Date.now()) {
  const from = addDays(dayKey(now), -6)
  const week = finished(attempts).filter((a) => dayKey(a.finishedAt!) >= from)
  const days = new Set(week.map((a) => dayKey(a.finishedAt!))).size
  const soundIds = new Set(soundLessons().map((t) => t.id))
  const storyIds = new Set(readerStories().map((t) => t.id))
  const newSounds = week.filter((a) => soundIds.has(a.testId)).map((a) => content.getTest(a.programId, a.testId)?.sound ?? '')
  const newWords = week.map((a) => (a.learning?.activity === 'words' ? a.learning.word : undefined)).filter((w): w is string => !!w)
  const stories = week.filter((a) => storyIds.has(a.testId))
  const missed = new Map<string, number>()
  const miss = (skill: string) => missed.set(skill, (missed.get(skill) ?? 0) + 1)
  for (const a of week) {
    if (a.learning?.taps) {
      for (const tap of a.learning.taps) if (!tap.correct) miss(tap.skill)
      continue
    }
    const test = content.getTest(a.programId, a.testId)
    if (test?.kind === 'quiz') for (const q of test.questions) if (a.answers[q.id] && !a.answers[q.id].correct) miss(q.skill)
  }
  const practise = [...missed.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([skill, n]) => ({ skill, n }))
  return { days, newSounds, newWords, stories: stories.length, storiesSelf: stories.filter((a) => a.learning?.readAlone === 'self').length, practise }
}

/** A readable name for a skill id used in taps ("sound.s" → "the s sound", "word.the" → "the word “the”"). */
export function skillName(skill: string) {
  if (skill.startsWith('sound.')) return `the “${skill.slice(6)}” sound`
  if (skill.startsWith('word.')) return `the word “${skill.slice(5)}”`
  return content.programById[PREP_PROGRAM]?.skills[skill] ?? skill
}

export const tapOf = (text: string, answer: string, given: string, correct: boolean, skill: string): TapItem => ({ text, answer, given, correct, skill })
