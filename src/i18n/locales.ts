export const LOCALES = ['en', 'pt', 'es'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'en'

export const LOCALE_CODES: Record<Locale, string> = { en: 'EN', pt: 'PT', es: 'ES' }
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', pt: 'Português', es: 'Español' }
export const HTML_LANG: Record<Locale, string> = { en: 'en', pt: 'pt-BR', es: 'es' }

const PREFIXED = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE)
const PREFIX = new RegExp(`^/(${PREFIXED.join('|')})(?=/|$)`)

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value)
}

export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const match = PREFIX.exec(pathname)
  if (!match) return { locale: DEFAULT_LOCALE, path: pathname }
  const rest = pathname.slice(match[0].length)
  return { locale: match[1] as Locale, path: rest === '' ? '/' : rest }
}

export function localizePath(target: string, locale: Locale): string {
  const cut = target.search(/[?#]/)
  const pathname = cut === -1 ? target : target.slice(0, cut)
  const suffix = cut === -1 ? '' : target.slice(cut)
  const { path } = splitLocale(pathname)
  if (locale === DEFAULT_LOCALE) return `${path}${suffix}`
  return `${path === '/' ? `/${locale}` : `/${locale}${path}`}${suffix}`
}

export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0] ?? ''
    if (isLocale(base)) return base
  }
  return DEFAULT_LOCALE
}
