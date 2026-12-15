import { Link, Navigate, useParams } from 'react-router-dom'
import { useReadyData } from '../data/AppData'
import { content, sectionOf } from '../content'
import { QuizResults, WritingResults } from '../components/Results'

export function Review() {
  const { attemptId } = useParams()
  const { attempts } = useReadyData()
  const attempt = attempts.find((a) => a.id === attemptId)
  const test = attempt && content.getTest(attempt.programId, attempt.testId)
  if (!attempt || !test || attempt.status === 'in-progress') return <Navigate to="/" replace />
  const s = sectionOf(test.programId, test.section)!
  // Practice-topic sets go back to their topic page, where they can be tried again.
  const topicPage = content.programById[test.programId]?.topics ? `/practice/${test.programId}/${test.section}` : undefined
  return (
    <div className="page review" style={{ ['--c' as string]: s.color }}>
      <header className="top-bar">
        <span className="hello">
          {s.icon} {test.title}
        </span>
        <Link to={topicPage ?? '/tests'} className="small-link">{topicPage ? `◀ ${s.name}` : 'All tests'}</Link>
      </header>
      {test.kind === 'quiz' ? <QuizResults test={test} attempt={attempt} /> : <WritingResults test={test} attempt={attempt} />}
      <Link className="start-btn" to={topicPage ?? '/'}>
        Done ✓
      </Link>
    </div>
  )
}
