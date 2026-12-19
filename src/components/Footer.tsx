import { Link } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { pageBySource } from '../content/nav'
import { site } from '../content/site'
import { useStars } from '../hooks/useStars'
import { useLocale } from '../i18n/useLocale'
import { formatCount } from '../lib/stars'
import { Icon } from './Icon'
import { Logo } from './Logo'

const DOCUMENTATION = ['docs/cli.md', 'docs/configuration.md', 'docs/architecture.md', 'docs/models.md']
const PROJECT = ['docs/roadmap.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md']

export function Footer() {
  const { messages, localize, labelOf } = useLocale()
  const stars = useStars(site.repository)
  const footer = messages.footer

  const pageLinks = (sources: string[]) =>
    sources.map((source) => {
      const item = pageBySource.get(source)
      if (!item) return null
      return (
        <li key={source}>
          <Link to={localize(item.path)}>{labelOf(item)}</Link>
        </li>
      )
    })

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to={localize('/')} className="brand" aria-label={messages.brandHome}>
            <Logo size={28} />
            <span className="brand-name">sysora</span>
          </Link>
          <p>{footer.tagline}</p>
        </div>
        <nav className="footer-column" aria-label={footer.documentation}>
          <h2>{footer.documentation}</h2>
          <ul>
            <li>
              <Link to={localize(DOCS_ROOT)}>{messages.navDocs}</Link>
            </li>
            {pageLinks(DOCUMENTATION)}
          </ul>
        </nav>
        <nav className="footer-column" aria-label={footer.project}>
          <h2>{footer.project}</h2>
          <ul>{pageLinks(PROJECT)}</ul>
        </nav>
        <nav className="footer-column" aria-label={footer.community}>
          <h2>{footer.community}</h2>
          <ul>
            <li>
              <a href={site.repository} target="_blank" rel="noreferrer noopener" className="footer-github">
                GitHub
                {stars !== null && (
                  <span className="footer-stars">
                    <Icon name="star" size={13} />
                    {formatCount(stars)}
                  </span>
                )}
              </a>
            </li>
            <li>
              <a href={`${site.repository}/releases`} target="_blank" rel="noreferrer noopener">
                {footer.releases}
              </a>
            </li>
            <li>
              <a href={`${site.repository}/issues`} target="_blank" rel="noreferrer noopener">
                {footer.issues}
              </a>
            </li>
            <li>
              <Link to={{ pathname: localize('/'), hash: 'connect' }}>{footer.mcp}</Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="footer-legal">
        {footer.license} {site.license} · {site.version}
      </p>
    </footer>
  )
}
