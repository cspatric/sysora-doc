import { Link } from 'react-router-dom'
import { neighbours, type NavItem } from '../content/nav'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'

export function PageNav({ page }: { page: NavItem }) {
  const { messages, localize, labelOf } = useLocale()
  const { previous, next } = neighbours(page)
  if (!previous && !next) return null

  return (
    <nav className="page-nav" aria-label={`${messages.previous} / ${messages.next}`}>
      {previous ? (
        <Link className="page-nav-link is-previous" to={localize(previous.path)} rel="prev">
          <Icon name="back" size={20} />
          <span>
            <small>{messages.previous}</small>
            <strong>{labelOf(previous)}</strong>
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link className="page-nav-link is-next" to={localize(next.path)} rel="next">
          <span>
            <small>{messages.next}</small>
            <strong>{labelOf(next)}</strong>
          </span>
          <Icon name="forward" size={20} />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}
