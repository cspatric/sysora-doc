import { dashboardLogos } from '../config/dashboards'
import { useReveal } from '../hooks/useReveal'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'
import { Lead } from './Lead'
import { Logo } from './Logo'
import { TwoTone } from './TwoTone'

const FLEET = 6
const EVIDENCE_PACKETS = 3

function Fleet() {
  const { messages } = useLocale()
  const figure = messages.pitch.future.figure
  return (
    <figure className="fleet reveal-item" style={{ '--i': 1 }} role="img" aria-label={figure.aria}>
      <div className="fleet-side">
        <div className="fleet-agents" aria-hidden="true">
          {Array.from({ length: FLEET }, (_, index) => (
            <span key={index} className="fleet-spider" style={{ '--i': index }}>
              <Logo size={30} />
            </span>
          ))}
        </div>
        <p className="fleet-name">{figure.observers}</p>
        <p className="fleet-state">{figure.built}</p>
      </div>

      <div className="fleet-lanes" aria-hidden="true">
        <div className="lane is-evidence">
          <span className="lane-label">{figure.evidence}</span>
          <span className="lane-track">
            <i className="rail" />
            {Array.from({ length: EVIDENCE_PACKETS }, (_, index) => (
              <i key={index} className="packet" style={{ '--i': index }} />
            ))}
          </span>
        </div>
        <div className="lane is-fix">
          <span className="lane-label">
            {figure.fix} · {figure.approve}
          </span>
          <span className="lane-track">
            <i className="rail" />
            <span className="lane-gate">
              <Icon name="check" size={16} />
            </span>
            <i className="rail" />
            <i className="packet" />
          </span>
        </div>
      </div>

      <div className="fleet-side">
        <span className="fleet-big" aria-hidden="true">
          <svg className="fleet-orbit" viewBox="0 0 100 100" focusable="false">
            <circle className="ring" cx="50" cy="50" r="48" />
            <circle className="dot" cx="50" cy="2" r="2.4" />
          </svg>
          <span className="fleet-core">
            <Logo size={120} />
          </span>
        </span>
        <p className="fleet-name">{figure.agent}</p>
        <p className="fleet-state">{figure.planned}</p>
      </div>
    </figure>
  )
}

function Dashboards() {
  const { messages } = useLocale()
  const dashboards = messages.pitch.future.dashboards
  return (
    <div className="dashboards reveal-item" style={{ '--i': 5 }}>
      <div className="dashboards-copy">
        <h3>
          <TwoTone text={dashboards.title} />
        </h3>
        <p>{dashboards.text}</p>
      </div>
      <ul className="dashboard-logos">
        {dashboardLogos.map((logo) => (
          <li key={logo.name}>
            <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true" focusable="false">
              <path d={logo.path} />
            </svg>
            <span>{logo.name}</span>
            {logo.planned && <em>{dashboards.planned}</em>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function FutureAgent() {
  const { messages } = useLocale()
  const reveal = useReveal<HTMLElement>()
  const future = messages.pitch.future
  return (
    <section ref={reveal} className="pitch pitch-future reveal" aria-labelledby="pitch-future">
      <header className="pitch-head reveal-item">
        <p className="pitch-kicker">{future.kicker}</p>
        <h2 id="pitch-future">
          <TwoTone text={future.title} />
        </h2>
        <Lead text={future.lead} className="pitch-lead" />
      </header>
      <Fleet />
      <ul className="benefits">
        {future.benefits.map((benefit, index) => (
          <li key={benefit.title} className="benefit reveal-item" style={{ '--i': index + 2 }}>
            <span className="benefit-state">{benefit.state}</span>
            <h3>{benefit.title}</h3>
            <p>{benefit.text}</p>
          </li>
        ))}
      </ul>
      <Dashboards />
    </section>
  )
}
