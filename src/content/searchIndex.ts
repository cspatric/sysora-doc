import { MESSAGES } from '../i18n/messages'
import type { Locale } from '../i18n/locales'
import { buildRecords, createIndex, type SearchIndex } from '../lib/search.ts'
import { loadMarkdown } from './loader'
import { pages } from './nav'

const ready = new Map<Locale, SearchIndex>()
const pending = new Map<Locale, Promise<SearchIndex>>()

export function peekSearchIndex(locale: Locale): SearchIndex | null {
  return ready.get(locale) ?? null
}

export function loadSearchIndex(locale: Locale): Promise<SearchIndex> {
  const existing = pending.get(locale)
  if (existing) return existing

  const labels = MESSAGES[locale].pages
  const started = Promise.all(
    pages.map(async (page) => ({
      path: page.path,
      title: labels[page.source] ?? page.title,
      markdown: (await loadMarkdown(page.source, locale)).text,
    })),
  ).then((sources) => {
    const index = createIndex(buildRecords(sources))
    ready.set(locale, index)
    return index
  })
  pending.set(locale, started)
  return started
}
