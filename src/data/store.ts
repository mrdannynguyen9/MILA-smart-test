import type { Attempt, Child, ChildPrefs, FamilyDoc } from '../types'

/**
 * Where profiles, settings and attempts are kept.
 * LocalStore (this computer / iPad only) is used until Firebase is set up;
 * FirebaseStore implements the same interface.
 */
export interface StoreData {
  children: Child[]
  family: (FamilyDoc & Partial<ChildPrefs>) | null
  attempts: Attempt[]
}

export interface Store {
  readonly kind: 'local' | 'firebase'
  /** Who is signed in (cloud only). */
  readonly account?: { email: string | null }
  signOut?(): Promise<void>
  /**
   * Asks for the family Google account's password again (used by "Forgot PIN?").
   * 'ok' = confirmed now; 'redirect' = the page will reload through Google, then `recentlyConfirmed()`.
   */
  reauthenticate?(): Promise<'ok' | 'redirect'>
  /** True for a few minutes after a password check that went through a redirect. */
  recentlyConfirmed?(): boolean
  /** `family` may still hold child prefs saved by older versions (used to migrate). */
  load(): Promise<StoreData>
  /** Live updates (cloud only): calls back now and whenever any device changes something. Returns unsubscribe. */
  subscribe?(onData: (d: StoreData) => void): () => void
  saveChild(child: Child): Promise<void>
  saveFamily(family: FamilyDoc): Promise<void>
  /** Writes everything from a backup (same ids are replaced, nothing is deleted). Waits until saved. */
  restore(data: StoreData, onProgress?: (done: number, total: number) => void): Promise<void>
  saveAttempt(attempt: Attempt): Promise<void>
  deleteAttempt(attempt: Attempt): Promise<void>
}

export const defaultPrefs = (): ChildPrefs => ({
  timerOn: true,
  showCountdown: false,
  paused: false,
  earlyUnlocks: [],
  retakesAllowed: [],
})

// ── Tiny IndexedDB key-value helper ──
const DB = 'smarttest'
const STORE = 'kv'
// One shared connection, so writes are applied in the order they were made.
let dbPromise: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  return (dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((resolve, reject) => {
    const r = fn(d.transaction(STORE, mode).objectStore(STORE))
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
const get = <T>(k: string) => tx<T | undefined>('readonly', (s) => s.get(k) as IDBRequest<T | undefined>)
const put = (k: string, v: unknown) => tx('readwrite', (s) => s.put(v, k))
const del = (k: string) => tx('readwrite', (s) => s.delete(k))
const keys = () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())

export class LocalStore implements Store {
  readonly kind = 'local' as const
  async load() {
    const all = (await keys()).map(String)
    const children: Child[] = []
    const attempts: Attempt[] = []
    for (const k of all) {
      if (k.startsWith('child/')) children.push((await get<Child>(k))!)
      if (k.startsWith('attempt/')) attempts.push((await get<Attempt>(k))!)
    }
    const family = (await get<FamilyDoc>('settings')) ?? null
    return { children, family, attempts }
  }
  saveChild = async (c: Child) => void (await put(`child/${c.id}`, c))
  saveFamily = async (f: FamilyDoc) => void (await put('settings', f))
  async restore(d: StoreData, onProgress?: (done: number, total: number) => void) {
    const total = d.children.length + d.attempts.length + 1
    let done = 0
    if (d.family) await put('settings', d.family)
    for (const c of d.children) {
      await put(`child/${c.id}`, c)
      onProgress?.(++done, total)
    }
    for (const a of d.attempts) {
      await put(`attempt/${a.id}`, a)
      if (++done % 50 === 0) onProgress?.(done, total)
    }
    onProgress?.(total, total)
  }
  saveAttempt = async (a: Attempt) => void (await put(`attempt/${a.id}`, a))
  deleteAttempt = async (a: Attempt) => void (await del(`attempt/${a.id}`))
}
