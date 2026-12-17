import { useRef, useState } from 'react'
import { useReadyData } from '../../data/AppData'
import { content } from '../../content'
import { downloadBackup, makeBackup, parseBackup } from '../../logic/backup'
import { useAppData } from '../../data/AppData'
import { maskEmail } from '../../logic/util'
import { LearningSettings } from './LearningSettings'
import { AVATARS } from '../../logic/avatars'
import { VoicePicker } from './VoicePicker'
import { fmtDay, suggestedStart, yearLevelIn, yearLevelOn, yearName, startsOn } from '../../logic/plan'

export function ParentSettings() {
  const { child, settings, saveChild, saveSettings, deviceRole, setDeviceRole, store } = useReadyData()
  const [name, setName] = useState(child.name)
  const [pin, setPin] = useState('')
  const [pinSaved, setPinSaved] = useState(false)
  // "Starts on" only shows for programs starting in the future, or after tapping "Start later…".
  const [editingStart, setEditingStart] = useState<string[]>([])

  const toggleProgram = (id: string) => {
    const on = child.activePrograms.includes(id)
    const start = on ? undefined : suggestedStart(child, content.programById[id])
    const programStart = { ...child.programStart }
    if (start) programStart[id] = start
    else delete programStart[id]
    saveChild({
      ...child,
      activePrograms: on ? child.activePrograms.filter((x) => x !== id) : [...child.activePrograms, id],
      programStart,
    })
  }
  const setStart = (id: string, date: string) => {
    const programStart = { ...child.programStart }
    if (date) programStart[id] = date
    else delete programStart[id]
    saveChild({ ...child, programStart })
  }
  const level = yearLevelOn(child)
  const thisYear = new Date().getFullYear()

  return (
    <div className="parent-body">
      <section className="panel">
        <h3>{child.name}'s daily tests</h3>
        <Toggle on={!settings.paused} label="Daily tests are on" sub="Turn off for holidays or sick days. Today's screen will say “Day off!”." onChange={(v) => saveSettings({ ...settings, paused: !v })} />
        <Toggle
          on={!!settings.showCountdown}
          label="Show the countdown to the test"
          sub={`Adds a line to ${child.name}'s Today screen, e.g. “about 85 days until your Year 3 NAPLAN test”.`}
          onChange={(v) => saveSettings({ ...settings, showCountdown: v })}
        />
      </section>

      <section className="panel">
        <h3>Programs</h3>
        <p className="muted">
          📝 programs go in {child.name}'s Daily Test, 🌱 ones in Daily Learning. Each test program adds a test to every day, so most families turn on one at a time.
          Results are kept when you switch.
        </p>
        {content.programs.map((p) => {
          const on = child.activePrograms.includes(p.id)
          const count = content.testsByProgram[p.id].length
          return (
            <div key={p.id}>
              <Toggle on={on} label={`${p.area === 'learning' ? '🌱' : '📝'} ${p.title}`} sub={p.routine ? `${p.description} (a set of tasks every day, no tests)` : `${p.description} (${count} ${p.ongoing ? 'sessions so far, more added over time' : 'tests'})`} onChange={() => toggleProgram(p.id)} />
              {on && (startsOn(child, p.id) || editingStart.includes(p.id) ? (
                <label className="start-row">
                  <span>Starts on</span>
                  <input type="date" value={child.programStart?.[p.id] ?? ''} onChange={(e) => setStart(p.id, e.target.value)} />
                  <small className="muted">
                    {startsOn(child, p.id)
                      ? `Hidden from ${child.name}'s Today screen until ${fmtDay(child.programStart![p.id])}.`
                      : `Pick a future date to hide it from ${child.name}'s Today screen until then.`}
                  </small>
                </label>
              ) : (
                <button className="small-link start-later" onClick={() => setEditingStart([...editingStart, p.id])}>
                  Start later…
                </button>
              ))}
            </div>
          )
        })}
      </section>

      {child.activePrograms.some((id) => content.programById[id]?.routine) && <LearningSettings />}

      <section className="panel">
        <h3>Child</h3>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && saveChild({ ...child, name: name.trim() })} />
        </label>
        <div className="field">
          <span>Picture</span>
          <div className="avatar-row">
            {AVATARS.map((a) => (
              <button key={a} className={`avatar ${a === child.avatar ? 'picked' : ''}`} aria-label={`Picture ${a}`} onClick={() => saveChild({ ...child, avatar: a })}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Date of birth</span>
          <input type="date" value={child.dob ?? ''} onChange={(e) => saveChild({ ...child, dob: e.target.value || undefined })} />
          <small className="muted">
            {child.dob
              ? `${child.name} is in ${yearName(level)} this year, and ${yearName(yearLevelIn(child, thisYear + 1))} in ${thisYear + 1}.`
              : 'Used to work out the school year and when each test is sat.'}
          </small>
        </label>
        {child.dob && (
          <label className="field">
            <span>School year</span>
            <select value={child.yearAdjust ?? 0} onChange={(e) => saveChild({ ...child, yearAdjust: Number(e.target.value) || undefined })}>
              <option value={0}>As usual for their birthday (Victoria)</option>
              <option value={1}>One year ahead (started school early)</option>
              <option value={-1}>One year behind (started late or repeated)</option>
            </select>
          </label>
        )}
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
          {store.kind === 'local' ? 'Results are saved on this device only.' : `Results are saved to the cloud, signed in as ${maskEmail(store.account?.email)}.`}
        </p>
        {store.signOut && (
          <button className="mini-btn" onClick={() => confirm('Sign out on this device? Results stay saved in the cloud.') && store.signOut!()}>
            Sign out
          </button>
        )}
      </section>

      <VoicePicker />

      <BackupPanel />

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

export function Toggle({ on, label, sub, onChange }: { on: boolean; label: string; sub?: string; onChange: (v: boolean) => void }) {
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

/** Download a backup file of everything, or load one back in. */
function BackupPanel() {
  const { family, children, allAttempts, saveFamily, store } = useAppData()
  const fileInput = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const last = family?.lastBackupAt

  function backup() {
    downloadBackup(makeBackup(family, children, allAttempts))
    if (family) saveFamily({ ...family, lastBackupAt: Date.now() })
    setMsg('Backup downloaded ✓ Keep it somewhere safe, such as Google Drive or iCloud.')
  }

  async function restore(file: File | undefined) {
    if (!file) return
    setMsg('')
    try {
      const b = parseBackup(await file.text())
      const when = new Date(b.exportedAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
      const ok = confirm(
        `Restore the backup from ${when}?\n\n${b.children.length} ${b.children.length === 1 ? 'child' : 'children'} (${b.children.map((c) => c.name).join(', ')}) and ${b.attempts.length} results.\n\nThings in the backup replace the same things here. Nothing here is deleted.`,
      )
      if (!ok) return
      setBusy(true)
      await store.restore({ family: b.family, children: b.children, attempts: b.attempts }, (done, total) => setMsg(`Restoring… ${done} of ${total}`))
      setMsg('Restored ✓ Reloading…')
      setTimeout(() => location.reload(), 800)
    } catch (e) {
      setMsg((e as Error).message || 'That did not work. Check your internet connection and try again.')
      setBusy(false)
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <section className="panel">
      <h3>Backup</h3>
      <p className="muted">
        Results are saved in the cloud, but it's wise to keep your own copy every few months. The file has every child, setting and result.
        {last ? ` Last backup: ${new Date(last).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}.` : ' No backup yet.'}
      </p>
      <div className="input-row">
        <button className="mini-btn" onClick={backup} disabled={busy}>⬇️ Download backup</button>
        <button className="mini-btn" onClick={() => fileInput.current?.click()} disabled={busy}>⬆️ Restore from backup…</button>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
      </div>
      {msg && <p className="muted">{msg}</p>}
    </section>
  )
}
