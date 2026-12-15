import type { Program, Test } from '../types'

// Every program folder under ./programs is picked up automatically.
const programFiles = import.meta.glob<Program>('./programs/*/program.json', { eager: true, import: 'default' })
const testFiles = import.meta.glob<Test>('./programs/*/tests/*.json', { eager: true, import: 'default' })

export interface ContentIndex {
  programs: Program[]
  programById: Record<string, Program>
  /** All tests of a program, sorted by order (bonus tests included). */
  testsByProgram: Record<string, Test[]>
  getTest: (programId: string, testId: string) => Test | undefined
}

export function loadContent(): ContentIndex {
  const programs = Object.values(programFiles).sort((a, b) => a.id.localeCompare(b.id))
  const programById = Object.fromEntries(programs.map((p) => [p.id, p]))
  const testsByProgram: Record<string, Test[]> = Object.fromEntries(programs.map((p) => [p.id, []]))
  for (const t of Object.values(testFiles)) testsByProgram[t.programId]?.push(t)
  for (const list of Object.values(testsByProgram)) list.sort((a, b) => a.order - b.order)
  return {
    programs,
    programById,
    testsByProgram,
    getTest: (pid, tid) => testsByProgram[pid]?.find((t) => t.id === tid),
  }
}

export const content = loadContent()

export const sectionOf = (programId: string, sectionId: string) =>
  content.programById[programId]?.sections.find((s) => s.id === sectionId)

/** "Day 12", "Bonus" or "Checkpoint". */
export const dayLabel = (t: Test) =>
  t.bonus ? 'Bonus' : t.checkpoint ? '🏁 Checkpoint' : content.programById[t.programId]?.onDemand ? '🎯 Practice exam' : `Day ${t.order}`
