import { GONE, advanceCrawler, isGone, spawnCrawler, type Crawler, type Stimulus } from '../lib/crawler.ts'
import { CYCLE_LENGTH, gait } from '../lib/spider.ts'
import { readPalette, withAlpha, type Palette } from './palette.ts'
import { drawSpiderSprite } from './spiderSprite.ts'

export const BODY_PX = 15
export const STAGE_PX = 56
const PX_PER_UNIT = BODY_PX / CYCLE_LENGTH
const MAX_STEP = 0.05
const SCROLL_MEMORY = 0.12
const MAX_SCROLL_SPEED = 8000
const POINTER_LIFE = 1500
const LIMB_WIDTH = 1.2

export interface CrawlerOptions {
  suppressed: () => boolean
}

export function mountCrawler(canvas: HTMLCanvasElement, options: CrawlerOptions): () => void {
  const context = canvas.getContext('2d')
  if (!context) return () => undefined
  const ctx = context
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(STAGE_PX * ratio)
  canvas.height = Math.round(STAGE_PX * ratio)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

  let palette: Palette = readPalette(document.documentElement)
  const themeObserver = new MutationObserver(() => {
    palette = readPalette(document.documentElement)
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  let state: Crawler | null = null
  let frame = 0
  let last = 0
  let knownY = window.scrollY
  let lastY = knownY
  let speed = 0
  let pointer: { x: number; y: number; at: number } | null = null

  const draw = (current: Crawler) => {
    const { walker, presence } = current
    ctx.clearRect(0, 0, STAGE_PX, STAGE_PX)
    drawSpiderSprite(ctx, STAGE_PX / 2, STAGE_PX / 2, walker.heading, BODY_PX, gait(walker, current.clock), {
      limbs: withAlpha(palette.text, 0.85 * presence),
      body: withAlpha(palette.text, 0.9 * presence),
      head: withAlpha(palette.accent, presence),
      width: LIMB_WIDTH,
    })
    if (canvas.hidden) canvas.hidden = false
    const left = walker.x * PX_PER_UNIT - STAGE_PX / 2
    const top = walker.y * PX_PER_UNIT - STAGE_PX / 2
    canvas.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
  }

  const stop = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    last = 0
    speed = 0
    state = null
    canvas.hidden = true
  }

  const tick = (now: number) => {
    frame = 0
    const dt = last === 0 ? 1 / 60 : Math.min((now - last) / 1000, MAX_STEP)
    last = now

    const scrollY = window.scrollY
    const instant = Math.abs(scrollY - lastY) / dt
    lastY = scrollY
    speed += ((instant > MAX_SCROLL_SPEED ? 0 : instant) - speed) * (1 - Math.exp(-dt / SCROLL_MEMORY))

    const view = { width: window.innerWidth / PX_PER_UNIT, height: window.innerHeight / PX_PER_UNIT }
    const suppressed = options.suppressed()
    const stimulus: Stimulus = {
      scrollSpeed: speed / PX_PER_UNIT,
      pointer:
        pointer && now - pointer.at < POINTER_LIFE
          ? { x: pointer.x / PX_PER_UNIT, y: pointer.y / PX_PER_UNIT }
          : null,
      suppressed,
    }

    state = advanceCrawler(state ?? spawnCrawler(view, Math.random), stimulus, view, dt)
    if (isGone(state) || (suppressed && state.presence < GONE)) {
      stop()
      return
    }
    draw(state)
    frame = requestAnimationFrame(tick)
  }

  const onScroll = () => {
    if (!frame && !document.hidden && !reduced.matches) {
      lastY = knownY
      frame = requestAnimationFrame(tick)
    }
    knownY = window.scrollY
  }

  const onPointer = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY, at: performance.now() }
  }

  const onVisibility = () => {
    if (document.hidden) stop()
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pointermove', onPointer)
    document.removeEventListener('visibilitychange', onVisibility)
    themeObserver.disconnect()
    stop()
  }
}
