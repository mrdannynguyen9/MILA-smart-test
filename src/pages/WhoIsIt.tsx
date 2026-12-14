import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../data/AppData'

/** "Who's doing a test?" — for an iPad shared by more than one child. */
export function WhoIsIt() {
  const { children, selectChild } = useReadyData()
  const nav = useNavigate()
  return (
    <div className="page who">
      <h1>Who's doing a test?</h1>
      <div className="who-grid">
        {children.map((c) => (
          <button key={c.id} className="who-card" onClick={() => { selectChild(c.id); nav('/today') }}>
            <span className="avatar-big">{c.avatar}</span>
            <strong>{c.name}</strong>
          </button>
        ))}
      </div>
    </div>
  )
}
