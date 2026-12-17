import type { Attempt, Child, Question, Test } from '../types'
import { content, dayLabel } from '../content'
import { correctAnswerText, givenAnswerText } from './grade'
import { dayKey, fmtDuration } from './util'
import { yearLevelOn, yearName } from './plan'
import { shownOrder } from './layout'

/**
 * Plain-text (Markdown) reports of a child's results, made to be sent to Claude for analysis:
 * every question with the child's answer, the right answer, the skill and the time taken.
 */

const plain = (s: string) => s.replace(/\*\*|__|\[\[|\]\]/g, '').replace(/\s+/g, ' ').trim()
const cell = (s: string) => plain(s).replace(/\|/g, '/').replace(/\n/g, ' / ')
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0)
const day = (t: number) => new Date(t).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

function questionText(q: Question, test: Test): string {
  let s = plain(q.prompt)
  if (test.kind === 'quiz' && q.passageId) s = `[passage: ${test.passages?.find((p) => p.id === q.passageId)?.title ?? q.passageId}] ${s}`
  if (q.image) s += ' [picture]'
  const pictureChoices = q.type === 'mc' && q.choices.every((c, i) => c.trim() === String.fromCharCode(65 + i))
  if ((q.type === 'mc' || q.type === 'multi') && !pictureChoices) s += ` (choices: ${q.choices.map((c, i) => `${String.fromCharCode(65 + i)}) ${plain(c)}`).join('; ')})`
  if (q.type === 'mc' && q.choiceImages) s += ' [picture choices]'
  if (q.type === 'tapword') s += ` (sentence: "${plain(q.sentence)}")`
  if (q.type === 'order') s += ` (items: ${q.items.map(plain).join(', ')})`
  if (q.type === 'spell') s += ` (dictated word: "${q.word}" in "${plain(q.sentence)}")`
  return s
}

/** One finished test, question by question. */
export function attemptSection(a: Attempt, skillNames: Record<string, string>): string {
  const test = content.getTest(a.programId, a.testId)
  const program = content.programById[a.programId]
  if (!test || !program) return ''
  const out: string[] = []
  out.push(`### ${program.shortTitle} · ${dayLabel(test)}: ${test.title}`)
  out.push('')
  if (test.kind === 'quiz') {
    const timeMs = Object.values(a.answers).reduce((s, r) => s + r.timeMs, 0)
    const skipped = test.questions.filter((q) => !a.answers[q.id] || a.answers[q.id].value === null || a.answers[q.id].value === '').length
    out.push(
      `- Finished: ${a.finishedAt ? day(a.finishedAt) : 'not finished'}${a.isRetake ? ' (retake)' : ''}`,
      `- Score: **${a.score ?? '?'}/${a.maxScore ?? test.questions.length}** (${pct(a.score ?? 0, a.maxScore ?? test.questions.length)}%), skipped ${skipped}`,
      `- Time: ${fmtDuration(timeMs)} (limit ${test.timeLimitMin} min), ${fmtDuration(timeMs / test.questions.length)} per question`,
      '',
      '| # | Skill | Question | Answer given | Right answer | ✓ | Time |',
      '|---|---|---|---|---|---|---|',
    )
    shownOrder(test).forEach((q, i) => {
      const r = a.answers[q.id]
      const quick = r && !r.correct && r.timeMs < 6000 ? ' (quick guess?)' : ''
      out.push(
        `| ${i + 1} | ${skillNames[q.skill] ?? q.skill} | ${cell(questionText(q, test))} | ${cell(givenAnswerText(q, r?.value ?? null))} | ${cell(correctAnswerText(q))} | ${r?.correct ? '✓' : '✗'} | ${r ? fmtDuration(r.timeMs) : '–'}${quick} |`,
      )
    })
  } else {
    const m = a.marking
    out.push(`- Task (${test.genre}): ${plain(test.prompt)}`, `- Handed in: ${a.finishedAt ? day(a.finishedAt) : 'not yet'}`)
    if (a.writingStartedAt && a.finishedAt) out.push(`- Writing time: ${fmtDuration(a.finishedAt - a.writingStartedAt)} (aim ${test.timeLimitMin} min)`)
    if (!m) out.push('- Not marked yet.')
    else {
      out.push(`- Marks: **${m.total}/${m.max}**`)
      for (const c of program.writingRubric ?? []) if (c.id in m.scores) out.push(`  - ${c.name}: ${m.scores[c.id]}/${c.max}`)
      if (m.strengths.length) out.push(`- Did well: ${m.strengths.join('; ')}`)
      if (m.nextSteps.length) out.push(`- Next time: ${m.nextSteps.join('; ')}`)
      if (m.parentNote) out.push(`- Parent's note: ${m.parentNote}`)
    }
  }
  return out.join('\n')
}

/** Skill accuracy across the given attempts, lowest first. */
function skillTable(attempts: Attempt[]) {
  const rows = new Map<string, { name: string; right: number; total: number; ms: number }>()
  for (const a of attempts) {
    const test = content.getTest(a.programId, a.testId)
    const program = content.programById[a.programId]
    if (test?.kind !== 'quiz' || !program) continue
    for (const q of test.questions) {
      const r = a.answers[q.id]
      const key = `${program.shortTitle} · ${program.skills[q.skill] ?? q.skill}`
      const row = rows.get(key) ?? { name: key, right: 0, total: 0, ms: 0 }
      row.total++
      if (r?.correct) row.right++
      row.ms += r?.timeMs ?? 0
      rows.set(key, row)
    }
  }
  return [...rows.values()].sort((x, y) => pct(x.right, x.total) - pct(y.right, y.total))
}

function header(child: Child, title: string) {
  const level = yearLevelOn(child)
  return [
    `# SmartTest ${title}: ${child.name}`,
    '',
    `- Exported: ${day(Date.now())}`,
    `- School year: ${child.dob ? yearName(level) : 'unknown (no date of birth)'}`,
    `- Programs on: ${child.activePrograms.map((p) => content.programById[p]?.title ?? p).join(', ') || 'none'}`,
    '',
    '_Made to be read by Claude: each question shows the answer given, the right answer, the skill and the time. Pictures are not included, only marked [picture]._',
    '',
  ]
}

/** Report for one test. */
export function attemptReport(child: Child, a: Attempt) {
  const test = content.getTest(a.programId, a.testId)
  const skillNames = content.programById[a.programId]?.skills ?? {}
  return [...header(child, `test report`), attemptSection(a, skillNames), ''].join('\n') + `\n<!-- ${test?.id} -->\n`
}

/** Report for all finished tests since `since` (ms), with a skills summary. */
export function resultsReport(child: Child, attempts: Attempt[], since = 0) {
  const done = attempts
    .filter((a) => a.status !== 'in-progress' && (a.finishedAt ?? 0) >= since)
    .sort((x, y) => (y.finishedAt ?? 0) - (x.finishedAt ?? 0))
  const learning = done.filter((a) => a.learning)
  done.splice(0, done.length, ...done.filter((a) => !a.learning))
  const out = header(child, 'results report')
  out.push(`Period: ${since ? `${day(since)} to ${day(Date.now())}` : 'all results'} · ${done.length} tests`, '')

  out.push('## Summary by program', '', '| Program | Tests | Average score | Writing marked |', '|---|---|---|---|')
  for (const pid of [...new Set(done.map((a) => a.programId))]) {
    const p = content.programById[pid]
    const quiz = done.filter((a) => a.programId === pid && a.maxScore)
    const writing = done.filter((a) => a.programId === pid && a.marking)
    const avg = quiz.length ? Math.round(quiz.reduce((s, a) => s + pct(a.score ?? 0, a.maxScore ?? 1), 0) / quiz.length) : undefined
    out.push(`| ${p?.title ?? pid} | ${done.filter((a) => a.programId === pid).length} | ${avg === undefined ? '–' : `${avg}%`} | ${writing.length ? writing.map((a) => `${a.marking!.total}/${a.marking!.max}`).join(', ') : '–'} |`)
  }

  out.push('', '## Skills (weakest first)', '', '| Skill | Right | % | Avg time |', '|---|---|---|---|')
  for (const r of skillTable(done)) out.push(`| ${r.name} | ${r.right}/${r.total} | ${pct(r.right, r.total)}% | ${fmtDuration(r.ms / (r.total || 1))} |`)

  const quick = done.reduce((n, a) => n + Object.values(a.answers).filter((r) => !r.correct && r.timeMs < 6000 && r.value !== null).length, 0)
  out.push('', `Wrong answers given in under 6 seconds ("quick guesses"): ${quick}`, '', '## Every test (newest first)', '')
  for (const a of done) out.push(attemptSection(a, content.programById[a.programId]?.skills ?? {}), '')
  if (learning.length) out.push(learningSection(learning))
  return out.join('\n')
}

/** Daily Learning, day by day, with every Number Practice mistake. */
function learningSection(recs: Attempt[]) {
  const out = ['## Daily Learning (newest first)', '']
  const days = [...new Set(recs.map((a) => dayKey(a.finishedAt!)))]
  for (const d of days) {
    out.push(`### ${d}`, '')
    for (const a of recs.filter((x) => dayKey(x.finishedAt!) === d)) {
      const r = a.learning!
      const PREP: Record<string, string> = { sound: 'Sound of the Day', reader: 'Little Reader', words: 'Magic Words', mathsfun: 'Maths Fun', letters: 'Letter Writing', numbers: 'Number Practice (Prep)' }
      if (r.taps || r.activity === 'letters') {
        const t = content.getTest(a.programId, a.testId)
        const right = r.taps?.filter((x) => x.correct).length ?? 0
        const bits = [
          t?.title ?? (r.review ? 'review day' : ''),
          r.word ? `new Magic Word "${r.word}"` : '',
          r.letter && r.activity === 'letters' ? `wrote "${r.letter}" on paper` : '',
          r.taps?.length ? `${right}/${r.taps.length} right first time` : '',
          r.activity === 'numbers' ? `level ${r.level}` : '',
          r.readAlone ? `story read: ${r.readAlone === 'self' ? 'alone' : r.readAlone === 'help' ? 'with help' : 'listened only'}` : '',
        ].filter(Boolean)
        out.push(`- ${PREP[r.activity] ?? r.activity}: ${bits.join('; ')}`)
        for (const x of r.taps?.filter((y) => !y.correct) ?? []) out.push(`  - ✗ ${x.text} → tapped "${x.given}", correct "${x.answer}" (${x.skill})`)
      } else if (r.activity === 'reading') out.push(`- Reading: "${r.book?.title}", ${r.minutes} min${r.book?.pages ? `, ${r.book.pages} pages` : ''}. Child wrote: "${r.book?.note ?? ''}"`)
      else if (r.activity === 'problem') {
        const t = content.getTest(a.programId, a.testId)
        out.push(`- Problem of the Day "${t?.title}": ${a.score}/${a.maxScore} right first time; hints used on ${r.hints?.length ?? 0}`)
        if (t?.kind === 'quiz') for (const q of t.questions) out.push(`  - ${a.answers[q.id]?.correct ? '✓' : '✗'} ${plain(q.prompt)} → answered ${givenAnswerText(q, a.answers[q.id]?.value ?? null) || '—'}, correct ${correctAnswerText(q)}${(r.tries?.[q.id] ?? 1) > 1 ? ` (${r.tries![q.id]} tries)` : ''}`)
      } else if (r.activity === 'spelling') {
        out.push(`- Spelling ${r.list} session ${(r.step ?? 0) + 1}/5: ${r.words?.filter((w) => w.correct).length}/${r.words?.length} right`)
        for (const w of r.words?.filter((x) => !x.correct) ?? []) out.push(`  - ✗ ${w.word} → typed "${w.given}"`)
      } else if (r.activity === 'quickwrite') out.push(`- Quick Write (on paper, ${r.minutes} min): "${r.prompt}"`)
      else if (r.activity === 'numbers') {
        const p = r.items?.filter((i) => i.phase === 'practice') ?? []
        const ops = Object.entries(r.byOp ?? {}).map(([op, s]) => `${op} ${s.right}/${s.total}`).join(', ')
        out.push(`- Number Practice (level ${r.level}): sprint ${r.sprint} right in 2 min; practice ${p.filter((i) => i.correct).length}/${p.length}; by operation: ${ops}`)
        for (const i of r.items?.filter((x) => !x.correct) ?? []) out.push(`  - ✗ ${i.text} → answered ${i.given}, correct ${i.answer} (${fmtDuration(i.ms)})`)
      }
    }
    out.push('')
  }
  return out.join('\n')
}

/** Saves a report as a .md file (on iPad: to the Files app). */
export function downloadReport(text: string, name: string) {
  const blob = new Blob([text], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `smarttest-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${dayKey(Date.now())}.md`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
