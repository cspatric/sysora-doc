import { rayThrough } from '../lib/camera.ts'
import type { Frame } from '../lib/flow.ts'
import { loss, lossSlope, type Point } from '../lib/landscape.ts'
import { castRay, surfacePoint } from '../lib/terrain.ts'
import { haloText, setLetterSpacing } from './actors.ts'
import { FULL_TURN } from './look.ts'
import { withAlpha } from './palette.ts'
import { visible, worldSize, type Scene } from './scene.ts'

const GHOST_STEP = 0.03
const GHOST_STEPS = 150
const GHOST_STOP = 0.35
const LIFT = 0.016
const RETICLE_POINTS = 28
const RETICLE_PIXELS = 7
const TICK = { from: 1.5, to: 2.6 } as const
const ARROW = { gap: 8, base: 16, extra: 24 } as const
const HEAD_LENGTH = 5

function descentPath(frame: Frame, from: Point): Point[] {
  const path = [from]
  let point = from
  for (let step = 0; step < GHOST_STEPS; step += 1) {
    const gradient = lossSlope(frame.field, point.x, point.y)
    const magnitude = Math.hypot(gradient.x, gradient.y)
    if (magnitude < GHOST_STOP) break
    point = { x: point.x - (gradient.x / magnitude) * GHOST_STEP, y: point.y - (gradient.y / magnitude) * GHOST_STEP }
    path.push(point)
  }
  return path
}

export function drawProbe3d(ctx: CanvasRenderingContext2D, scene: Scene, pointer: Point, frame: Frame): void {
  const { camera, field, palette, compact } = scene
  const hit = castRay(field, rayThrough(camera, pointer.x, pointer.y))
  if (!hit) return
  const gradient = lossSlope(field, hit.x, hit.y)
  const magnitude = Math.hypot(gradient.x, gradient.y)
  const onSurface = (x: number, y: number) => visible(scene, surfacePoint(field, x, y, LIFT))

  const path = descentPath(frame, hit).map((point) => onSurface(point.x, point.y))
  const walked = path.filter((point) => point !== null)
  if (walked.length > 1) {
    ctx.lineWidth = 1.2
    ctx.lineCap = 'round'
    ctx.setLineDash([2, 4])
    ctx.strokeStyle = withAlpha(palette.hot, 0.8)
    ctx.beginPath()
    walked.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)))
    ctx.stroke()
    ctx.setLineDash([])
    const end = walked[walked.length - 1]
    if (end) {
      ctx.beginPath()
      ctx.arc(end.x, end.y, 4, 0, FULL_TURN)
      ctx.stroke()
    }
  }

  const radius = worldSize(scene, RETICLE_PIXELS)
  const around = (reach: number, angle: number) =>
    onSurface(hit.x + Math.cos(angle) * radius * reach, hit.y + Math.sin(angle) * radius * reach)
  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.text, 0.85)
  ctx.beginPath()
  let pen = false
  for (let step = 0; step <= RETICLE_POINTS; step += 1) {
    const point = around(1, (step / RETICLE_POINTS) * FULL_TURN)
    if (!point) {
      pen = false
      continue
    }
    if (pen) ctx.lineTo(point.x, point.y)
    else ctx.moveTo(point.x, point.y)
    pen = true
  }
  for (let tick = 0; tick < 4; tick += 1) {
    const angle = (tick * FULL_TURN) / 4
    const inner = around(TICK.from, angle)
    const outer = around(TICK.to, angle)
    if (!inner || !outer) continue
    ctx.moveTo(inner.x, inner.y)
    ctx.lineTo(outer.x, outer.y)
  }
  ctx.stroke()

  const centre = onSurface(hit.x, hit.y)
  if (centre && magnitude > 1e-6) {
    const dx = -gradient.x / magnitude
    const dy = -gradient.y / magnitude
    const reach = ARROW.gap + ARROW.base + ARROW.extra * Math.tanh(magnitude / 4)
    const start = onSurface(hit.x + dx * worldSize(scene, ARROW.gap), hit.y + dy * worldSize(scene, ARROW.gap))
    const tip = onSurface(hit.x + dx * worldSize(scene, reach), hit.y + dy * worldSize(scene, reach))
    if (start && tip) {
      const run = Math.hypot(tip.x - start.x, tip.y - start.y)
      if (run > 1) {
        const ux = (tip.x - start.x) / run
        const uy = (tip.y - start.y) / run
        ctx.lineWidth = 1.4
        ctx.strokeStyle = palette.text
        ctx.beginPath()
        ctx.moveTo(start.x, start.y)
        ctx.lineTo(tip.x, tip.y)
        ctx.moveTo(tip.x - ux * HEAD_LENGTH - uy * HEAD_LENGTH * 0.6, tip.y - uy * HEAD_LENGTH + ux * HEAD_LENGTH * 0.6)
        ctx.lineTo(tip.x, tip.y)
        ctx.lineTo(tip.x - ux * HEAD_LENGTH + uy * HEAD_LENGTH * 0.6, tip.y - uy * HEAD_LENGTH - ux * HEAD_LENGTH * 0.6)
        ctx.stroke()
      }
    }
  }

  if (compact || !centre) return
  const readout = [`L ${loss(field, hit.x, hit.y).toFixed(2)}`, `‖∇L‖ ${magnitude.toFixed(2)}`]
  ctx.font = `600 10px ${palette.mono}`
  setLetterSpacing(ctx, '0.06em')
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const width = Math.max(...readout.map((line) => ctx.measureText(line).width))
  const x = Math.min(camera.width - width - 8, Math.max(8, centre.x + 18))
  const y = Math.min(camera.height - 26, Math.max(14, centre.y + 26))
  const halo = withAlpha(palette.background, 0.9)
  readout.forEach((line, index) => {
    haloText(ctx, line, x, y + index * 13, index === 0 ? palette.text : palette.dim, halo)
  })
  setLetterSpacing(ctx, '0px')
}
