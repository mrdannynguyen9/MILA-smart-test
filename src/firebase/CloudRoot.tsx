import { useEffect, useState, type ReactNode } from 'react'
import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  type User,
} from 'firebase/auth'
import { firebaseConfig } from './config'
import { FirebaseStore } from './FirebaseStore'
import { AppDataProvider } from '../data/AppData'

// Sign-in goes through the default <project>.firebaseapp.com domain, which is the redirect
// address Google's sign-in allows for this project.
const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
setPersistence(auth, browserLocalPersistence)
getRedirectResult(auth).catch(() => {})

/** Signs the family in with Google, then provides the cloud store to the app. */
export function CloudRoot({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [store, setStore] = useState<FirebaseStore | null>(null)
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u)
        setStore((s) => (u ? (s ?? new FirebaseStore(app, auth)) : null))
      }),
    [],
  )

  if (user === undefined) return <div className="splash">Loading…</div>
  if (!user || !store) return <SignIn />
  return (
    <AppDataProvider key={user.uid} store={store}>
      {children}
    </AppDataProvider>
  )
}

function SignIn() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    setError('')
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    try {
      await signInWithPopup(auth, provider)
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider)
        return
      }
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') setError("That didn't work. Please try again.")
      setBusy(false)
    }
  }
  return (
    <div className="page setup sign-in">
      <h1>SmartTest ⭐</h1>
      <p>A parent signs in once on each device. Use the family's Google account, the same one on every device, so results are shared.</p>
      <button className="big-btn primary" onClick={go} disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in with Google'}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
