import { useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { Overview } from './Overview'
import { Skills } from './Skills'
import { TestsList } from './TestsList'
import { AttemptDetail } from './AttemptDetail'
import { ParentSettings } from './ParentSettings'
import { TestPreview } from './TestPreview'
import { Setup } from '../Setup'
import { TryIt } from './TryIt'
import { parentAlerts } from '../../logic/alerts'
import { maskEmail } from '../../logic/util'

const UNLOCK_KEY = 'smarttest.parentUnlocked'

/** PIN-gated parent area. On a parent's own device the PIN is skipped. */
export function ParentArea() {
  const { settings, deviceRole, child, children, selectChild, allAttempts, family, store } = useReadyData()
  const alerts = parentAlerts(children, allAttempts, family)
  const nav = useNavigate()
  const [unlocked, setUnlocked] = useState(() => deviceRole === 'parent' || sessionStorage.getItem(UNLOCK_KEY) === '1')
  if (!unlocked) return <PinGate pin={settings.parentPin} onOk={() => { sessionStorage.setItem(UNLOCK_KEY, '1'); setUnlocked(true) }} />

  const lock = () => sessionStorage.removeItem(UNLOCK_KEY)
  return (
    <div className="page parent">
      <header className="top-bar">
        <span className="hello">
          👤 Parent area
        </span>
        {deviceRole !== 'parent' && (
          <Link to="/" className="small-link" onClick={lock}>
            ◀ Back to {child.name}'s screen
          </Link>
        )}
        {deviceRole === 'parent' && (
          <Link to="/today" className="small-link">
            See {child.name}'s screen
          </Link>
        )}
      </header>
      <p className="account-line">
        {store.kind === 'firebase'
          ? <>🔐 You are signed in as <strong>{maskEmail(store.account?.email)}</strong></>
          : <>💾 Saved on this device only (not signed in)</>}
      </p>
      {alerts.length > 0 && (
        <ul className="parent-alerts" aria-label="Reminders">
          {alerts.map((a, i) => (
            <li key={i} className={a.level}>
              <span>{a.level === 'warn' ? '⚠️' : a.childId ? '📅' : '💾'}</span>
              <span>{a.text}</span>
              {children.length > 1 && a.childId && a.childId !== child.id && (
                <button className="mini-btn" onClick={() => selectChild(a.childId!)}>
                  Show {children.find((c) => c.id === a.childId)?.name}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="child-switch" role="tablist" aria-label="Choose a child">
        {children.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === child.id} className={c.id === child.id ? 'on' : ''} onClick={() => selectChild(c.id)}>
            {c.avatar} {c.name}
          </button>
        ))}
        <Link to="/parent/add-child" className="add">+ Add child</Link>
      </div>
      <nav className="tabs">
        <NavLink to="/parent" end>Overview</NavLink>
        <NavLink to="/parent/skills">Skills</NavLink>
        <NavLink to="/parent/tests">Tests</NavLink>
        <NavLink to="/parent/try">🧪 Try it</NavLink>
        <NavLink to="/parent/settings">Settings</NavLink>
      </nav>
      <Routes key={child.id}>
        <Route index element={<Overview />} />
        <Route path="skills" element={<Skills />} />
        <Route path="tests" element={<TestsList />} />
        <Route path="attempt/:attemptId" element={<AttemptDetail />} />
        <Route path="settings" element={<ParentSettings />} />
        <Route path="try" element={<TryIt />} />
        <Route path="preview/:programId/:testId" element={<TestPreview />} />
        <Route path="add-child" element={<Setup adding onDone={() => nav('/parent')} />} />
      </Routes>
    </div>
  )
}

function PinGate({ pin, onOk }: { pin: string; onOk: () => void }) {
  const [v, setV] = useState('')
  const [bad, setBad] = useState(false)
  const typed = useRef('')
  const press = (d: string) => {
    const next = (typed.current + d).slice(0, 4)
    typed.current = next.length === 4 ? '' : next
    setV(next.length === 4 ? '' : next)
    setBad(false)
    if (next.length === 4) {
      if (next === pin) onOk()
      else setBad(true)
    }
  }
  return (
    <div className="page pin-gate">
      <h1>👤 Parent area</h1>
      <p className="muted">Enter your PIN</p>
      <div className={`pin-dots ${bad ? 'shake' : ''}`}>
        {[0, 1, 2, 3].map((i) => <span key={i} className={i < v.length ? 'on' : ''} />)}
      </div>
      <div className="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
          k ? (
            <button key={i} onClick={() => (k === '⌫' ? setV((typed.current = typed.current.slice(0, -1))) : press(k))}>{k}</button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
      <Link to="/" className="small-link">◀ Back</Link>
    </div>
  )
}

