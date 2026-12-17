// Checks every program and test under src/content/programs for mistakes.
// Usage: node scripts/check-content.mjs [path-to-one-test.json ...]
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findDuplicates } from './duplicates.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content', 'programs')
const errors = []
const warn = []
const err = (where, msg) => errors.push(`${where}: ${msg}`)

const QTYPES = ['mc', 'multi', 'input', 'tapword', 'order', 'spell']
const isStr = (v) => typeof v === 'string' && v.trim().length > 0

function checkSvg(where, svg) {
  if (!isStr(svg)) return err(where, 'image must be a non-empty string')
  if (!svg.trim().startsWith('<svg')) err(where, 'image must start with <svg')
  if (!svg.includes('viewBox')) err(where, 'image needs a viewBox')
  if (!svg.trim().endsWith('</svg>')) err(where, 'image must end with </svg>')
  if (/\s(width|height)=['"][^'"]*['"][^>]*>/.test(svg.slice(0, svg.indexOf('>') + 1)))
    err(where, 'root <svg> must not have width/height')
  if (/href=['"]http/.test(svg)) err(where, 'image must not link to external files')
}

function checkTest(file, program) {
  const where = `${program.id}/${basename(file)}`
  let t
  try {
    t = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    return err(where, `invalid JSON: ${e.message}`)
  }
  if (t.id !== basename(file, '.json')) err(where, `id "${t.id}" must match filename`)
  if (t.programId !== program.id) err(where, `programId must be "${program.id}"`)
  if (!Number.isInteger(t.order) || t.order < 1) err(where, 'order must be a positive integer')
  if (!program.sections.some((s) => s.id === t.section)) err(where, `unknown section "${t.section}"`)
  for (const k of ['title', 'blurb']) if (!isStr(t[k])) err(where, `missing ${k}`)
  if (t.hint !== undefined) err(where, 'hint goes on a question, not the test')
  if (!(t.timeLimitMin > 0)) err(where, 'timeLimitMin must be > 0')
  if (t.stage !== undefined && !(program.stages ?? []).some((s) => s.id === t.stage)) err(where, `unknown stage "${t.stage}"`)
  if (program.stages && !t.bonus && !t.stage) err(where, 'this program has stages: every test needs a "stage"')
  if (t.intro !== undefined && (!isStr(t.intro?.title) || !isStr(t.intro?.body))) err(where, 'intro needs a title and body')
  if (t.curriculum !== undefined && (!Array.isArray(t.curriculum) || !t.curriculum.every((c) => /^VC2[ME][0-9F]+[A-Z]+\d\d$/.test(c))))
    err(where, 'curriculum must be a list of Victorian Curriculum 2.0 codes like VC2M3N04 or VC2E3LY05')
  if (t.lesson !== undefined) checkSlides(where, t.lesson, program)
  // Daily Learning Skill of the Day: lesson + 24 questions, tagged with the curriculum.
  if (program.routine && t.section === 'skill') {
    if (!Array.isArray(t.lesson) || t.lesson.length < 1 || t.lesson.length > 3) err(where, 'Skill of the Day needs a lesson of 1–3 slides')
    if (!t.curriculum?.length) err(where, 'Skill of the Day needs curriculum codes')
    if (!Number.isInteger(t.yearLevel)) err(where, 'Skill of the Day needs yearLevel')
    if (t.questions?.length !== 24) err(where, `Skill of the Day needs 24 questions (has ${t.questions?.length})`)
  }
  if (program.routine && t.section === 'problem') {
    if (!t.curriculum?.length) err(where, 'Problem of the Day needs curriculum codes')
    if (!Number.isInteger(t.yearLevel)) err(where, 'Problem of the Day needs yearLevel')
    if (t.questions?.length !== 2) err(where, `Problem of the Day needs 2 problems (has ${t.questions?.length})`)
    for (const q of t.questions ?? []) if (!isStr(q.hint)) err(where, `${q.id}: Problem of the Day needs a hint`)
    for (const q of t.questions ?? []) if (!['mc', 'input'].includes(q.type)) err(where, `${q.id}: Problem of the Day uses mc or input questions`)
  }
  if (program.routine && t.section === 'reading') {
    if (!t.curriculum?.length) err(where, 'Reading needs curriculum codes')
    if (!Number.isInteger(t.yearLevel)) err(where, 'Reading needs yearLevel')
    if (t.passages?.length !== 1) err(where, 'Reading needs exactly 1 passage')
    // Year 3 Term 4: every fifth text (rd125, rd130, …) has a 9th question linking ideas across paragraphs.
    const nRead = t.order >= 1121 && (t.order - 1000) % 5 === 0 ? 9 : 8
    if (t.questions?.length !== nRead) err(where, `Reading needs ${nRead} questions (has ${t.questions?.length})`)
    for (const q of t.questions ?? []) if (q.passageId !== t.passages?.[0]?.id) err(where, `${q.id}: needs passageId of the passage`)
    const words = (t.passages?.[0]?.body ?? '').split(/\s+/).filter(Boolean).length
    if (words < 220 || words > 450) warn.push(`${where}: passage has ${words} words (aim for 250–400)`)
  }
  // Prep (docs/PREP-LEARNING-PLAN.md): read aloud, tap answers only, every question spoken (`say`).
  if (program.routine && ['sound', 'reader', 'mathsfun'].includes(t.section)) checkPrep(where, t, program)
  if (program.routine && t.section === 'spelling') {
    if (!t.curriculum?.length) err(where, 'Spelling list needs curriculum codes')
    if (!Number.isInteger(t.yearLevel)) err(where, 'Spelling list needs yearLevel')
    if (!Array.isArray(t.lesson) || !t.lesson.length) err(where, 'Spelling list needs a lesson about its pattern')
    if (t.questions?.length !== 10 || !t.questions.every((q) => q.type === 'spell')) err(where, 'Spelling list needs exactly 10 spell questions')
  }

  if (t.kind === 'writing') {
    if (!['narrative', 'persuasive'].includes(t.genre)) err(where, 'genre must be narrative or persuasive')
    if (!isStr(t.prompt)) err(where, 'missing prompt')
    if (!Array.isArray(t.ideas) || !t.ideas.length) err(where, 'ideas must be a non-empty array')
    if (!Array.isArray(t.tips) || !t.tips.length) err(where, 'tips must be a non-empty array')
    if (t.image) checkSvg(where, t.image)
    return t
  }
  if (t.kind !== 'quiz') return err(where, 'kind must be quiz or writing')

  const passageIds = new Set()
  for (const p of t.passages ?? []) {
    if (!isStr(p.id) || !isStr(p.title) || !isStr(p.body)) err(where, `passage ${p.id}: needs id, title, body`)
    if (passageIds.has(p.id)) err(where, `duplicate passage id ${p.id}`)
    passageIds.add(p.id)
    if (p.image) checkSvg(`${where} passage ${p.id}`, p.image)
  }
  if (!Array.isArray(t.questions) || !t.questions.length) return err(where, 'questions must be non-empty')
  const ids = new Set()
  const usedPassages = new Set()
  t.questions.forEach((q, i) => {
    const w = `${where} ${q.id ?? `#${i + 1}`}`
    if (!isStr(q.id)) err(w, 'missing id')
    if (ids.has(q.id)) err(w, 'duplicate question id')
    ids.add(q.id)
    if (!QTYPES.includes(q.type)) return err(w, `unknown type "${q.type}"`)
    if (!(q.skill in program.skills)) err(w, `unknown skill "${q.skill}"`)
    if (!isStr(q.prompt)) err(w, 'missing prompt')
    if (!isStr(q.explanation)) err(w, 'missing explanation')
    if (q.image) checkSvg(w, q.image)
    if (q.passageId) {
      if (!passageIds.has(q.passageId)) err(w, `unknown passageId "${q.passageId}"`)
      usedPassages.add(q.passageId)
    }
    switch (q.type) {
      case 'mc':
        if (!Array.isArray(q.choices) || q.choices.length < 2) err(w, 'needs 2+ choices')
        else {
          if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) err(w, 'answer index out of range')
          if (new Set(q.choices).size !== q.choices.length) err(w, 'duplicate choices')
          if (q.choiceImages) {
            if (q.choiceImages.length !== q.choices.length) err(w, 'choiceImages length must match choices')
            q.choiceImages.forEach((s, j) => checkSvg(`${w} choice ${j}`, s))
          }
        }
        break
      case 'multi':
        if (!Array.isArray(q.choices) || q.choices.length < 3) err(w, 'needs 3+ choices')
        else if (!Array.isArray(q.answer) || !q.answer.length || q.answer.some((a) => !Number.isInteger(a) || a < 0 || a >= q.choices.length))
          err(w, 'answer must be an array of valid indexes')
        else if (!/(two|three|four|all|2|3|4)/i.test(q.prompt)) warn.push(`${w}: multi prompt should say how many to pick`)
        break
      case 'input':
        if (!['numeric', 'text'].includes(q.inputMode)) err(w, 'inputMode must be numeric or text')
        if (!Array.isArray(q.answer) || !q.answer.length || !q.answer.every(isStr)) err(w, 'answer must be non-empty array of strings')
        break
      case 'tapword': {
        if (!isStr(q.sentence)) { err(w, 'missing sentence'); break }
        if (/\s{2,}/.test(q.sentence)) err(w, 'sentence has double spaces')
        const n = q.sentence.split(' ').length
        if (!Array.isArray(q.answer) || !q.answer.length || q.answer.some((a) => !Number.isInteger(a) || a < 0 || a >= n))
          err(w, `answer must be token indexes 0..${n - 1}`)
        break
      }
      case 'order':
        if (!Array.isArray(q.items) || q.items.length < 3) err(w, 'needs 3+ items')
        else if (new Set(q.items).size !== q.items.length) err(w, 'duplicate items')
        break
      case 'spell':
        if (!isStr(q.word) || !isStr(q.sentence)) err(w, 'needs word and sentence')
        if (!Array.isArray(q.answer) || !q.answer.includes(q.word)) err(w, 'answer must include word')
        if (isStr(q.word) && q.prompt.toLowerCase().includes(q.word.toLowerCase())) err(w, 'prompt gives away the word')
        break
    }
  })
  for (const p of passageIds) if (!usedPassages.has(p)) warn.push(`${where}: passage ${p} has no questions`)
  // The app shows choices in the order written: the right answer must not keep landing in the same place.
  const mcs = t.questions.filter((q) => q.type === 'mc' && Number.isInteger(q.answer))
  if (mcs.length >= 6) {
    const counts = {}
    for (const q of mcs) counts[q.answer] = (counts[q.answer] ?? 0) + 1
    const [pos, n] = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]
    if (n / mcs.length > 0.5)
      warn.push(`${where}: ${n} of ${mcs.length} multiple-choice answers are choice ${String.fromCharCode(65 + Number(pos))}: spread them out`)
  }
  return t
}

function checkLesson(file, program) {
  const where = `${program.id}/lessons/${basename(file)}`
  let l
  try {
    l = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    return err(where, `invalid JSON: ${e.message}`)
  }
  if (l.id !== basename(file, '.json')) err(where, 'id must match filename')
  if (l.programId !== program.id) err(where, `programId must be "${program.id}"`)
  if (!program.sections.some((s) => s.id === l.id)) err(where, `no topic (section) "${l.id}" in program`)
  if (!isStr(l.title)) err(where, 'missing title')
  if (!Array.isArray(l.slides) || !l.slides.length) return err(where, 'slides must be non-empty')
  checkSlides(where, l.slides, program)
}

// Prep: the sounds a word can be built from (longest first), and the Magic Words list.
const PREP_TAP_TYPES = ['mc', 'multi', 'order', 'tapword']
let magicWords
function loadMagic(program) {
  if (magicWords) return magicWords
  try {
    magicWords = JSON.parse(readFileSync(join(root, program.id, 'magicwords.json'), 'utf8')).words.map((w) => w.word.toLowerCase())
  } catch {
    magicWords = []
  }
  return magicWords
}
/** Can this word be built only from these sounds (e.g. "duck" from d, u, ck)? */
function decodable(word, sounds) {
  const w = word.toLowerCase()
  const ok = (i) => i === w.length || sounds.some((s) => w.startsWith(s, i) && ok(i + s.length))
  return ok(0)
}
function checkPrep(where, t, program) {
  const name = { sound: 'Sound of the Day', reader: 'Little Reader', mathsfun: 'Maths Fun' }[t.section]
  if (t.yearLevel !== 0) err(where, `${name} needs yearLevel 0 (Prep)`)
  if (!t.curriculum?.length) err(where, `${name} needs curriculum codes`)
  for (const q of t.questions ?? []) {
    if (!PREP_TAP_TYPES.includes(q.type)) err(where, `${q.id}: Prep questions are tap only (mc, multi, order, tapword), not ${q.type}`)
    if (!isStr(q.say)) err(where, `${q.id}: Prep questions need "say" (what the iPad voice reads)`)
  }
  for (const [i, sl] of (t.lesson ?? []).entries()) if (!isStr(sl.say)) err(`${where} slide ${i + 1}`, 'Prep slides need "say"')
  if (t.section === 'sound') {
    if (!isStr(t.sound)) err(where, 'Sound of the Day needs "sound" (e.g. "s", "ck")')
    if (!(`sound.${t.sound}` in program.skills)) err(where, `skill "sound.${t.sound}" is missing from program.json`)
    if (!Array.isArray(t.lesson) || t.lesson.length < 1 || t.lesson.length > 3) err(where, 'Sound of the Day needs a lesson of 1–3 slides')
    const n = t.questions?.length ?? 0
    if (n < 5 || n > 7) err(where, `Sound of the Day needs 5–7 questions (has ${n})`)
    if (!(t.questions ?? []).some((q) => q.skill === `sound.${t.sound}`)) err(where, `at least one question needs skill "sound.${t.sound}"`)
  }
  if (t.section === 'reader') {
    if (t.passages?.length !== 1) return err(where, 'Little Reader needs exactly 1 passage (the story)')
    const n = t.questions?.length ?? 0
    if (n < 2 || n > 3) err(where, `Little Reader needs 2–3 questions (has ${n})`)
    for (const q of t.questions ?? []) if (q.passageId !== t.passages[0].id) err(where, `${q.id}: needs passageId of the story`)
    const sounds = t.needsSounds
    const words = (t.needsWords ?? []).map((w) => w.toLowerCase())
    if (!Array.isArray(sounds) || !sounds.length) return err(where, 'Little Reader needs "needsSounds"')
    const known = new Set((allTests.get(program.id) ?? []).filter((x) => x.section === 'sound').map((x) => x.sound))
    for (const s of sounds) if (!known.has(s)) err(where, `needsSounds: no Sound of the Day lesson teaches "${s}"`)
    const magic = loadMagic(program)
    for (const w of words) if (!magic.includes(w)) err(where, `needsWords: "${w}" is not in magicwords.json`)
    // Every word of the story must be decodable from its sounds, or one of its Magic Words.
    const storyWords = (t.passages[0].title + ' ' + t.passages[0].body).replace(/\*\*|__/g, '').match(/[A-Za-z']+/g) ?? []
    for (const w of new Set(storyWords)) {
      const lw = w.toLowerCase()
      if (words.includes(lw)) continue
      // Sound pairs must be taught as pairs: "ship" needs sh, not s + h.
      const pair = ['tch', 'igh', 'sh', 'ch', 'th', 'ng', 'nk', 'qu', 'ck', 'wh', 'ph'].find((d) => lw.includes(d) && !sounds.includes(d))
      // Taught vowel sounds written with 2–3 letters (ai, ee, igh, ar, er, ear …) are fine: blank them out before the
      // "untaught sound" tests below. qu counts as one sound.
      const rest = [...sounds].filter((g) => g.length > 1 && /[aeiou]/.test(g) && g !== 'qu').sort((x, y) => y.length - x.length)
        .reduce((x, g) => x.split(g).join('#'), lw.replace(/qu/g, 'q'))
      if (pair) err(where, `"${w}" needs the sound "${pair}" (add it to needsSounds once it is taught)`)
      else if (!decodable(lw.replace(/'s$/, 's'), sounds)) err(where, `"${w}" can't be read with sounds [${sounds.join(' ')}] and isn't one of its Magic Words`)
      // Letters that look decodable but make sounds not taught in Prep: long vowels at the end (go, me, my),
      // vowel pairs (see, rain, out), vowel + w/y (saw, day), vowel + r (car, her, for) and a final y (funny).
      // (The u in qu is part of the qu sound, not a vowel.)
      else if (/^[^aeiou#]+[aeiouy]$/.test(rest) || /[aeiou][aeiou]|[aeiou][wy]|[aeiou]r(?![aeiou])|.y$/.test(rest))
        err(where, `"${w}" uses a sound not taught in Prep (long vowel, vowel pair, ar/er/or or y): use it only as a Magic Word (needsWords)`)
    }
    const count = (t.passages[0].body.match(/[A-Za-z']+/g) ?? []).length
    if (count < 8 || count > 80) warn.push(`${where}: story has ${count} words (aim for 15–80)`)
  }
  if (t.section === 'mathsfun') {
    const n = t.questions?.length ?? 0
    if (n < 4 || n > 6) err(where, `Maths Fun needs 4–6 questions (has ${n})`)
  }
}

function checkSlides(where, slides, program) {
  if (!Array.isArray(slides) || !slides.length) return err(where, 'lesson slides must be a non-empty list')
  slides.forEach((sl, i) => {
    const w = `${where} slide ${i + 1}`
    if (!isStr(sl.title) || !isStr(sl.body)) err(w, 'needs title and body')
    if (sl.image) checkSvg(w, sl.image)
    const q = sl.check
    if (!q) return
    if (!QTYPES.includes(q.type)) return err(w, `check: unknown type "${q.type}"`)
    if (!(q.skill in program.skills)) err(w, `check: unknown skill "${q.skill}"`)
    if (!isStr(q.prompt) || !isStr(q.explanation)) err(w, 'check: needs prompt and explanation')
    if (q.image) checkSvg(w, q.image)
    if (q.type === 'mc' && (!Array.isArray(q.choices) || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length)) err(w, 'check: bad mc answer')
    if (q.type === 'input' && (!Array.isArray(q.answer) || !q.answer.every(isStr))) err(w, 'check: input answer must be strings')
    if (q.type === 'order' && (!Array.isArray(q.items) || q.items.length < 3)) err(w, 'check: order needs 3+ items')
  })
}

// Every program's tests, read once up front (Prep stories check the sounds taught by the lessons).
const allTests = new Map()
for (const pid of readdirSync(root)) {
  const tdir = join(root, pid, 'tests')
  if (!existsSync(tdir)) continue
  const list = []
  for (const f of readdirSync(tdir).filter((f) => f.endsWith('.json')))
    try {
      list.push(JSON.parse(readFileSync(join(tdir, f), 'utf8')))
    } catch {
      /* reported by checkTest */
    }
  allTests.set(pid, list)
}

const only = process.argv.slice(2)
let count = 0
const all = [] // every test in every program, for the duplicate check
const focus = new Set()
for (const pid of readdirSync(root)) {
  const pfile = join(root, pid, 'program.json')
  if (!existsSync(pfile)) continue
  const program = JSON.parse(readFileSync(pfile, 'utf8'))
  if (program.id !== pid) err(pid, 'program.id must match folder name')
  const ldir = join(root, pid, 'lessons')
  if (existsSync(ldir)) for (const f of readdirSync(ldir).filter((f) => f.endsWith('.json'))) checkLesson(join(ldir, f), program)
  const tdir = join(root, pid, 'tests')
  if (!existsSync(tdir)) continue
  const orders = new Map()
  for (const f of readdirSync(tdir).filter((f) => f.endsWith('.json'))) {
    const full = join(tdir, f)
    try {
      all.push({ where: `${pid}/${f}`, test: JSON.parse(readFileSync(full, 'utf8')) })
    } catch {
      /* reported by checkTest */
    }
    if (only.length && !only.some((o) => full.endsWith(o.replace(/\//g, '\\')) || full.endsWith(o))) continue
    const t = checkTest(full, program)
    focus.add(`${pid}/${f}`)
    count++
    if (t && !t.bonus) {
      if (orders.has(t.order)) err(pid, `order ${t.order} used by ${orders.get(t.order)} and ${t.id}`)
      orders.set(t.order, t.id)
    }
  }
}
// Never repeat old content: compare against everything ever written, in every program.
const dup = findDuplicates(all, only.length ? focus : undefined)
for (const e of dup.errors) errors.push(`duplicate: ${e}`)
for (const w of dup.warns) warn.push(`possible duplicate: ${w}`)

for (const w of warn) console.log('warning:', w)
if (errors.length) {
  for (const e of errors) console.log('ERROR:', e)
  console.log(`\n${errors.length} error(s) in ${count} test(s)`)
  process.exit(1)
}
console.log(`OK — ${count} test(s) checked, no errors`)
