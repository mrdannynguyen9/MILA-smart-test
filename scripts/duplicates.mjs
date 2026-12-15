// Finds repeated content across every program, so new blocks never copy old tests.
//   exact copies (same wording, choices and pictures) → errors
//   near copies (mostly the same words)               → warnings
//   reused passages / spelling words / writing prompts → errors or warnings
import { createHash } from 'node:crypto'

const strip = (s = '') =>
  String(s)
    .replace(/\*\*|__|\[\[|\]\]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9$%.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
/** Keeps punctuation (it matters in grammar questions): only case, spacing and markup are ignored. */
const light = (s = '') => String(s).replace(/\*\*|__|\[\[|\]\]/g, '').toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()
const hash = (s) => createHash('sha1').update(s).digest('hex')

/** Everything that makes a question what it is, pictures included (choice order ignored). */
function exactKey(q, passage) {
  return hash(
    JSON.stringify([
      light(q.prompt),
      (q.choices ?? []).map(light).sort(),
      q.items ? [...q.items].map(light).sort() : undefined,
      light(q.sentence),
      light(q.word),
      q.image ?? '',
      q.choiceImages ?? [],
      passage ? strip(passage.body) : '',
    ]),
  )
}

/** Words that carry the question (text only; questions built around a picture are skipped). */
function nearText(q) {
  if (q.image || q.choiceImages || q.passageId) return ''
  return strip([q.prompt, ...(q.choices ?? []), ...(q.items ?? []), q.sentence ?? ''].join(' '))
}

const shingles = (text, n = 3) => {
  const w = text.split(' ')
  const out = new Set()
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' '))
  return out
}

/**
 * tests: [{ where: 'program/file.json', test }]. `focus` (optional): only report problems that
 * involve one of these `where`s (used when checking single files).
 */
export function findDuplicates(tests, focus) {
  const errors = []
  const warns = []
  const involves = (...ws) => !focus || ws.some((w) => focus.has(w))
  const report = (list, a, b, msg) => involves(a, b) && list.push(`${a} ↔ ${b}: ${msg}`)

  const exact = new Map()
  const near = [] // { where, id, set }
  const passages = new Map()
  const prompts = new Map()
  const spellings = new Map() // programId:word → where

  for (const { where, test } of tests) {
    if (test.kind === 'writing') {
      const k = strip(test.prompt)
      if (prompts.has(k)) report(errors, prompts.get(k), where, 'same writing prompt')
      else prompts.set(k, where)
      continue
    }
    const byId = new Map((test.passages ?? []).map((p) => [p.id, p]))
    for (const p of test.passages ?? []) {
      const k = strip(p.title)
      if (passages.has(k)) report(errors, passages.get(k), where, `passage "${p.title}" used twice`)
      else passages.set(k, where)
    }
    for (const q of test.questions ?? []) {
      const at = `${where} ${q.id}`
      const k = exactKey(q, byId.get(q.passageId))
      if (exact.has(k)) report(errors, exact.get(k), at, 'exact copy of a question')
      else exact.set(k, at)
      if (q.type === 'spell') {
        const sk = `${test.programId}:${strip(q.word)}`
        if (spellings.has(sk)) report(warns, spellings.get(sk), at, `spelling word "${q.word}" used again`)
        else spellings.set(sk, at)
      }
      const t = nearText(q)
      if (t.split(' ').length >= 6) near.push({ at, where, set: shingles(t) })
    }
  }

  // Near copies: compare only questions that share at least one 3-word phrase.
  const index = new Map()
  near.forEach((n, i) => n.set.forEach((s) => (index.get(s) ?? index.set(s, []).get(s)).push(i)))
  const seen = new Set()
  for (const [, ids] of index) {
    if (ids.length > 200) continue // very common phrase: ignore
    for (let x = 0; x < ids.length; x++)
      for (let y = x + 1; y < ids.length; y++) {
        const key = `${ids[x]}-${ids[y]}`
        if (seen.has(key)) continue
        seen.add(key)
        const a = near[ids[x]]
        const b = near[ids[y]]
        let common = 0
        a.set.forEach((s) => b.set.has(s) && common++)
        const sim = common / (a.set.size + b.set.size - common)
        if (sim >= 0.75) report(warns, a.at, b.at, `near copy (${Math.round(sim * 100)}% the same)`)
      }
  }
  return { errors, warns }
}
