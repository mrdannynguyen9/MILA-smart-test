import { Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { activitiesFor, LEARNING_PROGRAM } from '../../logic/learning'
import { sectionToday, spellingToday } from '../../logic/schedule'
import { NumberPractice } from './NumberPractice'
import { QuickWrite } from './QuickWrite'
import { ProblemOfDay } from './ProblemOfDay'
import { SpellingSession } from './Spelling'

/** /dl/:activity: open today's item of one Daily Learning activity. */
export function DoLearning() {
  const { activity = '' } = useParams()
  const { child, attempts } = useReadyData()
  if (!activitiesFor(child).some((a) => a.id === activity && a.ready)) return <Navigate to="/daily-learning" replace />
  if (activity === 'numbers') return <NumberPractice />
  if (activity === 'quickwrite') return <QuickWrite />
  if (activity === 'spelling') {
    const s = spellingToday(LEARNING_PROGRAM, attempts)
    if (s.kind === 'ready' && s.list.kind === 'quiz') return <SpellingSession key={`${s.list.id}-${s.step}`} list={s.list} step={s.step} earlier={s.earlier} />
    if (s.kind === 'done-today') return <Navigate to={s.doneAttempt.learning ? `/dl-review/${s.doneAttempt.id}` : `/review/${s.doneAttempt.id}`} replace />
    return <Navigate to="/daily-learning" replace />
  }
  // Reading, Skill of the Day, Problem of the Day: today's item in its own sequence.
  const s = sectionToday(LEARNING_PROGRAM, activity, attempts)
  if (s.kind === 'ready') {
    if (activity === 'problem' && s.test.kind === 'quiz') return <ProblemOfDay key={s.test.id} test={s.test} />
    return <Navigate to={`/do/${LEARNING_PROGRAM}/${s.test.id}`} replace />
  }
  if (s.kind === 'done-today') return <Navigate to={s.doneAttempt.learning ? `/dl-review/${s.doneAttempt.id}` : `/review/${s.doneAttempt.id}`} replace />
  return <Navigate to="/daily-learning" replace />
}
