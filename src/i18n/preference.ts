import { DEFAULT_LOCALE, detectLocale, isLocale, localizePath, splitLocale, type Locale } from './locales'

const STORAGE_KEY = 'sysora-docs-locale'

export function storedLocale(): Locale | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value !== null && isLocale(value) ? value : null
  } catch {
    return null
  }
}

export function rememberLocale(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    return
  }
}

export function preferredLocale(): Locale {
  return storedLocale() ?? detectLocale(navigator.languages ?? [navigator.language])
}

export function entryRedirect(location: Pick<Location, 'pathname' | 'search' | 'hash'>, base: string): string | null {
  const inside = base !== '' && location.pathname.startsWith(base)
  const relative = inside ? location.pathname.slice(base.length) || '/' : location.pathname
  if (splitLocale(relative).locale !== DEFAULT_LOCALE) return null

  const preferred = preferredLocale()
  if (preferred === DEFAULT_LOCALE) return null
  return `${inside ? base : ''}${localizePath(`${relative}${location.search}${location.hash}`, preferred)}`
}
