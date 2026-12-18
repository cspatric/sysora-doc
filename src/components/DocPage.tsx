import { useEffect, useMemo, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import type { NavItem } from '../content/nav'
import { OVERVIEW_SOURCE } from '../content/overview'
import { site } from '../content/site'
import { useMarkdown } from '../hooks/useMarkdown'
import { DEFAULT_LOCALE } from '../i18n/locales'
import { useLocale } from '../i18n/useLocale'
import { extractHeadings } from '../lib/markdown.ts'
import { stripStatusCallout } from '../lib/statusCallout.ts'
import { Icon } from './Icon'
import { Markdown } from './Markdown'
import { PageNav } from './PageNav'
import { Toc } from './Toc'

export function DocPage({ page }: { page: NavItem }) {
  const { locale, messages, labelOf } = useLocale()
  const state = useMarkdown(page.source, locale)
  const { hash, key } = useLocation()
  const isOverview = page.source === OVERVIEW_SOURCE
  const raw = state.status === 'ready' ? state.text : null
  const translated = state.status === 'ready' && state.translated

  const text = useMemo(() => (raw !== null && isOverview ? stripStatusCallout(raw) : raw), [raw, isOverview])
  const headings = useMemo(() => (text ? extractHeadings(text, 2, 3) : []), [text])
  const title = labelOf(page)

  useEffect(() => {
    document.title = `${title} - Sysora`
  }, [title])

  const ready = text !== null
  const arrived = useRef(false)
  useEffect(() => {
    if (!ready) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = arrived.current && !reduced ? 'smooth' : 'auto'
    arrived.current = true
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (target) target.scrollIntoView({ behavior })
    else window.scrollTo({ top: 0, behavior })
  }, [ready, hash, key])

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
