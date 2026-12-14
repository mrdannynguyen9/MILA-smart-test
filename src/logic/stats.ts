import type { Attempt, Test } from '../types'
import { content } from '../content'
import { mainAttempt } from './schedule'
import { pct } from './util'

export interface SkillStat {
  skill: string
  label: string
  section: string
  right: number
  total: number
  pct: number
}

/** Per-skill results from each test's first finished attempt. */
export function skillStats(programId: string, attempts: Attempt[]): SkillStat[] {
  const program = content.programById[programId]
  const map = new Map<string, SkillStat>()
  for (const t of content.testsByProgram[programId] ?? []) {
    if (t.kind !== 'quiz') continue
    const a = mainAttempt(attempts, programId, t.id)
    if (!a) continue
    for (const q of t.questions) {
      const s = map.get(q.skill) ?? { skill: q.skill, label: program.skills[q.skill] ?? q.skill, section: t.section, right: 0, total: 0, pct: 0 }
      s.total++
      if (a.answers[q.id]?.correct) s.right++
      map.set(q.skill, s)
    }
  }
  return [...map.values()].map((s) => ({ ...s, pct: pct(s.right, s.total) }))
}

export interface TrendPoint {
  test: Test
  attempt: Attempt
  pct: number
}

/** Score % of each finished test in a section, in day order. Writing uses marks. */
export function sectionTrend(programId: string, section: string, attempts: Attempt[]): TrendPoint[] {
  const out: TrendPoint[] = []
  for (const t of content.testsByProgram[programId] ?? []) {
    if (t.section !== section || t.bonus) continue
    const a = mainAttempt(attempts, programId, t.id)
    if (!a) continue
    if (t.kind === 'quiz') out.push({ test: t, attempt: a, pct: pct(a.score ?? 0, a.maxScore ?? 1) })
    else if (a.marking) out.push({ test: t, attempt: a, pct: pct(a.marking.total, a.marking.max) })
  }
  return out
}
