import { useEffect, useRef, type RefObject } from 'react'
import { watchReveal } from '../lib/reveal.ts'

export function useReveal<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T | null>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    return watchReveal(node, typeof IntersectionObserver === 'undefined' ? undefined : IntersectionObserver)
  }, [])
  return ref
}
