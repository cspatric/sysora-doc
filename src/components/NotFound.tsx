import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { DOCS_ROOT } from '../content/navigation'
import { useLocale } from '../i18n/useLocale'

export function NotFound() {
  const { path, messages, localize } = useLocale()

  useEffect(() => {
    document.title = `${messages.notFoundTitle} - Sysora`
    window.scrollTo(0, 0)
  }, [messages.notFoundTitle])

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
