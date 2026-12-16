import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAppData, WHO_KEY } from './data/AppData'
import { Setup } from './pages/Setup'
import { TestToday, Today } from './pages/Today'
import { LearningToday } from './pages/learning/LearningToday'
import { LearningReview } from './pages/learning/LearningReview'
import { DoLearning } from './pages/learning/DoLearning'
import { DoTest } from './pages/DoTest'
import { Review } from './pages/Review'
import { AllTests } from './pages/AllTests'
import { ParentArea } from './pages/parent/ParentArea'
import { WhoIsIt } from './pages/WhoIsIt'
import { LessonView, PracticeHome, PracticeTopic } from './pages/Practice'
import { TryoutHost } from './tryout'

export default function App() {
  const { ready, child, children, settings, deviceRole } = useAppData()
  // Ask "Who's doing a test?": on a shared iPad every time the app opens; elsewhere until a child is picked.
  const askWho =
    children.length > 1 &&
    (deviceRole === 'shared' ? !sessionStorage.getItem(WHO_KEY) : !localStorage.getItem('smarttest.childId'))
  if (!ready) return <div className="splash">Loading…</div>
  if (!child || !settings) return <Setup />
  return (
    <TryoutHost>
    <BrowserRouter>
      {deviceRole === 'shared' && children.length > 1 && <AskAgainAfterBreak />}
      <Routes>
        <Route path="/" element={deviceRole === 'parent' ? <Navigate to="/parent" replace /> : askWho ? <Navigate to="/who" replace /> : <Today />} />
        <Route path="/today" element={<Today />} />
        <Route path="/daily-test" element={<TestToday showHome />} />
        <Route path="/daily-learning" element={<LearningToday showHome />} />
        <Route path="/dl/:activity" element={<DoLearning />} />
        <Route path="/dl-review/:id" element={<LearningReview />} />
        <Route path="/do/:programId/:testId" element={<DoTest />} />
        <Route path="/review/:attemptId" element={<Review />} />
        <Route path="/tests" element={<AllTests />} />
        <Route path="/who" element={<WhoIsIt />} />
        <Route path="/practice" element={<PracticeHome />} />
        <Route path="/practice/:programId/:topicId" element={<PracticeTopic />} />
        <Route path="/learn/:programId/:topicId" element={<LessonView />} />
        <Route path="/parent/*" element={<ParentArea />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </TryoutHost>
  )
}

const BREAK_MS = 20 * 60 * 1000

/** Shared iPad: after it has been put away for a while, ask who is using it before showing anyone's tests. */
function AskAgainAfterBreak() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        localStorage.setItem('smarttest.hiddenAt', String(Date.now()))
        return
      }
      const hiddenAt = Number(localStorage.getItem('smarttest.hiddenAt') ?? 0)
      if (hiddenAt && Date.now() - hiddenAt > BREAK_MS && !pathname.startsWith('/parent')) {
        sessionStorage.removeItem(WHO_KEY)
        nav('/who', { replace: true })
      }
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [nav, pathname])
  return null
}
