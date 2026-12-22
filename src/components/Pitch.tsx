import { Link } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { pageBySource } from '../content/nav'
import { facts } from '../config/facts'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'
import { Lead } from './Lead'
import { SetupPrompt } from './SetupPrompt'
import { SignalChart } from './SignalChart'

export function Proof() {
  const { messages } = useLocale()
  const labels = messages.pitch.stats
  const items = [
    { value: String(facts.collectors), label: labels.collectors },
    { value: String(facts.metrics), label: labels.metrics },
    { value: String(facts.rules), label: labels.rules },
    { value: `${facts.modelPackKiB} KiB`, label: labels.models },
    { value: `${facts.residentMiB} MiB`, label: labels.memory },
  ]
  return (
    <section className="pitch proof" aria-label={messages.pitch.how.title}>
      <dl className="proof-list">
        {items.map((item) => (
          <div key={item.label} className="proof-item">
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function HowItWorks() {
  const { messages } = useLocale()
  const how = messages.pitch.how
  return (
    <section className="pitch" aria-labelledby="pitch-how">
      <header className="pitch-head">
        <h2 id="pitch-how">{how.title}</h2>
        <Lead text={how.lead} className="pitch-lead" />
      </header>
      <ol className="steps">
        {how.steps.map((step, index) => (
          <li key={step.title} className="step">
            <span className="step-number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function SmallModels() {
  const { messages } = useLocale()
  const signal = messages.pitch.signal
  return (
    <section className="pitch pitch-signal" aria-labelledby="pitch-signal">
      <div className="pitch-signal-copy">
        <h2 id="pitch-signal">{signal.title}</h2>
        <Lead text={signal.lead} className="pitch-lead" />
        <h3 className="pitch-subtitle">{signal.modelsTitle}</h3>
        <ul className="model-list">
          {signal.models.map((model) => (
            <li key={model.title}>
              <code>{model.title}</code>
              <span>{model.text}</span>
            </li>
          ))}
        </ul>
        <p className="pitch-caveat">{signal.caveat}</p>
      </div>
      <SignalChart />
    </section>
  )
}

export function Principles() {
  const { messages } = useLocale()
  const principles = messages.pitch.principles
  return (
    <section className="pitch" aria-labelledby="pitch-principles">
      <header className="pitch-head">
        <h2 id="pitch-principles">{principles.title}</h2>
      </header>
      <ul className="principles">
        {principles.items.map((item) => (
          <li key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Roadmap() {
  const { messages, localize } = useLocale()
  const roadmap = messages.pitch.roadmap
  const page = pageBySource.get('docs/roadmap.md')
  return (
    <section className="pitch" aria-labelledby="pitch-roadmap">
      <header className="pitch-head">
        <h2 id="pitch-roadmap">{roadmap.title}</h2>
        <p className="pitch-lead">{roadmap.lead}</p>
      </header>
      <div className="roadmap">
        <div>
          <h3>{roadmap.built}</h3>
          <ul className="roadmap-list is-built">
            {roadmap.builtItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>{roadmap.planned}</h3>
          <ul className="roadmap-list is-planned">
            {roadmap.plannedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
      <Link className="pitch-link" to={localize(page?.path ?? DOCS_ROOT)}>
        {roadmap.link}
        <Icon name="forward" size={16} />
      </Link>
    </section>
  )
}

export function FinalCall() {
  const { messages, localize } = useLocale()
  return (
    <section className="pitch pitch-cta" aria-labelledby="pitch-cta">
      <h2 id="pitch-cta">{messages.pitch.cta.title}</h2>
      <Lead text={messages.pitch.cta.lead} className="pitch-lead" />
      <SetupPrompt up />
      <div className="hero-actions">
        <Link className="button is-primary" to={{ pathname: localize(DOCS_ROOT), hash: 'quick-start' }}>
          {messages.getStarted}
          <Icon name="forward" size={16} />
        </Link>
        <Link className="button" to={localize(DOCS_ROOT)}>
          {messages.readDocs}
        </Link>
      </div>
    </section>
  )
}
