import { fitCamera, unproject, type Camera } from '../lib/landscape.ts'
import { readPalette, type Palette } from './palette.ts'
import { createMesh, render, type Labels, type Mesh } from './renderer.ts'
import { advance, createScene, settle, setProbe } from './scene.ts'

const BASE_YAW = 0.3
const YAW_SWING = 0.07
const ELEVATION = 0.6
const MIN_FRAME_MS = 14
const MAX_STEP = 0.05
const COMPACT_WIDTH = 560
const SEED = 7

export function mountLandscape(canvas: HTMLCanvasElement, stage: HTMLElement, labels: Labels): () => void {
  const context = canvas.getContext('2d')
  if (!context) return () => undefined
  const ctx = context

  const scene = createScene(SEED)
  settle(scene, 4)

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let palette: Palette = readPalette(stage)
  let mesh: Mesh = createMesh(48, 24)
  let width = 0
  let height = 0
  let compact = false
  let baseCamera: Camera = fitCamera(1, 1, BASE_YAW, ELEVATION, { left: 0, right: 0, top: 0, bottom: 0 })
  let camera: Camera = baseCamera
  let onscreen = false
  let frame = 0
  let last = 0

  const yawAt = (time: number) => BASE_YAW + YAW_SWING * Math.sin(time * 0.13)

  const draw = () => {
    camera = { ...baseCamera, yaw: yawAt(scene.time) }
    render(ctx, scene, mesh, { width, height, camera, palette, labels, compact })
  }

  const resize = () => {
    const rect = stage.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    width = rect.width
    height = rect.height
    compact = width < COMPACT_WIDTH
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    mesh = compact ? createMesh(34, 17) : createMesh(48, 24)
    baseCamera = fitCamera(width, height, BASE_YAW, ELEVATION, {
      left: compact ? 14 : 28,
      right: compact ? 14 : 28,
      top: compact ? 56 : 62,
      bottom: compact ? 34 : 44,
    })
    draw()
  }

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop)
    const elapsed = now - last
    if (elapsed < MIN_FRAME_MS) return
    last = now
    advance(scene, Math.min(elapsed / 1000, MAX_STEP))
    draw()
  }

  const sync = () => {
    const shouldRun = onscreen && !document.hidden && !reducedMotion.matches
    if (shouldRun && frame === 0) {
      last = performance.now()
      frame = requestAnimationFrame(loop)
    } else if (!shouldRun && frame !== 0) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }

  const pointerAt = (event: PointerEvent) => {
    if (reducedMotion.matches) return
    const rect = stage.getBoundingClientRect()
    setProbe(scene, unproject(camera, event.clientX - rect.left, event.clientY - rect.top))
  }
  const pointerAway = () => setProbe(scene, null)

  const resizeObserver = new ResizeObserver(resize)
  const intersection = new IntersectionObserver((entries) => {
    onscreen = entries.some((entry) => entry.isIntersecting)
    sync()
  })
  const themeObserver = new MutationObserver(() => {
    palette = readPalette(stage)
    if (frame === 0) draw()
  })
  const motionChanged = () => {
    sync()
    if (frame === 0) draw()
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
  }
}
