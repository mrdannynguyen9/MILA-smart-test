import { Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { activitiesFor } from '../../logic/learning'
import { NumberPractice } from './NumberPractice'
import { Reading } from './Reading'
import { QuickWrite } from './QuickWrite'

/** /dl/:activity: open one Daily Learning activity. */
export function DoLearning() {
  const { activity } = useParams()
  const { child } = useReadyData()
  if (!activitiesFor(child).some((a) => a.id === activity && a.ready)) return <Navigate to="/daily-learning" replace />
  if (activity === 'numbers') return <NumberPractice />
  if (activity === 'reading') return <Reading />
  if (activity === 'quickwrite') return <QuickWrite />
  return <Navigate to="/daily-learning" replace />
}
