import { useEffect, useRef } from 'react'
import { mountCrawler } from '../viz/crawlerStage'

export function SpiderCrawler() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const surface = canvas.current
    if (!surface) return undefined
    return mountCrawler(surface)
  }, [])

  return <canvas ref={canvas} className="crawler" aria-hidden="true" />
}
