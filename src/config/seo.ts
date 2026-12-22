import type { Locale } from '../i18n/locales.ts'

export const DEFAULT_SITE_URL = 'https://sysora.lat/'

export const SITE_NAME = 'Sysora'

export const DESCRIPTION_LIMIT = 160

export const SOCIAL_IMAGE = {
  path: 'brand/social-preview.png',
  type: 'image/png',
  width: 1280,
  height: 640,
} as const

export const OPEN_GRAPH_LOCALES: Readonly<Record<Locale, string>> = {
  en: 'en_US',
  pt: 'pt_BR',
  es: 'es_LA',
}

export function normalizeSiteUrl(value: string | undefined): string {
  const raw = value?.trim()
  if (!raw) return DEFAULT_SITE_URL

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`VITE_SITE_URL is not a URL: ${raw}`)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`VITE_SITE_URL must start with https:// or http://: ${raw}`)
  }

  url.search = ''
  url.hash = ''
  if (!url.pathname.endsWith('/')) url.pathname = `${url.pathname}/`
  return url.href
}
