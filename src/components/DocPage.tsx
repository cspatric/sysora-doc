import { useEffect, useMemo } from 'react'
import type { NavItem } from '../content/nav'
import { OVERVIEW_SOURCE } from '../content/overview'
import { site } from '../content/site'
import { useMarkdown } from '../hooks/useMarkdown'
import { usePageSeo } from '../hooks/usePageSeo'
import { useScrollToHash } from '../hooks/useScrollToHash'
import { DEFAULT_LOCALE } from '../i18n/locales'
import { useLocale } from '../i18n/useLocale'
import { extractHeadings } from '../lib/markdown.ts'
import { docSeo, docTitle } from '../lib/seo.ts'
import { stripStatusCallout } from '../lib/statusCallout.ts'
import { Icon } from './Icon'
import { Markdown } from './Markdown'
import { PageNav } from './PageNav'
import { Toc } from './Toc'

export function DocPage({ page }: { page: NavItem }) {
  const { locale, messages, labelOf } = useLocale()
  const state = useMarkdown(page.source, locale)
  const isOverview = page.source === OVERVIEW_SOURCE
  const raw = state.status === 'ready' ? state.text : null
  const translated = state.status === 'ready' && state.translated

  const text = useMemo(() => (raw !== null && isOverview ? stripStatusCallout(raw) : raw), [raw, isOverview])
  const headings = useMemo(() => (text ? extractHeadings(text, 2, 3) : []), [text])
  const title = labelOf(page)
  const seo = useMemo(
    () => (text === null ? null : docSeo(locale, page.path, title, text, messages)),
    [text, locale, page.path, title, messages],
  )

  useEffect(() => {
    document.title = docTitle(title)
  }, [title])
  usePageSeo(seo)

  const ready = text !== null
  useScrollToHash(ready)

  const showNotice = ready && locale !== DEFAULT_LOCALE && !translated

  return (
    <>
      <main className="content" id="content">
        <article className="doc">
          {!translated && (
            <a
              className="edit-link"
              href={`${site.repository}/edit/${site.branch}/${page.source}`}
              target="_blank"
              rel="noreferrer noopener"
              title={messages.editPage}
              aria-label={messages.editPage}
            >
              <Icon name="edit" size={18} />
            </a>
          )}
          {showNotice && (
            <p className="notice" role="note">
              {messages.untranslated}
            </p>
          )}
          {state.status === 'loading' && <p className="doc-status">{messages.loading}</p>}
          {state.status === 'failed' && <p className="doc-status">{messages.loadFailed}</p>}
          {text !== null && <Markdown source={page.source} text={text} />}
        </article>
        <PageNav page={page} />
      </main>
      <Toc headings={headings} />
    </>
  )
}
