import { DEFAULT_LOCALE, type Locale } from '../i18n/locales'

export interface LoadedDocument {
  text: string
  translated: boolean
}

const ORIGINALS = '../../content/'
const TRANSLATIONS = '../../translations/'

const originals = import.meta.glob<string>(['../../content/**/*.md', '!../../content/docs/adr/**'], {
  query: '?raw',
  import: 'default',
})
const translations = import.meta.glob<string>(['../../translations/**/*.md', '!../../translations/*/docs/adr/**'], {
  query: '?raw',
  import: 'default',
})

const cache = new Map<string, LoadedDocument>()

function cacheKey(source: string, locale: Locale): string {
  return `${locale}:${source}`
}

export function peekMarkdown(source: string, locale: Locale): LoadedDocument | undefined {
  return cache.get(cacheKey(source, locale))
}

export async function loadMarkdown(source: string, locale: Locale): Promise<LoadedDocument> {
  const key = cacheKey(source, locale)
  const cached = cache.get(key)
  if (cached) return cached

  const localized = locale === DEFAULT_LOCALE ? undefined : translations[`${TRANSLATIONS}${locale}/${source}`]
  const load = localized ?? originals[`${ORIGINALS}${source}`]
  if (!load) throw new Error(`No document was synced for ${source}`)

  const document: LoadedDocument = { text: await load(), translated: localized !== undefined }
  cache.set(key, document)
  return document
}
