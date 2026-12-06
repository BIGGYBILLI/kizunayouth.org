import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import { requestJson } from './api'
import { defaultContent, normalizeContent, type SiteContent } from './contentTypes'

const FALLBACK = defaultContent()
const ContentContext = createContext<SiteContent>(FALLBACK)

async function readContent(): Promise<SiteContent | null> {
  // Short timeout: the shipped content is already on screen, so a slow API must
  // never hold the page. A failure simply keeps the built-in copy.
  const result = await requestJson<{ content?: unknown }>('/api/content', { timeoutMs: 6000 })
  if (!result.ok) return null
  return normalizeContent(result.data.content)
}

/** Loads the edited content once and shares it with every section. The shipped
 *  defaults render first, so the page never waits on the network to appear. */
export function ContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(FALLBACK)

  useEffect(() => {
    let alive = true
    readContent().then((next) => {
      if (alive && next) setContent(next)
    })
    return () => {
      alive = false
    }
  }, [])

  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>
}

export function useContent(): SiteContent {
  return useContext(ContentContext)
}
