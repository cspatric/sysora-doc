import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { DocPage } from './components/DocPage'
import { Header } from './components/Header'
import { Landing } from './components/Landing'
import { Lights } from './components/Lights'
import { NotFound } from './components/NotFound'
import { SearchDialog } from './components/SearchDialog'
import { SpiderCrawler } from './components/SpiderCrawler'
import { Sidebar } from './components/Sidebar'
import { findPage, legacyPath } from './content/nav'
import { HTML_LANG } from './i18n/locales'
import { useLocale } from './i18n/useLocale'

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

export function App() {
  const { locale, path, messages, localize } = useLocale()
  const location = useLocation()
  const onLanding = path === '/'
  const page = onLanding ? undefined : findPage(path)
  const legacy = onLanding || page ? undefined : legacyPath(path)
  const [menuOpenedAt, setMenuOpenedAt] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale]
  }, [locale])

  useEffect(() => {
    if (onLanding) return
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      const slash = event.key === '/' && !isTyping(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey
      if (shortcut || slash) {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onLanding])

  if (legacy) return <Navigate to={`${localize(legacy)}${location.search}${location.hash}`} replace />

  return (
    <div className="app">
      <Lights />
      <SpiderCrawler />
      <a className="skip-link" href="#content">
        {messages.skipToContent}
      </a>
      <Header
        variant={onLanding ? 'landing' : 'docs'}
        onOpenMenu={() => setMenuOpenedAt(location.pathname)}
        onOpenSearch={() => setSearchOpen(true)}
      />
      {onLanding ? (
        <Landing />
      ) : (
        <div className="layout">
          <Sidebar open={menuOpenedAt === location.pathname} onClose={() => setMenuOpenedAt(null)} />
          {page ? <DocPage key={`${locale}:${page.source}`} page={page} /> : <NotFound />}
        </div>
      )}
      {searchOpen && !onLanding && <SearchDialog key={locale} onClose={() => setSearchOpen(false)} />}
    </div>
  )
}
