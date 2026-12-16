import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadSearchIndex, peekSearchIndex } from '../content/searchIndex'
import { useLocale } from '../i18n/useLocale'
import { excerpt, runSearch, type SearchHit, type SearchIndex } from '../lib/search.ts'
import { Icon } from './Icon'

interface SearchDialogProps {
  onClose: () => void
}

export function SearchDialog({ onClose }: SearchDialogProps) {
  const navigate = useNavigate()
  const { locale, messages, localize } = useLocale()
  const [loaded, setLoaded] = useState<{ locale: string; index: SearchIndex } | null>(() => {
    const cached = peekSearchIndex(locale)
    return cached ? { locale, index: cached } : null
  })
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const index = loaded && loaded.locale === locale ? loaded.index : null

  useEffect(() => {
    if (index) return
    let cancelled = false
    loadSearchIndex(locale).then((built) => {
      if (!cancelled) setLoaded({ locale, index: built })
    })
    return () => {
      cancelled = true
    }
  }, [index, locale])

  useEffect(() => {
    inputRef.current?.focus()
    document.body.classList.add('is-locked')
    return () => document.body.classList.remove('is-locked')
  }, [])

  useEffect(() => {
    listRef.current?.children[cursor]?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const hits = useMemo(() => (index ? runSearch(index, query) : []), [index, query])

  const open = (hit: SearchHit) => {
    navigate(localize(hit.anchor ? `${hit.path}#${hit.anchor}` : hit.path))
    onClose()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setCursor((current) => Math.min(current + 1, Math.max(hits.length - 1, 0)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setCursor((current) => Math.max(current - 1, 0))
    } else if (event.key === 'Enter') {
      const hit = hits[cursor]
      if (hit) {
        event.preventDefault()
        open(hit)
      }
    }
  }

  const status = !index
    ? messages.searchPreparing
    : query.trim().length < 2
      ? messages.searchHint
      : hits.length === 0
        ? messages.searchNone
        : messages.searchCount(hits.length)

  return (
    <div className="search-overlay" onMouseDown={onClose}>
      <div
        className="search-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={messages.searchPlaceholder}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="search-field">
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder={messages.searchPlaceholder}
            aria-label={messages.searchQuery}
            aria-controls="search-results"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value)
              setCursor(0)
            }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="icon-button" onClick={onClose} aria-label={messages.searchClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <p className="search-status" role="status">
          {status}
        </p>
        <ul id="search-results" className="search-results" role="listbox" ref={listRef}>
          {hits.map((hit, position) => (
            <li key={hit.id} role="option" aria-selected={position === cursor}>
              <button
                type="button"
                className={position === cursor ? 'search-hit is-active' : 'search-hit'}
                onClick={() => open(hit)}
                onMouseMove={() => setCursor(position)}
              >
                <span className="hit-page">{hit.page}</span>
                {hit.heading !== hit.page && <span className="hit-heading">{hit.heading}</span>}
                <span className="hit-excerpt">
                  {excerpt(hit.text, hit.terms).map((fragment, at) =>
                    fragment.hit ? <mark key={at}>{fragment.text}</mark> : <span key={at}>{fragment.text}</span>,
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="search-footer">
          <kbd>↑</kbd> <kbd>↓</kbd> {messages.keyMove}, <kbd>Enter</kbd> {messages.keyOpen}, <kbd>Esc</kbd> {messages.keyClose}
        </p>
      </div>
    </div>
  )
}
