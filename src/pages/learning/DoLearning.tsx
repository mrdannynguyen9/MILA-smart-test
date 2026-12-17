import { Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { activitiesFor, LEARNING_PROGRAM } from '../../logic/learning'
import { sectionToday, spellingToday } from '../../logic/schedule'
import { NumberPractice } from './NumberPractice'
import { QuickWrite } from './QuickWrite'
import { ProblemOfDay } from './ProblemOfDay'
import { SpellingSession } from './Spelling'
import { LetterWriting, MagicWords, PrepNumbers, PrepPlayer } from './Prep'
import { isPrep, readerToday, soundToday, wordsToday, letterToday } from '../../logic/prep'

/** /dl/:activity: open today's item of one Daily Learning activity. */
export function DoLearning() {
  const { activity = '' } = useParams()
  const { child, attempts } = useReadyData()
  if (!activitiesFor(child).some((a) => a.id === activity && a.ready)) return <Navigate to="/daily-learning" replace />
  const review = (a: { id: string; learning?: unknown }) => <Navigate to={a.learning ? `/dl-review/${a.id}` : `/review/${a.id}`} replace />
  // Prep tasks.
  if (activity === 'sound') {
    const s = soundToday(child, attempts)
    if (s.kind === 'ready') return <PrepPlayer key={s.test.id} test={s.test} questions={s.test.questions} activity="sound" title={`🔤 ${s.test.title}`} />
    if (s.kind === 'review') return <PrepPlayer questions={s.questions} activity="sound" title="🔤 Sound review" review />
    if (s.kind === 'done-today') return review(s.doneAttempt)
    return <Navigate to="/daily-learning" replace />
  }
  if (activity === 'reader') {
    const s = readerToday(attempts)
    if (s.kind === 'ready') return <PrepPlayer key={s.test.id} test={s.test} questions={s.test.questions} activity="reader" title={`📖 ${s.test.title}`} />
    if (s.kind === 'done-today') return review(s.doneAttempt)
    return <Navigate to="/daily-learning" replace />
  }
  if (activity === 'words') {
    const s = wordsToday(attempts)
    if (s.kind === 'done-today') return review(s.doneAttempt)
    return s.kind === 'ready' ? <MagicWords /> : <Navigate to="/daily-learning" replace />
  }
  if (activity === 'letters') {
    const s = letterToday(attempts)
    if (s.kind === 'done-today') return review(s.doneAttempt)
    return s.kind === 'ready' ? <LetterWriting /> : <Navigate to="/daily-learning" replace />
  }
  if (activity === 'mathsfun') {
    const s = sectionToday(LEARNING_PROGRAM, 'mathsfun', attempts)
    if (s.kind === 'ready' && s.test.kind === 'quiz') return <PrepPlayer key={s.test.id} test={s.test} questions={s.test.questions} activity="mathsfun" title={`🧩 ${s.test.title}`} />
    if (s.kind === 'done-today') return review(s.doneAttempt)
    return <Navigate to="/daily-learning" replace />
  }
  if (activity === 'numbers') {
    if (isPrep(child)) {
      const done = attempts.find((a) => a.learning?.activity === 'numbers' && a.finishedAt && new Date(a.finishedAt).toDateString() === new Date().toDateString())
      return done ? review(done) : <PrepNumbers />
    }
    return <NumberPractice />
  }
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
