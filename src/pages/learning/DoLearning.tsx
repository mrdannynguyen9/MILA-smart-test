import { Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { activitiesFor, LEARNING_PROGRAM, skillToday } from '../../logic/learning'
import { NumberPractice } from './NumberPractice'
import { Reading } from './Reading'
import { QuickWrite } from './QuickWrite'

/** /dl/:activity: open one Daily Learning activity. */
export function DoLearning() {
  const { activity } = useParams()
  const { child, attempts, settings } = useReadyData()
  if (!activitiesFor(child).some((a) => a.id === activity && a.ready)) return <Navigate to="/daily-learning" replace />
  if (activity === 'numbers') return <NumberPractice />
  if (activity === 'reading') return <Reading />
  if (activity === 'quickwrite') return <QuickWrite />
  if (activity === 'skill') {
    // Today's skill: the lesson and questions run in the normal question player.
    const s = skillToday(child, attempts, settings)
    if (s.kind === 'ready') return <Navigate to={`/do/${LEARNING_PROGRAM}/${s.test.id}`} replace />
    if (s.kind === 'done-today') return <Navigate to={`/review/${s.doneAttempt.id}`} replace />
  }
  return <Navigate to="/daily-learning" replace />
}
