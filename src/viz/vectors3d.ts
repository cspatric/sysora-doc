import { BOUNDS, loss, lossSlope } from '../lib/landscape.ts'
import { edgeFade, fogAt, surfacePoint } from '../lib/terrain.ts'
import { length, sub } from '../lib/vec3.ts'
import { withAlpha } from './palette.ts'
import { visible, type Scene } from './scene.ts'

const SPACING = 0.34
const LIFT = 0.014
const SHAFT = { min: 0.07, max: 0.19 } as const
const LOSS_LIMIT = 6
const GRADIENT_FLOOR = 0.03
const EDGE_FLOOR = 0.4
const HEAD_ANGLE = 0.5
const HEAD_LENGTH = 5
const MIN_PIXELS = 2.5
const COLUMNS = Math.floor((2 * BOUNDS.halfWidth) / SPACING)
const ROWS = Math.floor((2 * BOUNDS.halfDepth) / SPACING)

function gridAt(count: number, half: number, index: number): number {
  return -half + ((index + 0.5) * 2 * half) / count
}

export function drawVectors(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { camera, field, palette } = scene
  ctx.lineWidth = 1.1
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const x = gridAt(COLUMNS, BOUNDS.halfWidth, column)
      const y = gridAt(ROWS, BOUNDS.halfDepth, row)
      const fade = edgeFade(x, y)
      if (fade < EDGE_FLOOR || loss(field, x, y) > LOSS_LIMIT) continue
      const gradient = lossSlope(field, x, y)
      const magnitude = Math.hypot(gradient.x, gradient.y)
      if (magnitude < GRADIENT_FLOOR) continue

      const strength = Math.tanh(magnitude / 3)
      const half = (SHAFT.min + (SHAFT.max - SHAFT.min) * strength) / 2
      const dx = -gradient.x / magnitude
      const dy = -gradient.y / magnitude
      const tail = surfacePoint(field, x - dx * half, y - dy * half, LIFT)
      const tip = surfacePoint(field, x + dx * half, y + dy * half, LIFT)
      const from = visible(scene, tail)
      const to = visible(scene, tip)
      if (!from || !to) continue

      const run = Math.hypot(to.x - from.x, to.y - from.y)
      if (run < MIN_PIXELS) continue
      const ux = (to.x - from.x) / run
      const uy = (to.y - from.y) / run
      const head = Math.min(HEAD_LENGTH, run * 0.45)
      const cos = Math.cos(HEAD_ANGLE)
      const sin = Math.sin(HEAD_ANGLE)
      const reach = length(sub(tip, camera.eye))
      const alpha = (0.12 + 0.4 * strength) * fade * fogAt(reach, camera.distance)

      ctx.strokeStyle = withAlpha(palette.hot, alpha)
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.moveTo(to.x - (ux * cos - uy * sin) * head, to.y - (uy * cos + ux * sin) * head)
      ctx.lineTo(to.x, to.y)
      ctx.lineTo(to.x - (ux * cos + uy * sin) * head, to.y - (uy * cos - ux * sin) * head)
      ctx.stroke()
    }
  }
}
