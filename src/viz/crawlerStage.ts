import { advanceCrawler, createCrawler, sizeOf, strike, type Crawler } from '../lib/crawler.ts'
import { CYCLE_LENGTH, gait } from '../lib/spider.ts'
import { knockout } from './actors.ts'
import { readPalette, withAlpha, type Palette } from './palette.ts'
import { drawSpiderSprite } from './spiderSprite.ts'

export const BODY_PX = 15
export const STAGE_PX = 56
const PX_PER_UNIT = BODY_PX / CYCLE_LENGTH
const MAX_STEP = 0.05
const SCROLL_MEMORY = 0.12
const MAX_SCROLL_SPEED = 8000
const LIMB_WIDTH = 1.2
const HALO = 1.3
const PARKED = 'translate3d(-200px, -200px, 0)'

export function mountCrawler(canvas: HTMLCanvasElement): () => void {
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

  let state: Crawler = createCrawler(Math.random)
  let parked = true
  let frame = 0
  let last = 0
  let lastY = window.scrollY
  let scrollSpeed = 0

  const render = (current: Crawler) => {
    if (current.phase === 'away') {
      if (!parked) {
        canvas.style.transform = PARKED
        canvas.dataset.phase = current.phase
        parked = true
      }
      return
    }
    const { walker } = current
    const size = BODY_PX * sizeOf(current)
    const centre = { x: STAGE_PX / 2, y: STAGE_PX / 2 }
    ctx.clearRect(0, 0, STAGE_PX, STAGE_PX)
    knockout(ctx, centre, size * HALO, palette)
    drawSpiderSprite(ctx, centre.x, centre.y, walker.heading, size, gait(walker, current.clock), {
      limbs: withAlpha(palette.text, 0.85),
      body: withAlpha(palette.text, 0.9),
      head: palette.accent,
      width: LIMB_WIDTH,
    })
    if (canvas.dataset.phase !== current.phase) canvas.dataset.phase = current.phase
    const left = walker.x * PX_PER_UNIT - STAGE_PX / 2
    const top = walker.y * PX_PER_UNIT - STAGE_PX / 2
    canvas.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
    parked = false
  }

  const tick = (now: number) => {
    frame = 0
    const dt = last === 0 ? 1 / 60 : Math.min((now - last) / 1000, MAX_STEP)
    last = now

    const scrollY = window.scrollY
    const instant = Math.abs(scrollY - lastY) / dt
    lastY = scrollY
    scrollSpeed += ((instant > MAX_SCROLL_SPEED ? 0 : instant) - scrollSpeed) * (1 - Math.exp(-dt / SCROLL_MEMORY))

    const view = { width: window.innerWidth / PX_PER_UNIT, height: window.innerHeight / PX_PER_UNIT }
    state = advanceCrawler(state, { scrollSpeed: scrollSpeed / PX_PER_UNIT }, view, dt, Math.random)
    render(state)
    frame = requestAnimationFrame(tick)
  }

  const halt = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }

  const sync = () => {
    halt()
    if (reduced.matches || document.hidden) return
    last = 0
    lastY = window.scrollY
    scrollSpeed = 0
    frame = requestAnimationFrame(tick)
  }

  const onPointerDown = (event: PointerEvent) => {
    if (state.phase !== 'walking') return
    event.preventDefault()
    event.stopPropagation()
    state = strike(state, Math.random)
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', sync)
  sync()

  return () => {
    halt()
    canvas.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('visibilitychange', sync)
    reduced.removeEventListener('change', sync)
    themeObserver.disconnect()
    canvas.style.transform = PARKED
  }
}
