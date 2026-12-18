import { ITERATIONS, buildFlow, sampleFlow, type Frame } from '../lib/flow.ts'
import type { Point } from '../lib/landscape.ts'
import { fitView, type Margins } from '../lib/view.ts'
import { drawAgents, drawScouts, drawTrails, type Labels, type Stage } from './actors.ts'
import { createFieldPainter, type FieldPainter } from './field.ts'
import { readPalette, type Palette } from './palette.ts'
import { drawProbe } from './probe.ts'
import { trackProgress } from './progress.ts'

export interface MapParts {
  canvas: HTMLCanvasElement
  stage: HTMLElement
  track: HTMLElement
  pin: HTMLElement
  readout: HTMLElement
  labels: Labels
}

interface Layout extends Stage {
  width: number
  height: number
  painter: FieldPainter
}

const SEED = 7
const SMOOTHING = 0.1
const SNAP = 0.0002
const REBUILD = 0.0005
const COMPACT_WIDTH = 480
const MAX_STEP = 0.1
const SETTLED = 1
const MARGINS: Margins = { left: 24, right: 24, top: 36, bottom: 34 }
const COMPACT_MARGINS: Margins = { left: 14, right: 14, top: 30, bottom: 30 }

export function mountMap(parts: MapParts): () => void {
  const { canvas, stage, track, pin, readout, labels } = parts
  const context = canvas.getContext('2d')
  const layer = document.createElement('canvas')
  const layerContext = layer.getContext('2d')
  if (!context || !layerContext) return () => undefined
  const ctx = context
  const layerCtx = layerContext

  const flow = buildFlow(SEED)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const origin = performance.now()

  let palette: Palette = readPalette(stage)
  let layout: Layout | null = null
  let target = reducedMotion.matches ? SETTLED : trackProgress(track, pin)
  let shown = target
  let builtAt = Number.NaN
  let fieldDirty = true
  let pointer: Point | null = null
  let onscreen = false
  let frame = 0
  let last = 0
  let caption = ''

  const writeCaption = (sample: Frame) => {
    const step = Math.round(sample.progress * ITERATIONS)
    const text = `${labels.step} ${String(step).padStart(3, '0')} · ⟨L⟩ ${sample.loss.toFixed(2)}`
    if (text === caption) return
    caption = text
    readout.textContent = text
  }

  const paint = (now: number) => {
    if (!layout) return
    const { width, height, painter } = layout
    const sample = sampleFlow(flow, shown)
    if (fieldDirty || Math.abs(shown - builtAt) > REBUILD) {
      painter.paint(layerCtx, sample.modes, sample.field, palette)
      builtAt = shown
      fieldDirty = false
    }
    const ambient = (now - origin) / 1000
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(layer, 0, 0, width, height)
    drawTrails(ctx, flow, sample, layout, palette)
    drawScouts(ctx, sample, layout, palette, ambient)
    drawAgents(ctx, sample, layout, palette, labels, ambient)
    if (pointer) drawProbe(ctx, pointer, sample, layout, palette)
    writeCaption(sample)
  }

  const repaint = () => {
    if (frame === 0) paint(performance.now())
  }

  const resize = () => {
    const rect = stage.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const compact = rect.width < COMPACT_WIDTH
    const rotated = rect.height > rect.width * 1.15
    canvas.width = Math.round(rect.width * ratio)
    canvas.height = Math.round(rect.height * ratio)
    layer.width = canvas.width
    layer.height = canvas.height
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    layerCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const view = fitView(rect.width, rect.height, compact ? COMPACT_MARGINS : MARGINS, rotated)
    layout = {
      width: rect.width,
      height: rect.height,
      compact,
      view,
      painter: createFieldPainter({ view, cell: compact ? 7 : 6, spacing: compact ? 34 : 38 }),
    }
    fieldDirty = true
    paint(performance.now())
  }

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const elapsed = Math.min((now - last) / 1000, MAX_STEP)
    last = now
    if (shown !== target) {
      shown += (target - shown) * (1 - Math.exp(-elapsed / SMOOTHING))
      if (Math.abs(target - shown) < SNAP) shown = target
    }
    paint(now)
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

  const retarget = () => {
    if (!reducedMotion.matches) target = trackProgress(track, pin)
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

  const resizeObserver = new ResizeObserver(() => {
    retarget()
    resize()
  })
  const intersection = new IntersectionObserver((entries) => {
    onscreen = entries.some((entry) => entry.isIntersecting)
    if (onscreen) {
      retarget()
      shown = target
    }
    sync()
  })
  const themeObserver = new MutationObserver(() => {
    palette = readPalette(stage)
    fieldDirty = true
    repaint()
  })
  const motionChanged = () => {
    target = reducedMotion.matches ? SETTLED : trackProgress(track, pin)
    shown = target
    fieldDirty = true
    sync()
    repaint()
  }

  resizeObserver.observe(stage)
  intersection.observe(stage)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  reducedMotion.addEventListener('change', motionChanged)
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('scroll', retarget, { passive: true })
  window.addEventListener('resize', retarget)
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
    window.removeEventListener('scroll', retarget)
    window.removeEventListener('resize', retarget)
    stage.removeEventListener('pointermove', pointerAt)
    stage.removeEventListener('pointerdown', pointerAt)
    stage.removeEventListener('pointerleave', pointerAway)
    stage.removeEventListener('pointerup', pointerAway)
    stage.removeEventListener('pointercancel', pointerAway)
  }
}
