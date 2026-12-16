import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import { GoogleAuthProvider, reauthenticateWithPopup, reauthenticateWithRedirect, signOut } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { Attempt, Child, ChildPrefs, FamilyDoc } from '../types'
import type { Store, StoreData } from '../data/store'

/**
 * Cloud store. Everything for one family lives under families/{uid}, where uid is the
 * parent's Google sign-in (see firestore.rules):
 *   families/{uid}                     { parentPin }
 *   families/{uid}/children/{childId}  Child
 *   families/{uid}/attempts/{id}       Attempt
 * Firestore keeps a copy on the device, so tests keep working with no internet and
 * sync when it comes back.
 */
// initializeFirestore may only run once per app.
let cachedDb: Firestore | null = null
const firestoreFor = (app: FirebaseApp) =>
  (cachedDb ??= initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  }))

export class FirebaseStore implements Store {
  readonly kind = 'firebase' as const
  readonly account: { email: string | null }
  private db: Firestore
  private base: string
  private auth: Auth

  constructor(app: FirebaseApp, auth: Auth) {
    this.auth = auth
    const user = auth.currentUser!
    this.account = { email: user.email }
    this.base = `families/${user.uid}`
    this.db = firestoreFor(app)
  }

  async load() {
    const [fam, kids, atts] = await Promise.all([
      getDoc(doc(this.db, this.base)),
      getDocs(collection(this.db, this.base, 'children')),
      getDocs(collection(this.db, this.base, 'attempts')),
    ])
    return {
      family: fam.exists() ? (fam.data() as FamilyDoc & Partial<ChildPrefs>) : null,
      children: kids.docs.map((d) => d.data() as Child),
      attempts: atts.docs.map((d) => d.data() as Attempt),
    }
  }

  /** Live sync: each child's iPad and the parent's phone see each other's changes within seconds. */
  subscribe(onData: (d: StoreData) => void) {
    let family: StoreData['family'] | undefined
    let children: Child[] | undefined
    let attempts: Attempt[] | undefined
    const emit = () => family !== undefined && children && attempts && onData({ family, children, attempts })
    const offs = [
      onSnapshot(doc(this.db, this.base), (d) => {
        family = d.exists() ? (d.data() as StoreData['family']) : null
        emit()
      }),
      onSnapshot(collection(this.db, this.base, 'children'), (q) => {
        children = q.docs.map((d) => d.data() as Child)
        emit()
      }),
      onSnapshot(collection(this.db, this.base, 'attempts'), (q) => {
        attempts = q.docs.map((d) => d.data() as Attempt)
        emit()
      }),
    ]
    return () => offs.forEach((off) => off())
  }

  // Writes are not awaited to the server: they land in the on-device cache at once and
  // upload in the background (awaiting would hang while offline).
  private write(p: Promise<void>) {
    p.catch((e) => console.error('Cloud save failed', e))
  }
  async saveChild(c: Child) {
    this.write(setDoc(doc(this.db, this.base, 'children', c.id), c))
  }
  async saveFamily(f: FamilyDoc) {
    this.write(setDoc(doc(this.db, this.base), f))
  }
  /** Restores a backup in batches (Firestore allows 500 writes per batch); needs internet. */
  async restore(d: StoreData, onProgress?: (done: number, total: number) => void) {
    const writes: [string[], object][] = []
    if (d.family) writes.push([[], d.family])
    for (const c of d.children) writes.push([['children', c.id], c])
    for (const a of d.attempts) writes.push([['attempts', a.id], a])
    for (let i = 0; i < writes.length; i += 400) {
      const batch = writeBatch(this.db)
      for (const [path, data] of writes.slice(i, i + 400)) batch.set(doc(this.db, this.base, ...path), data)
      await batch.commit()
      onProgress?.(Math.min(i + 400, writes.length), writes.length)
    }
  }
  async saveAttempt(a: Attempt) {
    this.write(setDoc(doc(this.db, this.base, 'attempts', a.id), a))
  }
  async deleteAttempt(a: Attempt) {
    this.write(deleteDoc(doc(this.db, this.base, 'attempts', a.id)))
  }
  /** "Forgot PIN?": Google asks for the account password again (prompt=login), so a child can't reset it. */
  async reauthenticate(): Promise<'ok' | 'redirect'> {
    const user = this.auth.currentUser!
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'login', ...(user.email ? { login_hint: user.email } : {}) })
    try {
      await reauthenticateWithPopup(user, provider)
      return 'ok'
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        sessionStorage.setItem('smarttest.pinReset', String(Date.now()))
        await reauthenticateWithRedirect(user, provider)
        return 'redirect'
      }
      throw e
    }
  }
  recentlyConfirmed() {
    // Set by CloudRoot when Google hands back a successful password check after the redirect.
    const ok = Number(sessionStorage.getItem('smarttest.pinResetOk') ?? 0)
    return !!ok && Date.now() - ok < 10 * 60000
  }

  async signOut() {
    await signOut(this.auth)
    location.reload()
  }
}
