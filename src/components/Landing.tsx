import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { site } from '../content/site'
import { usePageSeo } from '../hooks/usePageSeo'
import { useScrollToHash } from '../hooks/useScrollToHash'
import { useLocale } from '../i18n/useLocale'
import { landingSeo } from '../lib/seo.ts'
import { Connect } from './Connect'
import { FutureAgent } from './FutureAgent'
import { Icon } from './Icon'
import { Lead } from './Lead'
import { FinalCall, HowItWorks, Principles, Proof, SmallModels } from './Pitch'
import { SetupPrompt } from './SetupPrompt'
import { VectorSpace } from './VectorSpace'
import { VideoSection } from './VideoSection'

export function Landing() {
  const { locale, messages, localize } = useLocale()
  const seo = useMemo(() => landingSeo(locale, messages), [locale, messages])
  useScrollToHash()
  usePageSeo(seo)

  return (
    <main id="content" className="landing">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title" className="hero-title">
            {messages.heroTitle} <span className="accent">{messages.heroAccent}</span>
          </h1>
          <Lead text={messages.heroLead} className="hero-lead" />
          <SetupPrompt />
          <div className="hero-actions">
            <Link className="button is-primary" to={{ pathname: localize(DOCS_ROOT), hash: 'quick-start' }}>
              {messages.getStarted}
              <Icon name="forward" size={16} />
            </Link>
            <Link className="button" to={localize(DOCS_ROOT)}>
              {messages.readDocs}
            </Link>
          </div>
          <p className="hero-version">
            {messages.versionLabel} <strong>{site.version}</strong>
          </p>
        </div>
        <VectorSpace />
      </section>

      <div className="showcase">
        <VideoSection />
        <Connect />
      </div>

      <Proof />
      <HowItWorks />
      <SmallModels />
      <FutureAgent />
      <Principles />

      <FinalCall />
    </main>
  )
}
