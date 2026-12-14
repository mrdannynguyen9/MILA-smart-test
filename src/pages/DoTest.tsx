import { useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content } from '../content'
import { canStart, inProgressAttempt, mainAttempt } from '../logic/schedule'
import { testKey, uid } from '../logic/util'
import type { Attempt } from '../types'
import { QuizPlayer } from './QuizPlayer'
import { WritingPlayer } from './WritingPlayer'

/** Opens a test: resumes the in-progress attempt or starts a new one. */
export function DoTest() {
  const { programId = '', testId = '' } = useParams()
  const { child, attempts, settings, saveAttempt, saveSettings } = useReadyData()
  const test = content.getTest(programId, testId)
  const [attempt, setAttempt] = useState<Attempt | null>(() => inProgressAttempt(attempts, programId, testId) ?? null)
  const allowed = canStart(programId, testId, attempts, settings, child)
  const started = useRef(false)

  useEffect(() => {
    if (attempt || !test || !allowed || started.current) return
    started.current = true
    const isRetake = !!mainAttempt(attempts, programId, testId)
    const a: Attempt = {
      id: uid(),
      childId: child.id,
      programId,
      testId,
      status: 'in-progress',
      startedAt: Date.now(),
      answers: {},
      currentIndex: 0,
      ...(isRetake ? { isRetake } : {}),
    }
    saveAttempt(a)
    setAttempt(a)
    // Using up an early unlock / retake permission once started.
    const key = testKey(programId, testId)
    if (settings.earlyUnlocks.includes(key) || (isRetake && settings.retakesAllowed.includes(key)))
      saveSettings({
        ...settings,
        earlyUnlocks: settings.earlyUnlocks.filter((k) => k !== key),
        retakesAllowed: isRetake ? settings.retakesAllowed.filter((k) => k !== key) : settings.retakesAllowed,
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!test) return <Navigate to="/" replace />
  if (!attempt) {
    if (allowed) return <div className="splash">Getting ready…</div>
    const done = mainAttempt(attempts, programId, testId)
    return <Navigate to={done ? `/review/${done.id}` : '/'} replace />
  }
  return test.kind === 'quiz' ? <QuizPlayer test={test} initial={attempt} /> : <WritingPlayer test={test} initial={attempt} />
}
