import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { usePageSeo } from '../hooks/usePageSeo'
import { useLocale } from '../i18n/useLocale'
import { notFoundSeo } from '../lib/seo.ts'

export function NotFound() {
  const { locale, path, messages, localize } = useLocale()
  const seo = useMemo(() => notFoundSeo(locale, messages), [locale, messages])
  usePageSeo(seo)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <>
      <main className="content" id="content">
        <article className="doc">
          <h1>{messages.notFoundTitle}</h1>
          <p>
            {messages.notFoundText} <code>{path}</code>
          </p>
          <p>
            <Link to={localize(DOCS_ROOT)}>{messages.notFoundHome}</Link> {messages.notFoundSearch}
          </p>
        </article>
      </main>
      <aside className="toc" aria-hidden="true" />
    </>
  )
}
