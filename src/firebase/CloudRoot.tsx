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

// On our own Vercel domain, sign-in runs through that domain (vercel.json passes /__/auth/* on to
// Firebase): iPad Safari blocks the cross-site storage the default firebaseapp.com flow needs.
// Needs https://<domain>/__/auth/handler in the Google OAuth client's redirect URIs.
// Anywhere else (localhost, *.web.app) the default firebaseapp.com domain is used.
const OWN_DOMAINS = ['mila-smart-test.vercel.app']
const app = initializeApp({
  ...firebaseConfig,
  authDomain: OWN_DOMAINS.includes(location.hostname) ? location.hostname : firebaseConfig.authDomain,
})
const auth = getAuth(app)
setPersistence(auth, browserLocalPersistence)
getRedirectResult(auth)
  .then((r) => {
    // Coming back from "Forgot PIN?" (password checked by Google through a redirect).
    if (r && sessionStorage.getItem('smarttest.pinReset')) sessionStorage.setItem('smarttest.pinResetOk', String(Date.now()))
  })
  .catch(() => {})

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
      if (code === 'auth/unauthorized-domain')
        setError(`This web address (${location.hostname}) isn't allowed to sign in yet. In Firebase: Authentication → Settings → Authorized domains → add ${location.hostname}.`)
      else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request')
        setError(`That didn't work. Please try again. (${code || 'unknown error'})`)
      setBusy(false)
    }
  }
  return (
    <div className="sign-in">
      <div className="sign-in-card">
        <img src="/icon-192.png?v=2" alt="" className="sign-in-icon" width={96} height={96} />
        <h1>SmartTest</h1>
        <p className="sign-in-sub">Daily NAPLAN practice</p>
        <button className="google-btn" onClick={go} disabled={busy}>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          {busy ? 'Signing in…' : 'Sign in with Google'}
        </button>
        {error && <p className="error">{error}</p>}
        <p className="sign-in-note">
          A parent signs in once on each device. Use the same Google account on every device so results are shared.
        </p>
      </div>
    </div>
  )
}
