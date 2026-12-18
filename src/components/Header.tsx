import { Link, NavLink } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { pageBySource } from '../content/nav'
import { useScrolled } from '../hooks/useScrolled'
import { useTheme } from '../hooks/useTheme'
import { useLocale } from '../i18n/useLocale'
import { GithubButton } from './GithubButton'
import { Icon } from './Icon'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Logo } from './Logo'

export type HeaderVariant = 'landing' | 'docs'

interface HeaderProps {
  variant: HeaderVariant
  onOpenMenu: () => void
  onOpenSearch: () => void
}

const PAGE_LINKS = ['docs/cli.md', 'docs/roadmap.md']
const SCROLLED_AFTER_PX = 8

export function Header({ variant, onOpenMenu, onOpenSearch }: HeaderProps) {
  const { theme, toggle } = useTheme()
  const { messages, localize, labelOf } = useLocale()
  const scrolled = useScrolled(SCROLLED_AFTER_PX)
  const themeLabel = theme === 'dark' ? messages.lightMode : messages.darkMode
  const inDocs = variant === 'docs'
  const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'is-active' : undefined)

  return (
    <header className={`header${scrolled ? ' is-scrolled' : ''}${inDocs ? ' is-docs' : ''}`}>
      <div className="header-inner">
        {inDocs && (
          <button type="button" className="icon-button menu-button" onClick={onOpenMenu} aria-label={messages.openNavigation}>
            <Icon name="menu" size={22} />
          </button>
        )}
        <Link to={localize('/')} className="brand" aria-label={inDocs ? messages.brandLabel : messages.brandHome}>
          <Logo size={30} />
          <span className="brand-name">
            sysora{inDocs && <span className="brand-suffix">.docs</span>}
          </span>
        </Link>
        <div className="header-spacer" />
        <nav className="top-links" aria-label={messages.navPrimary}>
          <NavLink to={localize(DOCS_ROOT)} end className={linkClass}>
            {messages.navDocs}
          </NavLink>
          {PAGE_LINKS.map((source) => {
            const item = pageBySource.get(source)
            if (!item) return null
            return (
              <NavLink key={source} to={localize(item.path)} end className={linkClass}>
                {labelOf(item)}
              </NavLink>
            )
          })}
          <Link to={{ pathname: localize('/'), hash: 'connect' }}>MCP</Link>
        </nav>
        {inDocs && (
          <button type="button" className="search-trigger" onClick={onOpenSearch} aria-label={messages.searchPlaceholder}>
            <Icon name="search" size={18} />
            <span className="search-trigger-label">{messages.searchButton}</span>
            <kbd>/</kbd>
          </button>
        )}
        <GithubButton />
        <LanguageSwitcher />
        <button type="button" className="icon-button" onClick={toggle} aria-label={themeLabel} title={themeLabel}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
        </button>
      </div>
    </header>
  )
}
