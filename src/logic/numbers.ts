import type { Child, NumberItem } from '../types'
import { yearLevelOn } from './plan'

/**
 * Number Practice questions, generated (never run out, never repeat as a set).
 * Levels follow the Victorian Curriculum number strand roughly by school year:
 *  1  + − within 10                    (Prep)
 *  2  + − within 20                    (Year 1)
 *  3  + − 2-digit, no regrouping; × 2, 5, 10        (Year 2)
 *  4  + − 2-digit with regrouping; × ÷ 2, 5, 10     (end of Year 2)
 *  5  + − 3-digit with regrouping; × ÷ 2, 3, 4, 5, 10 (Year 3)
 *  6  + − 3-digit across zero; × ÷ all tables to 10 (Year 4)
 *  7  + − 4-digit; 2-digit × 1-digit; ÷ tables      (Year 5)
 *  8  3-digit × 1-digit; 3-digit ÷ 1-digit (exact)  (Year 6)
 */
export const MAX_LEVEL = 8

export const LEVEL_NAMES: Record<number, string> = {
  1: 'Adding and taking away to 10',
  2: 'Adding and taking away to 20',
  3: '2-digit sums; 2×, 5×, 10×',
  4: '2-digit sums with carrying and borrowing; 2×, 5×, 10×',
  5: '3-digit sums; 2×, 3×, 4×, 5×, 10× and dividing',
  6: '3-digit sums across zero; all tables to 10 × 10',
  7: '4-digit sums; 2-digit × 1-digit',
  8: 'Bigger multiplying and dividing',
}

export function startLevel(child: Child): number {
  const y = yearLevelOn(child)
  if (y === undefined) return 4
  return y <= 0 ? 1 : y === 1 ? 2 : y === 2 ? 4 : y === 3 ? 5 : y === 4 ? 6 : y === 5 ? 7 : 8
}

const rnd = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1))
const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]

function tables(level: number) {
  if (level <= 4) return [2, 5, 10]
  if (level === 5) return [2, 3, 4, 5, 10]
  return [2, 3, 4, 5, 6, 7, 8, 9, 10]
}

/** One add/subtract pair at a level. `quick` keeps it to mental-size numbers (sprint). */
function addSub(level: number, op: '+' | '-', quick: boolean): [number, number] {
  if (level === 1 || level === 2) {
    const max = level === 1 ? 10 : 20
    if (op === '+') {
      const x = rnd(1, max - 1)
      return [x, rnd(1, max - x)]
    }
    const x = rnd(2, max)
    return [x, rnd(1, x)]
  }
  if (quick && level <= 4) {
    // Mental facts within 20.
    if (op === '+') return [rnd(3, 12), rnd(2, 9)]
    const x = rnd(8, 20)
    return [x, rnd(2, Math.min(9, x))]
  }
  if (quick) {
    // Mental: 2-digit with a 1-digit or a multiple of 10.
    const a = rnd(20, 99)
    const b = Math.random() < 0.5 ? rnd(2, 9) : rnd(1, 5) * 10
    return op === '+' ? [a, b] : [Math.max(a, b), Math.min(a, b)]
  }
  if (level === 3) {
    // 2-digit, no regrouping: each column fits without carrying or borrowing.
    const a1 = rnd(2, 8), b1 = rnd(1, 9 - a1), a0 = rnd(0, 8), b0 = rnd(0, 9 - a0)
    if (op === '+') return [a1 * 10 + a0, b1 * 10 + b0]
    const t = a1 + b1 // tens of the bigger number (≤ 9)
    return [t * 10 + Math.max(a0, b0), b1 * 10 + Math.min(a0, b0)]
  }
  if (level === 4) {
    // 2-digit with regrouping.
    if (op === '+') {
      const a0 = rnd(3, 9), b0 = rnd(10 - a0, 9)
      return [rnd(1, 6) * 10 + a0, rnd(1, 3) * 10 + b0]
    }
    const a0 = rnd(0, 7), b0 = rnd(a0 + 1, 9)
    const a1 = rnd(3, 9), b1 = rnd(1, a1 - 1)
    return [a1 * 10 + a0, b1 * 10 + b0]
  }
  if (level === 5) {
    if (op === '+') return [rnd(105, 699), rnd(105, 299)]
    const a = rnd(300, 999)
    return [a, rnd(100, a - 50)]
  }
  if (level === 6) {
    if (op === '+') return [rnd(250, 899), rnd(150, 699)]
    const a = Math.random() < 0.5 ? rnd(2, 9) * 100 + rnd(0, 9) : rnd(300, 999) // often a zero in the tens
    return [a, rnd(100, a - 20)]
  }
  if (op === '+') return [rnd(1200, 6999), rnd(800, 2999)]
  const a = rnd(2000, 9999)
  return [a, rnd(500, a - 100)]
}

function mulDiv(level: number, op: '×' | '÷', quick: boolean): [number, number] {
  const t = pick(tables(level))
  if (level >= 7 && !quick) {
    if (op === '×') return level === 7 ? [rnd(12, 99), rnd(2, 9)] : [rnd(120, 999), rnd(2, 9)]
    const b = rnd(2, 9)
    return [b * (level === 7 ? rnd(11, 30) : rnd(20, 150)), b]
  }
  const n = rnd(1, 10)
  return op === '×' ? (Math.random() < 0.5 ? [n, t] : [t, n]) : [t * n, t]
}

/** Which operations a level practises. */
const opsFor = (level: number): NumberItem['op'][] => (level <= 2 ? ['+', '-'] : level === 3 ? ['+', '-', '×'] : ['+', '-', '×', '÷'])

export function makeItem(level: number, opts: { quick?: boolean; op?: NumberItem['op'] } = {}): NumberItem {
  const op = opts.op && opsFor(level).includes(opts.op) ? opts.op : pick(opsFor(level))
  const [a, b] = op === '+' || op === '-' ? addSub(level, op, !!opts.quick) : mulDiv(level, op, !!opts.quick)
  let form: NumberItem['form'] = 'fact'
  if (!opts.quick) {
    const big = Math.max(a, b) >= 100 || (level >= 4 && (op === '+' || op === '-'))
    form = pick(big ? ['column', 'column', 'missing', 'words'] : ['fact', 'fact', 'missing', 'words'])
  }
  return { op, a, b, form }
}

export const resultOf = (it: NumberItem) => (it.op === '+' ? it.a + it.b : it.op === '-' ? it.a - it.b : it.op === '×' ? it.a * it.b : it.a / it.b)

const NAMES = ['Mia', 'Leo', 'Ava', 'Noah', 'Zara', 'Sam', 'Ruby', 'Ollie', 'Isla', 'Max']
const THINGS = ['stickers', 'marbles', 'shells', 'cards', 'pencils', 'books', 'stamps', 'beads']

export interface NumberQuestion {
  item: NumberItem
  /** Text shown (fact, missing number or word problem). */
  text: string
  /** For column sums: the two numbers and the sign, shown set out in columns. */
  column?: { top: number; bottom: number; sign: string }
  answer: number
}

export function present(it: NumberItem): NumberQuestion {
  const r = resultOf(it)
  const sign = it.op === '-' ? '−' : it.op
  if (it.form === 'column') return { item: it, text: 'Work it out.', column: { top: it.a, bottom: it.b, sign }, answer: r }
  if (it.form === 'missing') {
    // Hide one of the numbers: ☐ ○ b = r  or  a ○ ☐ = r
    return Math.random() < 0.5
      ? { item: it, text: `☐ ${sign} ${it.b} = ${r}`, answer: it.a }
      : { item: it, text: `${it.a} ${sign} ☐ = ${r}`, answer: it.b }
  }
  if (it.form === 'words') {
    const n = pick(NAMES)
    const t = pick(THINGS)
    const text =
      it.op === '+'
        ? `${n} has ${it.a} ${t} and gets ${it.b} more. How many ${t} now?`
        : it.op === '-'
          ? `${n} has ${it.a} ${t} and gives away ${it.b}. How many are left?`
          : it.op === '×'
            ? `There are ${Math.min(it.a, it.b)} bags with ${Math.max(it.a, it.b)} ${t} in each bag. How many ${t} altogether?`
            : `${n} shares ${it.a} ${t} equally between ${it.b} friends. How many does each friend get?`
    return { item: it, text, answer: r }
  }
  return { item: it, text: `${it.a} ${sign} ${it.b} = ?`, answer: r }
}

/** Level after a session: up after 2 sessions in a row at 90%+, down after a session under 60%. */
export function nextLevel(level: number, upStreak: number, right: number, total: number): { level: number; upStreak: number } {
  if (total < 8) return { level, upStreak }
  const acc = right / total
  if (acc >= 0.9) return upStreak + 1 >= 2 ? { level: Math.min(MAX_LEVEL, level + 1), upStreak: 0 } : { level, upStreak: upStreak + 1 }
  if (acc < 0.6) return { level: Math.max(1, level - 1), upStreak: 0 }
  return { level, upStreak: 0 }
}
