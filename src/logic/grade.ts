import type { AnswerValue, Question } from '../types'

export function normalise(s: string) {
  return s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.$/, '')
    .trim()
}

/** For numbers: "1,000" = "1000", "$5" = "5" when the question already shows "$". */
const normNumber = (s: string) => normalise(s).replace(/[,\s]/g, '').replace(/^\$/, '')

/**
 * The number in an answer, or null: "$40.00" → 40, "8 children" → 8, "1,250 mL" → 1250.
 * Only a number optionally followed by unit words counts ("3:15" or "1/2" stay text).
 */
function numberValue(s: string): number | null {
  const m = normalise(s).replace(/^\$\s*/, '').match(/^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(\s*[a-z$¢]+(?:\s+[a-z]+)*)?$/)
  return m ? Number(m[1].replace(/,/g, '') + (m[2] ?? '')) : null
}

function sameNumber(a: string, v: string) {
  if (normNumber(a) === normNumber(v)) return true
  const x = numberValue(a)
  const y = numberValue(v)
  return x !== null && y !== null && x === y
}

const sameSet = (a: number[], b: number[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join()

export function isAnswered(v: AnswerValue): boolean {
  if (v === null || v === undefined) return false
  if (typeof v === 'string') return v.trim().length > 0
  if (Array.isArray(v)) return v.length > 0
  return true
}

export function isCorrect(q: Question, v: AnswerValue): boolean {
  if (!isAnswered(v)) return false
  switch (q.type) {
    case 'mc':
      return v === q.answer
    case 'multi':
    case 'tapword':
      return Array.isArray(v) && sameSet(v, q.answer)
    case 'order':
      return Array.isArray(v) && v.length === q.items.length && v.every((x, i) => x === i)
    case 'input':
      if (typeof v !== 'string') return false
      return q.inputMode === 'numeric'
        ? q.answer.some((a) => sameNumber(a, v))
        : q.answer.some((a) => normalise(a) === normalise(v))
    case 'spell':
      return typeof v === 'string' && q.answer.some((a) => normalise(a) === normalise(v))
  }
}

const letter = (i: number) => String.fromCharCode(65 + i)
/** "B. 342", or just "B" for a picture choice whose text is its letter. */
const choiceText = (choices: string[], i: number) => (choices[i]?.trim() === letter(i) ? letter(i) : `${letter(i)}. ${choices[i] ?? '?'}`)

/** How the correct answer is shown in the review. */
export function correctAnswerText(q: Question): string {
  switch (q.type) {
    case 'mc':
      return choiceText(q.choices, q.answer)
    case 'multi':
      return q.answer.map((i) => choiceText(q.choices, i)).join('\n')
    case 'tapword': {
      const words = q.sentence.split(' ')
      return q.answer.map((i) => words[i]).join(', ')
    }
    case 'order':
      return q.items.map((t, i) => `${i + 1}. ${t}`).join('\n')
    case 'input':
      return `${q.prefix ?? ''}${q.answer[0]}${q.suffix ? ' ' + q.suffix : ''}`
    case 'spell':
      return q.answer[0]
  }
}

/** How the child's answer is shown in the review. */
export function givenAnswerText(q: Question, v: AnswerValue): string {
  if (!isAnswered(v)) return '(no answer)'
  switch (q.type) {
    case 'mc':
      return choiceText(q.choices, v as number)
    case 'multi':
      return (v as number[]).map((i) => choiceText(q.choices, i)).join('\n')
    case 'tapword': {
      const words = q.sentence.split(' ')
      return (v as number[]).map((i) => words[i]).join(', ')
    }
    case 'order':
      return (v as number[]).map((i, n) => `${n + 1}. ${q.items[i]}`).join('\n')
    case 'input':
      // A child may type the "$" too: don't show it twice ("$$5").
      return `${q.prefix && !String(v).trim().startsWith(q.prefix) ? q.prefix : ''}${String(v).trim()}${q.suffix ? ' ' + q.suffix : ''}`
    case 'spell':
      return String(v)
  }
}
