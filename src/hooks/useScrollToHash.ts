import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { splitLocale } from '../i18n/locales'

interface Visit {
  pathname: string
  route: string
}

export function useScrollToHash(ready = true): void {
  const { pathname, hash, key } = useLocation()
  const last = useRef<Visit | null>(null)

  useEffect(() => {
    if (!ready) return
    const route = `${splitLocale(pathname).path}${hash}`
    const previous = last.current
    last.current = { pathname, route }
    if (previous && previous.pathname !== pathname && previous.route === route) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = previous && !reduced ? 'smooth' : 'auto'
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (target) target.scrollIntoView({ behavior })
    else window.scrollTo({ top: 0, behavior })
  }, [ready, pathname, hash, key])
}
