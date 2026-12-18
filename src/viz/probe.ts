import type { Frame } from '../lib/flow.ts'
import { loss, lossSlope, type Point } from '../lib/landscape.ts'
import { toScreen, toWorld, turnVector } from '../lib/view.ts'
import { haloText, setLetterSpacing, type Stage } from './actors.ts'
import { FULL_TURN } from './look.ts'
import { withAlpha, type Palette } from './palette.ts'

const GHOST_STEP = 0.03
const GHOST_STEPS = 150
const GHOST_STOP = 0.35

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

export function drawProbe(
  ctx: CanvasRenderingContext2D,
  pointer: Point,
  frame: Frame,
  stage: Stage,
  palette: Palette,
): void {
  const { view, compact } = stage
  const world = toWorld(view, pointer.x, pointer.y)
  const gradient = lossSlope(frame.field, world.x, world.y)
  const magnitude = Math.hypot(gradient.x, gradient.y)

  const path = descentPath(frame, world).map((point) => toScreen(view, point.x, point.y))
  if (path.length > 1) {
    ctx.lineWidth = 1.2
    ctx.lineCap = 'round'
    ctx.setLineDash([2, 4])
    ctx.strokeStyle = withAlpha(palette.hot, 0.8)
    ctx.beginPath()
    path.forEach((point, index) => (index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)))
    ctx.stroke()
    ctx.setLineDash([])
    const end = path[path.length - 1]
    if (end) {
      ctx.beginPath()
      ctx.arc(end.x, end.y, 4, 0, FULL_TURN)
      ctx.stroke()
    }
  }

  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.text, 0.85)
  ctx.beginPath()
  ctx.arc(pointer.x, pointer.y, 7, 0, FULL_TURN)
  ctx.moveTo(pointer.x - 13, pointer.y)
  ctx.lineTo(pointer.x - 4, pointer.y)
  ctx.moveTo(pointer.x + 4, pointer.y)
  ctx.lineTo(pointer.x + 13, pointer.y)
  ctx.moveTo(pointer.x, pointer.y - 13)
  ctx.lineTo(pointer.x, pointer.y - 4)
  ctx.moveTo(pointer.x, pointer.y + 4)
  ctx.lineTo(pointer.x, pointer.y + 13)
  ctx.stroke()

  if (magnitude > 1e-6) {
    const direction = turnVector(view, -gradient.x / magnitude, -gradient.y / magnitude)
    const length = 16 + 24 * Math.tanh(magnitude / 4)
    const tipX = pointer.x + direction.x * (7 + length)
    const tipY = pointer.y + direction.y * (7 + length)
    const head = 5
    ctx.lineWidth = 1.4
    ctx.strokeStyle = palette.text
    ctx.beginPath()
    ctx.moveTo(pointer.x + direction.x * 8, pointer.y + direction.y * 8)
    ctx.lineTo(tipX, tipY)
    ctx.moveTo(tipX - direction.x * head - direction.y * head * 0.6, tipY - direction.y * head + direction.x * head * 0.6)
    ctx.lineTo(tipX, tipY)
    ctx.lineTo(tipX - direction.x * head + direction.y * head * 0.6, tipY - direction.y * head - direction.x * head * 0.6)
    ctx.stroke()
  }

  if (compact) return
  const readout = [`L ${loss(frame.field, world.x, world.y).toFixed(2)}`, `‖∇L‖ ${magnitude.toFixed(2)}`]
  ctx.font = `600 10px ${palette.mono}`
  setLetterSpacing(ctx, '0.06em')
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const width = Math.max(...readout.map((line) => ctx.measureText(line).width))
  const x = Math.min(view.width - width - 8, Math.max(8, pointer.x + 18))
  const y = Math.min(view.height - 26, Math.max(14, pointer.y + 26))
  const halo = withAlpha(palette.background, 0.9)
  readout.forEach((line, index) => {
    haloText(ctx, line, x, y + index * 13, index === 0 ? palette.text : palette.dim, halo)
  })
  setLetterSpacing(ctx, '0px')
}
