import { useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import type { NavItem, NavSection } from '../content/nav'
import { localizePath, splitLocale, type Locale } from './locales'
import { MESSAGES, type Messages } from './messages'

export interface LocaleState {
  locale: Locale
  path: string
  messages: Messages
  localize: (target: string) => string
  labelOf: (item: NavItem) => string
  sectionOf: (section: NavSection) => string
}

export function useLocale(): LocaleState {
  const { pathname } = useLocation()
  const { locale, path } = splitLocale(pathname)
  const messages = MESSAGES[locale]

  const localize = useCallback((target: string) => localizePath(target, locale), [locale])
  const labelOf = useCallback((item: NavItem) => messages.pages[item.source] ?? item.label, [messages])
  const sectionOf = useCallback((section: NavSection) => messages.sections[section.title] ?? section.title, [messages])

  return { locale, path, messages, localize, labelOf, sectionOf }
}
