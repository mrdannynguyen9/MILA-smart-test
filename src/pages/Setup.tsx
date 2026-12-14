import { useState } from 'react'
import { useAppData, type DeviceRole } from '../data/AppData'
import { defaultPrefs } from '../data/store'
import { content } from '../content'
import { uid } from '../logic/util'

const AVATARS = ['🦊', '🐯', '🦁', '🐼', '🐨', '🦖', '🚀', '⚽', '🐬', '🦉']

/** First-time setup, or (with `adding`) adding another child to the family. */
export function Setup({ adding, onDone }: { adding?: boolean; onDone?: () => void } = {}) {
  const { saveChild, saveFamily, selectChild, setDeviceRole } = useAppData()
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0])
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [role, setRole] = useState<DeviceRole>('child')
  const [programs, setPrograms] = useState<string[]>(() => content.programs.slice(0, 1).map((p) => p.id))
  const pinOk = adding || (/^\d{4}$/.test(pin) && pin === pin2)
  const ok = name.trim() && pinOk && programs.length > 0

  async function finish() {
    const id = uid()
    await saveChild({ id, name: name.trim(), avatar, activePrograms: programs, prefs: defaultPrefs() })
    if (!adding) {
      await saveFamily({ parentPin: pin })
      setDeviceRole(role)
    }
    selectChild(id)
    onDone?.()
  }

  return (
    <div className={adding ? 'parent-body setup' : 'page setup'}>
      {adding ? (
        <h2>Add a child</h2>
      ) : (
        <>
          <h1>Let's set up 👋</h1>
          <p className="muted">This is for the parent. It only takes a minute.</p>
        </>
      )}

      <label className="field">
        <span>Child's name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam" />
      </label>

      <div className="field">
        <span>Pick a picture</span>
        <div className="avatar-row">
          {AVATARS.map((a) => (
            <button key={a} className={`avatar ${a === avatar ? 'picked' : ''}`} onClick={() => setAvatar(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>

      {!adding && (<>
      <label className="field">
        <span>Parent PIN (4 numbers): keeps the parent area private</span>
        <input inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      </label>
      <label className="field">
        <span>Type the PIN again</span>
        <input inputMode="numeric" maxLength={4} type="password" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />
        {pin2.length === 4 && !pinOk && <em className="error">The PINs don't match.</em>}
      </label>
      </>)}

      <div className="field">
        <span>Which tests? (you can change this later)</span>
        <div className="program-picks">
          {content.programs.map((p) => {
            const on = programs.includes(p.id)
            return (
              <button key={p.id} className={`program-pick ${on ? 'on' : ''}`} aria-pressed={on}
                onClick={() => setPrograms(on ? programs.filter((x) => x !== p.id) : [...programs, p.id])}>
                <strong>{on ? '☑' : '☐'} {p.title}</strong>
                <small className="muted">{p.description}</small>
              </button>
            )
          })}
        </div>
        {programs.length > 1 && <em className="muted">Each one adds a test to every day.</em>}
      </div>

      {!adding && (
      <div className="field">
        <span>Whose device is this?</span>
        <div className="seg">
          <button className={role === 'child' ? 'on' : ''} onClick={() => setRole('child')}>
            {name.trim() || 'My child'}'s iPad
          </button>
          <button className={role === 'shared' ? 'on' : ''} onClick={() => setRole('shared')}>
            Shared by my kids
          </button>
          <button className={role === 'parent' ? 'on' : ''} onClick={() => setRole('parent')}>
            Parent's device
          </button>
        </div>
      </div>
      )}

      <button className="big-btn primary" disabled={!ok} onClick={finish}>
        {adding ? 'Add child' : 'Done'}
      </button>
    </div>
  )
}
