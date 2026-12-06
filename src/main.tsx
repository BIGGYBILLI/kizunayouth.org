import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'
import { ContentProvider } from './lib/content'
import { Admin } from './pages/Admin'
import './styles.css'

// Works both at `/admin` and under the GitHub Pages base (`/<repo>/admin`).
const isAdmin = /(^|\/)admin\/?$/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdmin ? (
      <Admin />
    ) : (
      <ContentProvider>
        <App />
      </ContentProvider>
    )}
  </StrictMode>,
)
