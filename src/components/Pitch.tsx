import { Link } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { facts } from '../config/facts'
import { useReveal } from '../hooks/useReveal'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'
import { Lead } from './Lead'
import { SetupPrompt } from './SetupPrompt'
import { SignalChart } from './SignalChart'

export function Proof() {
  const { messages } = useLocale()
  const reveal = useReveal<HTMLElement>()
  const labels = messages.pitch.stats
  const items = [
    { value: String(facts.collectors), label: labels.collectors },
    { value: String(facts.metrics), label: labels.metrics },
    { value: String(facts.rules), label: labels.rules },
    { value: `${facts.modelPackKiB} KiB`, label: labels.models },
    { value: `${facts.residentMiB} MiB`, label: labels.memory },
  ]
  return (
    <section ref={reveal} className="pitch proof reveal" aria-label={messages.pitch.how.title}>
      <dl className="proof-list">
        {items.map((item, index) => (
          <div key={item.label} className="proof-item reveal-item" style={{ '--i': index }}>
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
  const reveal = useReveal<HTMLElement>()
  const how = messages.pitch.how
  return (
    <section ref={reveal} className="pitch reveal" aria-labelledby="pitch-how">
      <header className="pitch-head reveal-item">
        <h2 id="pitch-how">{how.title}</h2>
        <Lead text={how.lead} className="pitch-lead" />
      </header>
      <ol className="steps">
        {how.steps.map((step, index) => (
          <li key={step.title} className="step reveal-item" style={{ '--i': index + 1 }}>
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
  const reveal = useReveal<HTMLElement>()
  const principles = messages.pitch.principles
  return (
    <section ref={reveal} className="pitch reveal" aria-labelledby="pitch-principles">
      <header className="pitch-head reveal-item">
        <h2 id="pitch-principles">{principles.title}</h2>
      </header>
      <ul className="principles">
        {principles.items.map((item, index) => (
          <li key={item.title} className="reveal-item" style={{ '--i': index + 1 }}>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function FinalCall() {
  const { messages, localize } = useLocale()
  const reveal = useReveal<HTMLElement>()
  return (
    <section ref={reveal} className="pitch pitch-cta reveal" aria-labelledby="pitch-cta">
      <h2 id="pitch-cta" className="reveal-item">
        {messages.pitch.cta.title}
      </h2>
      <Lead text={messages.pitch.cta.lead} className="pitch-lead reveal-item" style={{ '--i': 1 }} />
      <div className="cta-setup reveal-item" style={{ '--i': 2 }}>
        <SetupPrompt up />
      </div>
      <div className="hero-actions reveal-item" style={{ '--i': 3 }}>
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
