import { useLocation, useNavigate } from 'react-router-dom'
import { LOCALES, LOCALE_CODES, LOCALE_NAMES, localizePath, type Locale } from '../i18n/locales'
import { rememberLocale } from '../i18n/preference'
import { useLocale } from '../i18n/useLocale'
import { scrollRestore } from '../lib/scroll.ts'

export function LanguageSwitcher() {
  const { locale, messages } = useLocale()
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()

  const choose = (target: Locale) => {
    rememberLocale(target)
    if (target !== locale) navigate(localizePath(`${pathname}${search}${hash}`, target), { state: scrollRestore(window.scrollY) })
  }

  return (
    <div className="language-switcher" role="group" aria-label={messages.language}>
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code === 'pt' ? 'pt-BR' : code}
          className={code === locale ? 'is-active' : undefined}
          aria-pressed={code === locale}
          aria-label={LOCALE_NAMES[code]}
          title={LOCALE_NAMES[code]}
          onClick={() => choose(code)}
        >
          {LOCALE_CODES[code]}
        </button>
      ))}
    </div>
  )
}
