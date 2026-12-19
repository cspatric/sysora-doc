import { useEffect, useMemo, useState } from 'react'
import { createStarCounter, parseRepository, type StarFetcher, type StarStore } from '../lib/stars'

function browserStore(): StarStore | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const fetcher: StarFetcher = (url, init) => fetch(url, init)

let counter: ReturnType<typeof createStarCounter> | null = null

function sharedCounter(): ReturnType<typeof createStarCounter> {
  counter ??= createStarCounter({ fetcher, store: browserStore(), now: Date.now })
  return counter
}

export function useStars(repositoryUrl: string): number | null {
  const repository = useMemo(() => parseRepository(repositoryUrl), [repositoryUrl])
  const [count, setCount] = useState<number | null>(() => (repository ? sharedCounter().cached(repository) : null))

  useEffect(() => {
    if (!repository) return
    let active = true
    const update = () => {
      void sharedCounter()
        .refresh(repository)
        .then((value) => {
          if (active && value !== null) setCount(value)
        })
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') update()
    }
    update()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', update)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', update)
    }
  }, [repository])

  return count
}
