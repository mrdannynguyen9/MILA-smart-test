import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Attempt, Child, ChildPrefs, FamilyDoc, Settings } from '../types'
import { defaultPrefs, LocalStore, type Store, type StoreData } from './store'

/** child: one child's own iPad. shared: an iPad the children take turns on. parent: a parent's phone/computer. */
export type DeviceRole = 'child' | 'shared' | 'parent'

/** On a shared iPad: set (in sessionStorage) once a child has said who they are. */
export const WHO_KEY = 'smarttest.whoPicked'

export interface AppDataValue {
  ready: boolean
  store: Store
  children: Child[]
  child: Child | null
  family: FamilyDoc | null
  /** Family settings plus the current child's prefs. */
  settings: Settings | null
  attempts: Attempt[] // attempts of the current child
  /** Every child's attempts (parent-wide views such as reminders). */
  allAttempts: Attempt[]
  deviceRole: DeviceRole
  setDeviceRole: (r: DeviceRole) => void
  selectChild: (id: string) => void
  saveChild: (c: Child) => Promise<void>
  saveFamily: (f: FamilyDoc) => Promise<void>
  /** Saves the PIN to the family and everything else to the current child. */
  saveSettings: (s: Settings) => Promise<void>
  saveAttempt: (a: Attempt) => Promise<void>
  deleteAttempt: (a: Attempt) => Promise<void>
}

const Ctx = createContext<AppDataValue | null>(null)
/** For the parent tryout sandbox, which provides its own value with the same shape. */
export const AppDataContext = Ctx

const ROLE_KEY = 'smarttest.deviceRole'
const CHILD_KEY = 'smarttest.childId'

type Legacy = Partial<ChildPrefs> | null

export function AppDataProvider({ store: given, children: ui }: { store?: Store; children: ReactNode }) {
  const [store] = useState<Store>(() => given ?? new LocalStore())
  const [ready, setReady] = useState(false)
  const [kids, setKids] = useState<Child[]>([])
  const [family, setFamily] = useState<FamilyDoc | null>(null)
  const [legacy, setLegacy] = useState<Legacy>(null)
  const [allAttempts, setAllAttempts] = useState<Attempt[]>([])
  const [childId, setChildId] = useState<string | null>(() => localStorage.getItem(CHILD_KEY))
  const [deviceRole, setRole] = useState<DeviceRole>(() => (localStorage.getItem(ROLE_KEY) as DeviceRole) || 'child')

  useEffect(() => {
    const apply = (d: StoreData) => {
      setKids([...d.children].sort((a, b) => a.name.localeCompare(b.name)))
      setFamily(d.family ? { parentPin: d.family.parentPin, ...(d.family.lastBackupAt ? { lastBackupAt: d.family.lastBackupAt } : {}) } : null)
      setLegacy(d.family)
      setAllAttempts(d.attempts)
      setReady(true)
    }
    // Cloud: live updates from every device. Local: load once.
    if (store.subscribe) return store.subscribe(apply)
    store.load().then(apply)
  }, [store])

  const child = kids.find((k) => k.id === childId) ?? kids[0] ?? null

  const saveChild = useCallback(
    async (c: Child) => {
      setKids((ks) => [...ks.filter((k) => k.id !== c.id), c].sort((a, b) => a.name.localeCompare(b.name)))
      await store.saveChild(c)
    },
    [store],
  )
  const saveFamily = useCallback(
    async (f: FamilyDoc) => {
      setFamily(f)
      await store.saveFamily(f)
    },
    [store],
  )
  const saveSettings = useCallback(
    async ({ parentPin, ...prefs }: Settings) => {
      if (!child) return
      if (family?.parentPin !== parentPin) await saveFamily({ ...family, parentPin })
      await saveChild({ ...child, prefs })
    },
    [child, family, saveChild, saveFamily],
  )
  const saveAttempt = useCallback(
    async (a: Attempt) => {
      setAllAttempts((as) => [...as.filter((x) => x.id !== a.id), a])
      await store.saveAttempt(a)
    },
    [store],
  )
  const deleteAttempt = useCallback(
    async (a: Attempt) => {
      setAllAttempts((as) => as.filter((x) => x.id !== a.id))
      await store.deleteAttempt(a)
    },
    [store],
  )

  const settings = useMemo<Settings | null>(() => {
    if (!child || !family) return null
    const prefs: ChildPrefs = child.prefs ?? {
      ...defaultPrefs(),
      ...Object.fromEntries(Object.entries(legacy ?? {}).filter(([k]) => k in defaultPrefs())),
    }
    return { parentPin: family.parentPin, ...prefs }
  }, [child, family, legacy])

  const value = useMemo<AppDataValue>(
    () => ({
      ready,
      store,
      children: kids,
      child,
      family,
      settings,
      attempts: child ? allAttempts.filter((a) => a.childId === child.id) : [],
      allAttempts,
      deviceRole,
      setDeviceRole: (r) => {
        localStorage.setItem(ROLE_KEY, r)
        setRole(r)
      },
      selectChild: (id) => {
        localStorage.setItem(CHILD_KEY, id)
        setChildId(id)
      },
      saveChild,
      saveFamily,
      saveSettings,
      saveAttempt,
      deleteAttempt,
    }),
    [ready, store, kids, child, family, settings, allAttempts, deviceRole, saveChild, saveFamily, saveSettings, saveAttempt, deleteAttempt],
  )
  return <Ctx.Provider value={value}>{ui}</Ctx.Provider>
}

export function useAppData() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAppData outside provider')
  return v
}

/** Same as useAppData but asserts setup is complete. */
export function useReadyData() {
  const v = useAppData()
  if (!v.child || !v.settings) throw new Error('not set up')
  return { ...v, child: v.child, settings: v.settings }
}
