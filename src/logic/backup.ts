import type { Attempt, BackupFile, Child, FamilyDoc } from '../types'
import { dayKey } from './util'

export function makeBackup(family: FamilyDoc | null, children: Child[], attempts: Attempt[]): BackupFile {
  return { app: 'SmartTest', version: 1, exportedAt: Date.now(), family, children, attempts }
}

/** Saves the backup as a .json file (on iPad: to the Files app). */
export function downloadBackup(b: BackupFile) {
  const blob = new Blob([JSON.stringify(b)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `smarttest-backup-${dayKey(b.exportedAt)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/** Reads a backup file; throws a parent-friendly message if it isn't one. */
export function parseBackup(text: string): BackupFile {
  let d: Partial<BackupFile>
  try {
    d = JSON.parse(text)
  } catch {
    throw new Error("This file isn't a SmartTest backup.")
  }
  if (d.app !== 'SmartTest' || !Array.isArray(d.children) || !Array.isArray(d.attempts)) throw new Error("This file isn't a SmartTest backup.")
  if (d.version !== 1) throw new Error('This backup was made by a newer version of SmartTest. Update the app first.')
  if (d.children.some((c) => !c?.id || !c.name) || d.attempts.some((a) => !a?.id || !a.childId))
    throw new Error('This backup looks damaged, so it was not loaded.')
  return d as BackupFile
}
