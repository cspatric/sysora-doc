import type { Point } from '../lib/geometry.ts'
import { readPalette, type Palette } from './palette.ts'

export interface Summary {
  round: number
  pods: number
  flagged: number
}

export interface Host {
  stage: HTMLElement
  readout: HTMLElement
  format: (summary: Summary) => string
}

export interface Timing {
  start: number
  still: number
}

export interface Paint {
  time: number
  pointer: Point | null
  palette: Palette
}

export interface Renderer {
  resize: (width: number, height: number, ratio: number) => void
  paint: (input: Paint) => Summary
  invalidate: () => void
  dispose: () => void
}

const MAX_STEP = 0.1

export function drive(host: Host, renderer: Renderer, timing: Timing): () => void {
  const { stage, readout, format } = host
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  let palette: Palette = readPalette(stage)
  let clock = reducedMotion.matches ? timing.still : timing.start
  let pointer: Point | null = null
  let ready = false
  let onscreen = false
  let frame = 0
  let last = 0
  let caption = ''

  const paint = () => {
    if (!ready) return
    const text = format(renderer.paint({ time: clock, pointer, palette }))
    if (text === caption) return
    caption = text
    readout.textContent = text
  }

  const repaint = () => {
    if (frame === 0) paint()
  }

  const resize = () => {
    const rect = stage.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    renderer.resize(rect.width, rect.height, Math.min(window.devicePixelRatio || 1, 2))
    ready = true
    paint()
  }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    clock += Math.min((now - last) / 1000, MAX_STEP)
    last = now
    paint()
  }

  const sync = () => {
    const run = onscreen && !document.hidden && !reducedMotion.matches
    if (run && frame === 0) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    } else if (!run && frame !== 0) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }

  const pointerAt = (event: PointerEvent) => {
    const rect = stage.getBoundingClientRect()
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
    repaint()
  }
  const pointerAway = () => {
    pointer = null
    repaint()
  }

  const resizeObserver = new ResizeObserver(resize)
  const intersection = new IntersectionObserver((entries) => {
    onscreen = entries.some((entry) => entry.isIntersecting)
    sync()
  })
  const themeObserver = new MutationObserver(() => {
    palette = readPalette(stage)
    renderer.invalidate()
    repaint()
  })
  const motionChanged = () => {
    if (reducedMotion.matches) clock = timing.still
    renderer.invalidate()
    sync()
    repaint()
  }

  resizeObserver.observe(stage)
  intersection.observe(stage)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  reducedMotion.addEventListener('change', motionChanged)
  document.addEventListener('visibilitychange', sync)
  stage.addEventListener('pointermove', pointerAt)
  stage.addEventListener('pointerdown', pointerAt)
  stage.addEventListener('pointerleave', pointerAway)
  stage.addEventListener('pointerup', pointerAway)
  stage.addEventListener('pointercancel', pointerAway)

  resize()

  return () => {
    if (frame !== 0) cancelAnimationFrame(frame)
    resizeObserver.disconnect()
    intersection.disconnect()
    themeObserver.disconnect()
    reducedMotion.removeEventListener('change', motionChanged)
    document.removeEventListener('visibilitychange', sync)
    stage.removeEventListener('pointermove', pointerAt)
    stage.removeEventListener('pointerdown', pointerAt)
    stage.removeEventListener('pointerleave', pointerAway)
    stage.removeEventListener('pointerup', pointerAway)
    stage.removeEventListener('pointercancel', pointerAway)
    renderer.dispose()
  }
}
