import { project, type Camera, type Projected } from '../lib/camera.ts'
import { AXIS_TIPS } from '../lib/flight.ts'
import type { Frame } from '../lib/flow.ts'
import { BOUNDS, loss } from '../lib/landscape.ts'
import { createTracer } from '../lib/contours.ts'
import { INDEX_EVERY, LEVELS } from '../lib/levels.ts'
import { FLOOR_HEIGHT, PEAK, edgeFade, elevation, fogAt, surfaceHeight, surfacePoint } from '../lib/terrain.ts'
import { length, sub, vec, type Vec3 } from '../lib/vec3.ts'
import { setLetterSpacing, type Labels } from './actors.ts'
import { FULL_TURN } from './look.ts'
import { rampAt, withAlpha } from './palette.ts'
import type { Scene } from './scene.ts'

const ORIGIN = vec(-BOUNDS.halfWidth, -BOUNDS.halfDepth, FLOOR_HEIGHT)
const GRID_STEP = 0.4
const SAMPLE_STEP = 0.1
const MESH_ROWS = 9
const MESH_COLUMNS = 13
const CONTOUR_COLUMNS = 64
const CONTOUR_ROWS = 40
const MIN_LOOP = 20
const MESH_BUCKETS = 4
const TICK_STEP = 0.8
const HEAD_ANGLE = 0.46
const AXES = ['x₁', 'x₂', 'L(x)'] as const

function lineBetween(ctx: CanvasRenderingContext2D, camera: Camera, from: Vec3, to: Vec3): [Projected, Projected] | null {
  const a = project(camera, from)
  const b = project(camera, to)
  if (!a || !b) return null
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  return [a, b]
}

function arrowHead(ctx: CanvasRenderingContext2D, from: Projected, to: Projected, size: number): void {
  const run = Math.hypot(to.x - from.x, to.y - from.y)
  if (run < 1) return
  const ux = (to.x - from.x) / run
  const uy = (to.y - from.y) / run
  const cos = Math.cos(HEAD_ANGLE)
  const sin = Math.sin(HEAD_ANGLE)
  ctx.moveTo(to.x - (ux * cos - uy * sin) * size, to.y - (uy * cos + ux * sin) * size)
  ctx.lineTo(to.x, to.y)
  ctx.lineTo(to.x - (ux * cos + uy * sin) * size, to.y - (uy * cos - ux * sin) * size)
}

function steps(half: number, step: number): number[] {
  const count = Math.floor((2 * half) / step)
  return Array.from({ length: count + 1 }, (_, index) => -half + (index * 2 * half) / count)
}

export function drawFloor(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { camera, palette } = scene
  const { halfWidth, halfDepth } = BOUNDS
  ctx.lineWidth = 1
  ctx.lineCap = 'butt'
  ctx.strokeStyle = withAlpha(palette.dim, 0.18)
  ctx.beginPath()
  for (const x of steps(halfWidth, GRID_STEP)) lineBetween(ctx, camera, vec(x, -halfDepth, FLOOR_HEIGHT), vec(x, halfDepth, FLOOR_HEIGHT))
  for (const y of steps(halfDepth, GRID_STEP / 1.2)) lineBetween(ctx, camera, vec(-halfWidth, y, FLOOR_HEIGHT), vec(halfWidth, y, FLOOR_HEIGHT))
  ctx.stroke()

  ctx.strokeStyle = withAlpha(palette.dim, 0.42)
  ctx.beginPath()
  const corners = [
    vec(-halfWidth, -halfDepth, FLOOR_HEIGHT),
    vec(halfWidth, -halfDepth, FLOOR_HEIGHT),
    vec(halfWidth, halfDepth, FLOOR_HEIGHT),
    vec(-halfWidth, halfDepth, FLOOR_HEIGHT),
  ]
  corners.forEach((corner, index) => lineBetween(ctx, camera, corner, corners[(index + 1) % corners.length] ?? corner))
  ctx.stroke()
}

export function drawAxes(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { camera, palette, compact } = scene
  const { halfWidth, halfDepth } = BOUNDS
  ctx.lineWidth = 1.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = withAlpha(palette.text, 0.72)
  ctx.fillStyle = withAlpha(palette.text, 0.8)
  ctx.font = `500 ${compact ? 10 : 12}px ${palette.mono}`
  setLetterSpacing(ctx, '0.02em')
  ctx.textBaseline = 'middle'

  const start = project(camera, ORIGIN)
  const heads: Array<[Projected, Projected]> = []
  const names: Array<{ at: Projected; text: string }> = []
  ctx.beginPath()
  AXIS_TIPS.forEach((tip, index) => {
    const ends = lineBetween(ctx, camera, ORIGIN, tip)
    const name = AXES[index]
    if (!ends || !name) return
    heads.push(ends)
    names.push({ at: ends[1], text: name })
  })
  ctx.stroke()
  ctx.beginPath()
  for (const [from, to] of heads) arrowHead(ctx, from, to, compact ? 6 : 8)
  ctx.stroke()

  for (const { at, text } of names) {
    const away = start ? Math.sign(at.x - start.x) || 1 : 1
    ctx.textAlign = away > 0 ? 'left' : 'right'
    ctx.fillText(text, at.x + away * 8, at.y - 2)
  }

  if (compact) return
  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.text, 0.55)
  ctx.fillStyle = withAlpha(palette.dim, 0.9)
  ctx.font = `400 9px ${palette.mono}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const mark = 0.05
  let index = 0
  for (let along = TICK_STEP; along < 2 * halfWidth; along += TICK_STEP) {
    index += 1
    const base = vec(-halfWidth + along, -halfDepth, FLOOR_HEIGHT)
    const a = project(camera, base)
    const b = project(camera, vec(base.x, base.y - mark, base.z))
    if (!a || !b) continue
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
    ctx.fillText(String(index), b.x, b.y + 3)
  }
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  index = 0
  for (let along = TICK_STEP / 1.2; along < 2 * halfDepth; along += TICK_STEP / 1.2) {
    index += 1
    const base = vec(-halfWidth, -halfDepth + along, FLOOR_HEIGHT)
    const a = project(camera, base)
    const b = project(camera, vec(base.x - mark, base.y, base.z))
    if (!a || !b) continue
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
    ctx.fillText(String(index), b.x - 3, b.y)
  }
}

export function drawMesh(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { camera, field, palette } = scene
  const { halfWidth, halfDepth } = BOUNDS
  const paths = Array.from({ length: MESH_BUCKETS }, () => new Path2D())

  const walk = (point: (along: number) => { x: number; y: number }, from: number, to: number) => {
    let previous: Projected | null = null
    let before: { x: number; y: number } | null = null
    for (let along = from; along <= to + 1e-9; along += SAMPLE_STEP) {
      const flat = point(along)
      const at = project(camera, surfacePoint(field, flat.x, flat.y))
      if (previous && at && before) {
        const mid = { x: (flat.x + before.x) / 2, y: (flat.y + before.y) / 2 }
        const level = 1 - surfaceHeight(field, mid.x, mid.y) / PEAK
        const reach = length(sub(surfacePoint(field, mid.x, mid.y), camera.eye))
        const weight = edgeFade(mid.x, mid.y) * fogAt(reach, camera.distance) * (0.35 + 0.65 * Math.min(1, Math.max(0, level)))
        const bucket = Math.min(MESH_BUCKETS - 1, Math.floor(weight * MESH_BUCKETS))
        const path = paths[bucket]
        path?.moveTo(previous.x, previous.y)
        path?.lineTo(at.x, at.y)
      }
      previous = at
      before = flat
    }
  }

  for (let row = 0; row < MESH_ROWS; row += 1) {
    const y = -halfDepth + ((row + 0.5) * 2 * halfDepth) / MESH_ROWS
    walk((x) => ({ x, y }), -halfWidth, halfWidth)
  }
  for (let column = 0; column < MESH_COLUMNS; column += 1) {
    const x = -halfWidth + ((column + 0.5) * 2 * halfWidth) / MESH_COLUMNS
    walk((y) => ({ x, y }), -halfDepth, halfDepth)
  }

  ctx.lineWidth = 1
  ctx.lineCap = 'round'
  paths.forEach((path, bucket) => {
    ctx.strokeStyle = withAlpha(palette.dim, 0.05 + 0.13 * (bucket / (MESH_BUCKETS - 1)))
    ctx.stroke(path)
  })
}

export function drawOriginVectors(ctx: CanvasRenderingContext2D, scene: Scene, frame: Frame): void {
  const { camera, field, palette, compact } = scene
  const origin = project(camera, ORIGIN)
  if (!origin) return
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  frame.anchors.forEach((anchor) => {
    const tip3 = surfacePoint(field, anchor.x, anchor.y, 0.03)
    const tip = project(camera, tip3)
    if (!tip) return

    ctx.setLineDash([2, 4])
    ctx.lineWidth = 1
    ctx.strokeStyle = withAlpha(palette.text, 0.4)
    ctx.beginPath()
    const floor = vec(anchor.x, anchor.y, FLOOR_HEIGHT)
    lineBetween(ctx, camera, tip3, floor)
    lineBetween(ctx, camera, floor, vec(anchor.x, -BOUNDS.halfDepth, FLOOR_HEIGHT))
    lineBetween(ctx, camera, floor, vec(-BOUNDS.halfWidth, anchor.y, FLOOR_HEIGHT))
    ctx.stroke()
    ctx.setLineDash([])

    const foot = project(camera, floor)
    if (foot) {
      ctx.strokeStyle = withAlpha(palette.text, 0.7)
      ctx.beginPath()
      ctx.arc(foot.x, foot.y, compact ? 2.5 : 3.5, 0, FULL_TURN)
      ctx.stroke()
    }

    ctx.lineWidth = 1.4
    ctx.strokeStyle = withAlpha(palette.accent, 0.85)
    ctx.beginPath()
    ctx.moveTo(origin.x, origin.y)
    ctx.lineTo(tip.x, tip.y)
    arrowHead(ctx, origin, tip, compact ? 6 : 8)
    ctx.stroke()
  })
}

export function drawLegend(ctx: CanvasRenderingContext2D, scene: Scene, frame: Frame, labels: Labels): void {
  const { field, palette, compact } = scene
  if (compact) return
  const size = 10
  ctx.font = `400 ${size}px ${palette.mono}`
  setLetterSpacing(ctx, '0.02em')
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  frame.anchors.forEach((anchor, index) => {
    const y = 20 + index * 17
    const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(2)}`
    const text = `v${'₁₂₃'[index] ?? ''}  ${labels.domains[index] ?? ''}  ${signed(anchor.x)} ${signed(anchor.y)} ${signed(loss(field, anchor.x, anchor.y))}`
    ctx.fillStyle = palette.accent
    ctx.fillRect(14, y - 3.5, 7, 7)
    ctx.fillStyle = withAlpha(palette.text, 0.78)
    ctx.fillText(text, 29, y)
  })
}

export function createContours(): (ctx: CanvasRenderingContext2D, scene: Scene) => void {
  const values = new Float32Array(CONTOUR_COLUMNS * CONTOUR_ROWS)
  const trace = createTracer(CONTOUR_COLUMNS, CONTOUR_ROWS)
  const { halfWidth, halfDepth } = BOUNDS

  return (ctx, scene) => {
    const { camera, field, palette } = scene
    for (let row = 0; row < CONTOUR_ROWS; row += 1) {
      const y = -halfDepth + (row / (CONTOUR_ROWS - 1)) * 2 * halfDepth
      for (let column = 0; column < CONTOUR_COLUMNS; column += 1) {
        values[row * CONTOUR_COLUMNS + column] = loss(field, -halfWidth + (column / (CONTOUR_COLUMNS - 1)) * 2 * halfWidth, y)
      }
    }

    const lines = trace(values, LEVELS)
    const shadow = new Path2D()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    lines.forEach((line, index) => {
      const height = elevation(line.level)
      const lifted = new Path2D()
      for (const path of line.paths) {
        const points = path.points
        if (path.closed && points.length < MIN_LOOP) continue
        let drawing = false
        for (let at = 0; at < points.length; at += 2) {
          const x = -halfWidth + ((points[at] ?? 0) / (CONTOUR_COLUMNS - 1)) * 2 * halfWidth
          const y = -halfDepth + ((points[at + 1] ?? 0) / (CONTOUR_ROWS - 1)) * 2 * halfDepth
          const top = project(camera, vec(x, y, height))
          const base = project(camera, vec(x, y, FLOOR_HEIGHT))
          if (base) {
            if (drawing) shadow.lineTo(base.x, base.y)
            else shadow.moveTo(base.x, base.y)
          }
          if (top) {
            if (drawing) lifted.lineTo(top.x, top.y)
            else lifted.moveTo(top.x, top.y)
          }
          drawing = true
        }
        if (path.closed) {
          lifted.closePath()
          shadow.closePath()
        }
      }
      ctx.lineWidth = index % INDEX_EVERY === 0 ? 1.5 : 0.9
      ctx.strokeStyle = rampAt(palette, 1 - index / (LEVELS.length - 1))
      ctx.stroke(lifted)
    })

    ctx.lineWidth = 0.8
    ctx.strokeStyle = withAlpha(palette.dim, 0.16)
    ctx.stroke(shadow)
  }
}
