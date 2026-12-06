import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'
import { isAdminPath } from './lib/adminPath'
import { ContentProvider } from './lib/content'
import './styles.css'

// `/admin` is not a route: typing it renders the ordinary site like any other
// unknown path. The editor lives at the private path in `lib/adminPath`, and
// only there is its code fetched at all.
const isAdmin = isAdminPath(window.location.pathname)

const Admin = lazy(() => import('./pages/Admin').then((module) => ({ default: module.Admin })))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdmin ? (
      <Suspense fallback={<p className="grid min-h-screen place-items-center text-sm text-muted">Loading…</p>}>
        <Admin />
      </Suspense>
    ) : (
      <ContentProvider>
        <App />
      </ContentProvider>
    )}
  </StrictMode>,
)
