import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { DocPage } from './components/DocPage'
import { Header } from './components/Header'
import { Landing } from './components/Landing'
import { Lights } from './components/Lights'
import { NotFound } from './components/NotFound'
import { SearchDialog } from './components/SearchDialog'
import { SpiderCrawler } from './components/SpiderCrawler'
import { Sidebar } from './components/Sidebar'
import { HOME_SOURCE } from './content/home'
import { findPage } from './content/nav'
import { HTML_LANG } from './i18n/locales'
import { useLocale } from './i18n/useLocale'

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

export function App() {
  const { locale, path, messages } = useLocale()
  const location = useLocation()
  const page = findPage(path)
  const isHome = page?.source === HOME_SOURCE
  const [menuOpenedAt, setMenuOpenedAt] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale]
  }, [locale])

  useEffect(() => {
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
  }, [])

  return (
    <div className="app">
      <Lights />
      <SpiderCrawler onHero={isHome} />
      <a className="skip-link" href="#content">
        {messages.skipToContent}
      </a>
      <Header
        autoHide={isHome}
        onOpenMenu={() => setMenuOpenedAt(location.pathname)}
        onOpenSearch={() => setSearchOpen(true)}
      />
      {isHome && <Landing />}
      <div className={`layout${isHome ? ' is-home' : ''}`}>
        <Sidebar open={menuOpenedAt === location.pathname} onClose={() => setMenuOpenedAt(null)} />
        {page ? <DocPage key={`${locale}:${page.source}`} page={page} /> : <NotFound />}
      </div>
      {searchOpen && <SearchDialog key={locale} onClose={() => setSearchOpen(false)} />}
    </div>
  )
}
