import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { restoredScroll } from '../lib/scroll.ts'

export function useScrollToHash(ready = true): void {
  const { pathname, hash, key, state } = useLocation()
  const type = useNavigationType()
  const visited = useRef(false)

  useEffect(() => {
    if (!ready) return
    const restore = type === 'PUSH' ? restoredScroll(state) : null
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = visited.current && !reduced ? 'smooth' : 'auto'
    visited.current = true

    if (restore !== null) {
      window.scrollTo({ top: restore, behavior: 'auto' })
      return
    }
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null
    if (target) target.scrollIntoView({ behavior })
    else window.scrollTo({ top: 0, behavior })
  }, [ready, pathname, hash, key, state, type])
}
