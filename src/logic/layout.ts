import type { QuizTest, Test } from '../types'
import { content } from '../content'

/**
 * How a quiz is presented. Normal tests: questions in file order, one part.
 * Real test mode (like online NAPLAN): 3 parts, each finished with a "check your answers" screen,
 * earlier parts locked once you move on. Spelling & Grammar runs spelling (dictation) →
 * proofreading (find/fix spelling mistakes) → grammar & punctuation, as in the real test.
 */
export interface Part {
  title: string
  /** Positions in `seq` (inclusive start, exclusive end). */
  start: number
  end: number
}
export interface Layout {
  real: boolean
  /** Display order: indexes into test.questions. */
  seq: number[]
  parts: Part[]
}

export const isRealMode = (test: Test) => test.kind === 'quiz' && !!(test.realMode || content.programById[test.programId]?.realMode)

function chunks(groups: number[][], n: number): number[][] {
  // Split ordered groups (kept whole) into n parts of about the same number of questions,
  // cutting at whichever group boundary is closest to each even share.
  const total = groups.reduce((s, g) => s + g.length, 0)
  const out: number[][] = []
  let cur: number[] = []
  let done = 0
  for (const g of groups) {
    const target = (total * (out.length + 1)) / n
    if (cur.length && out.length < n - 1 && done + g.length > target && done + g.length - target > target - done) {
      out.push(cur)
      cur = []
    }
    cur.push(...g)
    done += g.length
  }
  if (cur.length) out.push(cur)
  return out
}

export function layoutOf(test: QuizTest): Layout {
  const all = test.questions.map((_, i) => i)
  if (!isRealMode(test)) return { real: false, seq: all, parts: [{ title: '', start: 0, end: all.length }] }

  let groups: { title: string; items: number[] }[]
  if (test.section === 'conventions') {
    const spell = all.filter((i) => test.questions[i].type === 'spell')
    const proof = all.filter((i) => test.questions[i].type !== 'spell' && test.questions[i].skill === 'conv.spelling')
    const grammar = all.filter((i) => !spell.includes(i) && !proof.includes(i))
    groups = [
      { title: 'Spelling: listen and type', items: spell },
      { title: 'Find and fix spelling mistakes', items: proof },
      { title: 'Grammar and punctuation', items: grammar },
    ].filter((g) => g.items.length)
  } else {
    // Keep each reading passage's questions together.
    const byPassage: number[][] = []
    for (const i of all) {
      const pid = test.questions[i].passageId
      const prev = byPassage[byPassage.length - 1]
      if (pid && prev && test.questions[prev[0]].passageId === pid) prev.push(i)
      else byPassage.push([i])
    }
    groups = chunks(byPassage, 3).map((items) => ({ title: '', items }))
  }

  const seq = groups.flatMap((g) => g.items)
  let start = 0
  const parts = groups.map((g) => {
    const p = { title: g.title, start, end: start + g.items.length }
    start = p.end
    return p
  })
  return { real: true, seq, parts }
}

/** Questions in the order they were shown (for reviews and reports). */
export const shownOrder = (test: QuizTest) => layoutOf(test).seq.map((i) => test.questions[i])
