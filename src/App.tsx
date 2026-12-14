import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useAppData } from './data/AppData'
import { Setup } from './pages/Setup'
import { Today } from './pages/Today'
import { DoTest } from './pages/DoTest'
import { Review } from './pages/Review'
import { AllTests } from './pages/AllTests'
import { ParentArea } from './pages/parent/ParentArea'
import { WhoIsIt } from './pages/WhoIsIt'

export default function App() {
  const { ready, child, children, settings, deviceRole } = useAppData()
  // A shared iPad with no child picked yet asks who it is.
  const askWho = children.length > 1 && !localStorage.getItem('smarttest.childId')
  if (!ready) return <div className="splash">Loading…</div>
  if (!child || !settings) return <Setup />
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={deviceRole === 'parent' ? <Navigate to="/parent" replace /> : askWho ? <Navigate to="/who" replace /> : <Today />} />
        <Route path="/today" element={<Today />} />
        <Route path="/do/:programId/:testId" element={<DoTest />} />
        <Route path="/review/:attemptId" element={<Review />} />
        <Route path="/tests" element={<AllTests />} />
        <Route path="/who" element={<WhoIsIt />} />
        <Route path="/parent/*" element={<ParentArea />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
