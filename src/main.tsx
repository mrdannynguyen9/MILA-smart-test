import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AppDataProvider } from './data/AppData'

// Results are saved to Firebase. Set VITE_STORE=local to keep them on this device only
// (handy for testing without signing in).
const local = import.meta.env.VITE_STORE === 'local'
const CloudRoot = lazy(() => import('./firebase/CloudRoot').then((m) => ({ default: m.CloudRoot })))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {local ? (
      <AppDataProvider>
        <App />
      </AppDataProvider>
    ) : (
      <Suspense fallback={<div className="splash">Loading…</div>}>
        <CloudRoot>
          <App />
        </CloudRoot>
      </Suspense>
    )}
  </StrictMode>,
)
