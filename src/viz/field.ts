import { createTracer, type Isoline } from '../lib/contours.ts'
import { BOUNDS, loss, lossSlope, type Kernel, type Mode } from '../lib/landscape.ts'
import { toScreen, toWorld, turnVector, type View } from '../lib/view.ts'
import { rampAt, withAlpha, type Palette } from './palette.ts'

export interface FieldOptions {
  view: View
  cell: number
  spacing: number
}

export interface FieldPainter {
  paint: (ctx: CanvasRenderingContext2D, modes: readonly Mode[], field: readonly Kernel[], palette: Palette) => void
}

export const LEVEL_START = 0.35
export const LEVEL_STEP = 0.5
export const LEVEL_COUNT = 14
export const LEVELS: readonly number[] = Array.from(
  { length: LEVEL_COUNT },
  (_, index) => LEVEL_START + index * LEVEL_STEP,
)

const INDEX_EVERY = 4
const MIN_LOOP = 20
const GLOW_REACH = 3
const GLOW_STOPS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1 / 6, 0.88],
  [1 / 3, 0.61],
  [1 / 2, 0.32],
  [2 / 3, 0.135],
  [5 / 6, 0.044],
  [1, 0],
]
const ARROW_LOSS_LIMIT = LEVEL_START + (LEVEL_COUNT - 1) * LEVEL_STEP + 0.2
const ARROW_FLOOR = 0.4
const ARROW_REACH = 0.25
const MASK_SOLID = 0.66

function paintGlow(ctx: CanvasRenderingContext2D, modes: readonly Mode[], view: View, palette: Palette): void {
  for (const mode of modes) {
    const centre = toScreen(view, mode.x, mode.y)
    const strength = Math.min(0.28, 0.16 * mode.weight)
    ctx.save()
    ctx.translate(centre.x, centre.y)
    ctx.rotate(mode.angle + view.turn)
    ctx.scale(mode.sigmaX * view.scale, mode.sigmaY * view.scale)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, GLOW_REACH)
    for (const [stop, weight] of GLOW_STOPS) gradient.addColorStop(stop, withAlpha(palette.accent, strength * weight))
    ctx.fillStyle = gradient
    ctx.fillRect(-GLOW_REACH, -GLOW_REACH, 2 * GLOW_REACH, 2 * GLOW_REACH)
    ctx.restore()
  }
}

function paintContours(ctx: CanvasRenderingContext2D, lines: readonly Isoline[], cell: number, palette: Palette): void {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  lines.forEach((line, index) => {
    if (line.paths.length === 0) return
    ctx.strokeStyle = rampAt(palette, 1 - index / (LEVEL_COUNT - 1))
    ctx.lineWidth = index % INDEX_EVERY === 0 ? 1.4 : 0.8
    ctx.beginPath()
    for (const path of line.paths) {
      const points = path.points
      if (path.closed && points.length < MIN_LOOP) continue
      ctx.moveTo((points[0] ?? 0) * cell, (points[1] ?? 0) * cell)
      for (let at = 2; at < points.length; at += 2) ctx.lineTo((points[at] ?? 0) * cell, (points[at + 1] ?? 0) * cell)
      if (path.closed) ctx.closePath()
    }
    ctx.stroke()
  })
}

function paintArrows(
  ctx: CanvasRenderingContext2D,
  field: readonly Kernel[],
  view: View,
  spacing: number,
  palette: Palette,
): void {
  const reachX = BOUNDS.halfWidth + ARROW_REACH
  const reachY = BOUNDS.halfDepth + ARROW_REACH
  const startX = view.originX - Math.floor(view.originX / spacing) * spacing
  const startY = view.originY - Math.floor(view.originY / spacing) * spacing
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1

  for (let y = startY; y < view.height; y += spacing) {
    for (let x = startX; x < view.width; x += spacing) {
      const world = toWorld(view, x, y)
      if (Math.abs(world.x) > reachX || Math.abs(world.y) > reachY) continue
      if (loss(field, world.x, world.y) > ARROW_LOSS_LIMIT) continue
      const gradient = lossSlope(field, world.x, world.y)
      const magnitude = Math.hypot(gradient.x, gradient.y)
      if (magnitude < ARROW_FLOOR) continue

      const direction = turnVector(view, -gradient.x / magnitude, -gradient.y / magnitude)
      const strength = Math.tanh(magnitude / 2.5)
      const length = spacing * (0.22 + 0.4 * strength)
      const head = Math.min(4.5, length * 0.42)
      const tipX = x + (direction.x * length) / 2
      const tipY = y + (direction.y * length) / 2
      const baseX = tipX - direction.x * head
      const baseY = tipY - direction.y * head

      ctx.strokeStyle = withAlpha(palette.dim, 0.2 + 0.5 * strength)
      ctx.beginPath()
      ctx.moveTo(x - (direction.x * length) / 2, y - (direction.y * length) / 2)
      ctx.lineTo(tipX, tipY)
      ctx.moveTo(baseX - direction.y * head * 0.55, baseY + direction.x * head * 0.55)
      ctx.lineTo(tipX, tipY)
      ctx.lineTo(baseX + direction.y * head * 0.55, baseY - direction.x * head * 0.55)
      ctx.stroke()
    }
  }
}

function paintMask(ctx: CanvasRenderingContext2D, view: View): void {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.translate(view.width / 2, view.height / 2)
  ctx.scale(view.width / 2, view.height / 2)
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(MASK_SOLID, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = fade
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

export function createFieldPainter({ view, cell, spacing }: FieldOptions): FieldPainter {
  const columns = Math.ceil(view.width / cell) + 1
  const rows = Math.ceil(view.height / cell) + 1
  const values = new Float32Array(columns * rows)
  const trace = createTracer(columns, rows)

  const sample = (field: readonly Kernel[]) => {
    for (let row = 0; row < rows; row += 1) {
      const dy = (row * cell - view.originY) / view.scale
      for (let column = 0; column < columns; column += 1) {
        const dx = (column * cell - view.originX) / view.scale
        values[row * columns + column] = loss(field, view.cos * dx + view.sin * dy, view.cos * dy - view.sin * dx)
      }
    }
  }

  return {
    paint(ctx, modes, field, palette) {
      ctx.clearRect(0, 0, view.width, view.height)
      paintGlow(ctx, modes, view, palette)
      sample(field)
      paintContours(ctx, trace(values, LEVELS), cell, palette)
      paintArrows(ctx, field, view, spacing, palette)
      paintMask(ctx, view)
    },
  }
}
