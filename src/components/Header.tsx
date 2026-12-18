import { Link, NavLink } from 'react-router-dom'
import { pageBySource } from '../content/nav'
import { site } from '../content/site'
import { useScrolled } from '../hooks/useScrolled'
import { useTheme } from '../hooks/useTheme'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Logo } from './Logo'

interface HeaderProps {
  autoHide: boolean
  onOpenMenu: () => void
  onOpenSearch: () => void
}

const TOP_LINKS = ['README.md', 'docs/cli.md', 'docs/roadmap.md']
const REVEAL_AFTER_PX = 64

export function Header({ autoHide, onOpenMenu, onOpenSearch }: HeaderProps) {
  const { theme, toggle } = useTheme()
  const { messages, localize, labelOf } = useLocale()
  const scrolled = useScrolled(REVEAL_AFTER_PX)
  const themeLabel = theme === 'dark' ? messages.lightMode : messages.darkMode

  return (
    <header className={`header${autoHide && !scrolled ? ' is-hidden' : ''}`}>
      <div className="header-inner">
        <button type="button" className="icon-button menu-button" onClick={onOpenMenu} aria-label={messages.openNavigation}>
          <Icon name="menu" size={22} />
        </button>
        <Link to={localize('/')} className="brand" aria-label={messages.brandLabel}>
          <Logo size={30} />
          <span className="brand-name">
            sysora<span className="brand-suffix">.docs</span>
          </span>
        </Link>
        <div className="header-spacer" />
        <nav className="top-links" aria-label={messages.navPrimary}>
          {TOP_LINKS.map((source) => {
            const item = pageBySource.get(source)
            if (!item) return null
            return (
              <NavLink key={source} to={localize(item.path)} end className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
                {labelOf(item)}
              </NavLink>
            )
          })}
          <Link to={{ pathname: localize('/'), hash: 'connect' }}>MCP</Link>
        </nav>
        <button type="button" className="search-trigger" onClick={onOpenSearch} aria-label={messages.searchPlaceholder}>
          <Icon name="search" size={18} />
          <span className="search-trigger-label">{messages.searchButton}</span>
          <kbd>/</kbd>
        </button>
        <LanguageSwitcher />
        <button type="button" className="icon-button" onClick={toggle} aria-label={themeLabel} title={themeLabel}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
        </button>
        <a className="icon-button" href={site.repository} target="_blank" rel="noreferrer noopener" aria-label="GitHub" title="GitHub">
          <Icon name="github" size={22} />
        </a>
      </div>
    </header>
  )
}
