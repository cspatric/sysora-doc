import { Link } from 'react-router-dom'
import { site } from '../content/site'
import { useLocale } from '../i18n/useLocale'
import { Connect } from './Connect'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { MicroAgents } from './MicroAgents'
import { VideoSection } from './VideoSection'

export function Landing() {
  const { messages, localize } = useLocale()

  return (
    <>
      <section className="landing" aria-labelledby="landing-title">
        <div className="landing-backdrop" aria-hidden="true" />
        <div className="landing-hero">
          <div className="landing-brand">
            <Logo size={34} />
            <span>
              sysora<small>.docs</small>
            </span>
          </div>

          <div className="landing-copy">
            <Link className="landing-announce chip" to={{ hash: 'connect' }}>
              <span className="landing-announce-tag">{messages.landingAnnounceTag}</span>
              {messages.landingAnnounce}
              <Icon name="forward" size={14} />
            </Link>
            <h1 id="landing-title" className="landing-title">
              {messages.heroTitle} <span className="accent">{messages.heroAccent}</span>
            </h1>
            <p className="landing-lead">{messages.heroLead}</p>
            <ul className="landing-facts">
              {messages.heroFacts.map((fact) => (
                <li className="chip" key={fact}>
                  {fact}
                </li>
              ))}
            </ul>
            <div className="landing-actions">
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
            <ul className="landing-badges">
              <li className="chip">
                <span>{messages.badgeVersion}</span>
                <strong>{site.version}</strong>
              </li>
              <li className="chip">
                <span>{messages.badgeLicense}</span>
                <strong>{site.license}</strong>
              </li>
              <li className="chip">
                <span>{messages.badgeLanguage}</span>
                <strong>Rust 1.88+</strong>
              </li>
              <li className="chip is-status">
                <span>{messages.badgeStatus}</span>
                <strong>{messages.badgeStatusValue}</strong>
              </li>
            </ul>
          </div>

          <div className="landing-visual">
            <MicroAgents />
          </div>
        </div>

        <Link className="scroll-cue chip" to={{ hash: 'documentation' }}>
          {messages.docsCue}
          <Icon name="chevron" size={18} />
        </Link>
      </section>

      <div className="landing-showcase">
        <VideoSection />
        <Connect />
      </div>

      <div className="docs-start" id="documentation">
        <span className="docs-start-label chip">{messages.docsCue}</span>
      </div>
    </>
  )
}
