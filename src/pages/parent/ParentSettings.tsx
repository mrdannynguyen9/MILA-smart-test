import { useState } from 'react'
import { useReadyData } from '../../data/AppData'
import { content } from '../../content'

export function ParentSettings() {
  const { child, settings, saveChild, saveSettings, deviceRole, setDeviceRole, store } = useReadyData()
  const [name, setName] = useState(child.name)
  const [pin, setPin] = useState('')
  const [pinSaved, setPinSaved] = useState(false)

  const toggleProgram = (id: string) =>
    saveChild({
      ...child,
      activePrograms: child.activePrograms.includes(id) ? child.activePrograms.filter((x) => x !== id) : [...child.activePrograms, id],
    })

  return (
    <div className="parent-body">
      <section className="panel">
        <h3>{child.name}'s daily tests</h3>
        <Toggle on={!settings.paused} label="Daily tests are on" sub="Turn off for holidays or sick days. Today's screen will say “Day off!”." onChange={(v) => saveSettings({ ...settings, paused: !v })} />
        <Toggle on={settings.timerOn} label="Show the timer" sub="The timer is a guide only; tests never stop by themselves." onChange={(v) => saveSettings({ ...settings, timerOn: v })} />
      </section>

      <section className="panel">
        <h3>Programs</h3>
        <p className="muted">
          Turned-on programs show on {child.name}'s Today screen. Each one adds a test to every day, so most families turn on one at a time.
          Results are kept when you switch.
        </p>
        {content.programs.map((p) => (
          <Toggle key={p.id} on={child.activePrograms.includes(p.id)} label={p.title} sub={`${p.description} (${content.testsByProgram[p.id].length} tests)`} onChange={() => toggleProgram(p.id)} />
        ))}
      </section>

      <section className="panel">
        <h3>Child</h3>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && saveChild({ ...child, name: name.trim() })} />
        </label>
      </section>

      <section className="panel">
        <h3>This device</h3>
        <div className="seg">
          <button className={deviceRole === 'child' ? 'on' : ''} onClick={() => setDeviceRole('child')}>
            {child.name}'s iPad
          </button>
          <button className={deviceRole === 'shared' ? 'on' : ''} onClick={() => setDeviceRole('shared')}>
            Shared by the kids
          </button>
          <button className={deviceRole === 'parent' ? 'on' : ''} onClick={() => setDeviceRole('parent')}>
            Parent's device
          </button>
        </div>
        <p className="muted">
          {deviceRole === 'child'
            ? `This device opens to ${child.name}'s Today screen. To change whose screen it shows, pick a child at the top of the parent area.`
            : deviceRole === 'shared'
              ? 'Each time the app is opened, or after a 20-minute break, it asks "Who\'s doing a test?" first.'
              : "A parent's device opens straight to this parent area without a PIN."}
        </p>
        <p className="muted">
          {store.kind === 'local' ? 'Results are saved on this device only.' : `Results are saved to the cloud, signed in as ${store.account?.email ?? 'your family account'}.`}
        </p>
        {store.signOut && (
          <button className="mini-btn" onClick={() => confirm('Sign out on this device? Results stay saved in the cloud.') && store.signOut!()}>
            Sign out
          </button>
        )}
      </section>

      <section className="panel">
        <h3>Change parent PIN (whole family)</h3>
        <div className="input-row">
          <input inputMode="numeric" maxLength={4} type="password" placeholder="New 4-number PIN" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setPinSaved(false) }} />
          <button className="mini-btn" disabled={pin.length !== 4} onClick={() => { saveSettings({ ...settings, parentPin: pin }); setPin(''); setPinSaved(true) }}>
            Save
          </button>
          {pinSaved && <span className="muted">Saved ✓</span>}
        </div>
      </section>
    </div>
  )
}

function Toggle({ on, label, sub, onChange }: { on: boolean; label: string; sub?: string; onChange: (v: boolean) => void }) {
  return (
    <button className="toggle-row" onClick={() => onChange(!on)} aria-pressed={on}>
      <span>
        <strong>{label}</strong>
        {sub && <small className="muted">{sub}</small>}
      </span>
      <span className={`switch ${on ? 'on' : ''}`} />
    </button>
  )
}
