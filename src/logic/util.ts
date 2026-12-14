export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

/** Local calendar day, e.g. "2026-12-14". */
export function dayKey(t: number | Date = Date.now()) {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

/** Deterministic shuffle so a resumed test shows items in the same order. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rand = () => {
    h ^= h << 13
    h ^= h >>> 17
    h ^= h << 5
    return ((h >>> 0) % 100000) / 100000
  }
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)

export function fmtDuration(ms: number) {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`
}

export function fmtDate(t: number) {
  return new Date(t).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })
}

export const testKey = (programId: string, testId: string) => `${programId}/${testId}`
