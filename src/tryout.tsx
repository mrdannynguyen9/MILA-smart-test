import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LearningToday } from './pages/learning/LearningToday'
import { LearningReview } from './pages/learning/LearningReview'
import { DoLearning } from './pages/learning/DoLearning'
import { AppDataContext, useAppData, type AppDataValue } from './data/AppData'
import { defaultPrefs } from './data/store'
import { content } from './content'
import type { Attempt, Child, Settings } from './types'
import { DoTest } from './pages/DoTest'
import { Review } from './pages/Review'
import { LessonView, PracticeTopic } from './pages/Practice'
import { PrepTry } from './pages/learning/Prep'
import { useParams } from 'react-router-dom'

/**
 * Parent tryout: runs the REAL test screens (same components, same content) with a pretend child,
 * keeping attempts in memory only, so a parent can see exactly what the children get without
 * touching their results. Any change to the test screens shows up here automatically.
 */

interface Tryout {
  /** Start a tryout at a path such as "/do/naplan-y3/day01" or "/learn/practice/money". "prep:" in front = as a Prep child. */
  start: (path: string) => void
}
const TryoutCtx = createContext<Tryout>({ start: () => {} })
export const useTryout = () => useContext(TryoutCtx)

export const TRYOUT_CHILD_ID = 'tryout'

export function TryoutHost({ children }: { children: ReactNode }) {
  const [path, setPath] = useState<string | null>(null)
  const value = useMemo<Tryout>(() => ({ start: setPath }), [])
  return (
    <TryoutCtx.Provider value={value}>
      {path ? <TryoutShell path={path} onExit={() => setPath(null)} /> : children}
    </TryoutCtx.Provider>
  )
}

function TryoutShell({ path: rawPath, onExit }: { path: string; onExit: () => void }) {
  const real = useAppData()
  const prep = rawPath.startsWith('prep:')
  const path = prep ? rawPath.slice(5) : rawPath
  const [attempts, setAttempts] = useState<Attempt[]>([])
  // Must stay the same function between renders, like the real app's (the test screen saves on unmount).
  const saveAttempt = useCallback(async (a: Attempt) => setAttempts((as) => [...as.filter((x) => x.id !== a.id), a]), [])
  const deleteAttempt = useCallback(async (a: Attempt) => setAttempts((as) => as.filter((x) => x.id !== a.id)), [])
  const noop = useCallback(async () => {}, [])
  const value = useMemo<AppDataValue>(() => {
    const child: Child = {
      id: TRYOUT_CHILD_ID,
      name: 'You',
      avatar: '🧪',
      activePrograms: content.programs.map((p) => p.id),
      prefs: defaultPrefs(),
      // A Prep tryout child is in Prep this year (born in January five years ago).
      dob: prep ? `${new Date().getFullYear() - 5}-01-15` : real.child?.dob,
    }
    // Every test is allowed (as if retakes were on), so any test can be tried in any order.
    const settings: Settings = {
      parentPin: real.family?.parentPin ?? '',
      ...defaultPrefs(),
      timerOn: real.settings?.timerOn ?? true,
      retakesAllowed: content.programs.flatMap((p) => content.testsByProgram[p.id].map((t) => `${p.id}/${t.id}`)),
    }
    return {
      ...real,
      children: [child],
      child,
      settings,
      attempts,
      allAttempts: attempts,
      deviceRole: 'child',
      setDeviceRole: () => {},
      selectChild: () => {},
      saveChild: noop,
      saveFamily: noop,
      saveSettings: noop,
      saveAttempt,
      deleteAttempt,
    }
  }, [real, attempts, saveAttempt, deleteAttempt, noop, prep])

  return (
    <AppDataContext.Provider value={value}>
      <div className="tryout-banner">
        <span>🧪 <strong>Parent tryout:</strong> this is exactly what the children see. Nothing is saved.</span>
        <button className="mini-btn" onClick={onExit}>✕ Exit</button>
      </div>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/do/:programId/:testId" element={<DoTest />} />
          <Route path="/review/:attemptId" element={<Review />} />
          <Route path="/learn/:programId/:topicId" element={<LessonView />} />
          <Route path="/prep/:id" element={<PrepTryRoute />} />
          <Route path="/practice/:programId/:topicId" element={<PracticeTopic />} />
          {/* The day list only when the whole day is being tried; from a single task, Stop / Done ends the tryout. */}
          <Route path="/daily-learning" element={path === '/daily-learning' ? <LearningToday /> : <ExitNow onExit={onExit} />} />
          <Route path="/dl/:activity" element={<DoLearning />} />
          <Route path="/dl-review/:id" element={<LearningReview />} />
          {/* Anywhere else (Today, All tests, Stop for now, Done) ends the tryout. */}
          <Route path="*" element={<ExitNow onExit={onExit} />} />
        </Routes>
      </MemoryRouter>
    </AppDataContext.Provider>
  )
}

function ExitNow({ onExit }: { onExit: () => void }) {
  useEffect(onExit, [onExit])
  return null
}

function PrepTryRoute() {
  const { id = '' } = useParams()
  return <PrepTry id={id} />
}
