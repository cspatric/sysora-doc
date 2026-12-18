import { useEffect, useRef } from 'react'
import { mountCrawler } from '../viz/crawlerStage'

const HERO_SHARE = 0.6

export function SpiderCrawler({ onHero }: { onHero: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const hero = useRef(onHero)

  useEffect(() => {
    hero.current = onHero
  }, [onHero])

  useEffect(() => {
    const surface = canvas.current
    if (!surface) return undefined
    return mountCrawler(surface, {
      suppressed: () => hero.current && window.scrollY < window.innerHeight * HERO_SHARE,
    })
  }, [])

  return <canvas ref={canvas} className="crawler" aria-hidden="true" hidden />
}
