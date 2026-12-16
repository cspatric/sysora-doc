import { Link } from 'react-router-dom'
import { site } from '../content/site'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'

export function Hero() {
  const { messages, localize } = useLocale()

  return (
    <section className="hero" aria-labelledby="hero-title">
      <h1 id="hero-title">
        {messages.heroTitle} <span className="accent">{messages.heroAccent}</span>
      </h1>
      <ul className="hero-facts">
        {messages.heroFacts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      <p className="hero-lead">{messages.heroLead}</p>
      <ul className="badges">
        <li className="badge">
          <span>{messages.badgeVersion}</span>
          <strong>{site.version}</strong>
        </li>
        <li className="badge">
          <span>{messages.badgeLicense}</span>
          <strong>{site.license}</strong>
        </li>
        <li className="badge">
          <span>{messages.badgeLanguage}</span>
          <strong>Rust 1.88+</strong>
        </li>
        <li className="badge is-status">
          <span>{messages.badgeStatus}</span>
          <strong>{messages.badgeStatusValue}</strong>
        </li>
      </ul>
      <div className="hero-actions">
        <Link className="button is-primary" to={{ hash: 'quick-start' }}>
          {messages.quickStart}
        </Link>
        <Link className="button" to={localize('/cli')}>
          {messages.commandReference}
        </Link>
        <a className="button" href={site.repository} target="_blank" rel="noreferrer noopener">
          <Icon name="github" size={16} />
          {messages.source}
        </a>
      </div>
    </section>
  )
}
