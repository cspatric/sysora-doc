import {
  BOUNDS,
  HEIGHT,
  PEAK,
  clamp01,
  isVisible,
  project,
  value,
  type Camera,
  type Point,
} from '../lib/landscape.ts'
import { gait, legs, type Joint, type Walker } from '../lib/spider.ts'
import { STEPS, withAlpha, type Palette } from './palette.ts'
import { scoutAlpha, type Scene } from './scene.ts'

export interface Labels {
  agent: string
  domains: readonly string[]
  probe: string
}

export interface View {
  width: number
  height: number
  camera: Camera
  palette: Palette
  labels: Labels
  compact: boolean
}

export interface Mesh {
  columns: number
  rows: number
  xs: Float32Array
  ys: Float32Array
  heights: Float32Array
  screenX: Float32Array
  screenY: Float32Array
}

interface Offset {
  x: number
  y: number
}

const SLAB_DEPTH = 0.09
const GROUND_LIFT = 0.012
const SCOUT_BODY = 10
const COMPACT_SCOUT_BODY = 7
const ANCHOR_SCALE = 1.9
const FULL_TURN = Math.PI * 2
const LABEL_OFFSETS: readonly Offset[] = [
  { x: -58, y: -62 },
  { x: 46, y: -86 },
  { x: 62, y: -52 },
]
const COMPACT_OFFSETS: readonly Offset[] = [
  { x: -30, y: -40 },
  { x: 24, y: -58 },
  { x: 34, y: -34 },
]

function at(array: Float32Array, index: number): number {
  return array[index] ?? 0
}

export function createMesh(columns: number, rows: number): Mesh {
  const size = columns * rows
  const mesh: Mesh = {
    columns,
    rows,
    xs: new Float32Array(size),
    ys: new Float32Array(size),
    heights: new Float32Array(size),
    screenX: new Float32Array(size),
    screenY: new Float32Array(size),
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column
      mesh.xs[index] = -BOUNDS.halfWidth + (2 * BOUNDS.halfWidth * column) / (columns - 1)
      mesh.ys[index] = -BOUNDS.halfDepth + (2 * BOUNDS.halfDepth * row) / (rows - 1)
    }
  }
  return mesh
}

function order(count: number, ascending: boolean): number[] {
  const indices = Array.from({ length: count }, (_, index) => index)
  return ascending ? indices : indices.reverse()
}

function surfacePoint(scene: Scene, camera: Camera, point: Point, lift = 0): { screen: Point; height: number } {
  const height = Math.min(value(scene.field, point.x, point.y), PEAK)
  return { screen: project(camera, point.x, point.y, HEIGHT * height + lift), height }
}

function drawSlab(ctx: CanvasRenderingContext2D, view: View): void {
  const { camera, palette } = view
  const toward = { x: -Math.sin(camera.yaw), y: -Math.cos(camera.yaw) }
  const corners: Point[] = [
    { x: -BOUNDS.halfWidth, y: -BOUNDS.halfDepth },
    { x: BOUNDS.halfWidth, y: -BOUNDS.halfDepth },
    { x: BOUNDS.halfWidth, y: BOUNDS.halfDepth },
    { x: -BOUNDS.halfWidth, y: BOUNDS.halfDepth },
  ]
  const normals: Point[] = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
  ]
  ctx.lineWidth = 1
  corners.forEach((from, index) => {
    const to = corners[(index + 1) % corners.length]
    const normal = normals[index]
    if (!to || !normal || normal.x * toward.x + normal.y * toward.y <= 0) return
    const a = project(camera, from.x, from.y, 0)
    const b = project(camera, to.x, to.y, 0)
    const c = project(camera, to.x, to.y, -SLAB_DEPTH)
    const d = project(camera, from.x, from.y, -SLAB_DEPTH)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineTo(c.x, c.y)
    ctx.lineTo(d.x, d.y)
    ctx.closePath()
    ctx.fillStyle = palette.slabFill
    ctx.fill()
    ctx.strokeStyle = palette.slabStroke
    ctx.stroke()
  })
}

function drawMesh(ctx: CanvasRenderingContext2D, scene: Scene, mesh: Mesh, view: View): void {
  const { camera, palette } = view
  const cos = Math.cos(camera.yaw)
  const sin = Math.sin(camera.yaw)
  const sinElevation = Math.sin(camera.elevation)
  const cosElevation = Math.cos(camera.elevation)

  for (let index = 0; index < mesh.xs.length; index += 1) {
    const x = at(mesh.xs, index)
    const y = at(mesh.ys, index)
    const height = Math.min(value(scene.field, x, y), PEAK)
    const across = x * cos - y * sin
    const depth = x * sin + y * cos
    mesh.heights[index] = height
    mesh.screenX[index] = camera.centerX + camera.scale * across
    mesh.screenY[index] = camera.centerY - camera.scale * (depth * sinElevation + HEIGHT * height * cosElevation)
  }

  const columnOrder = order(mesh.columns - 1, -sin > 0)
  const rowOrder = order(mesh.rows - 1, -cos > 0)
  const rowsOuter = Math.abs(cos) >= Math.abs(sin)

  ctx.lineWidth = 1
  ctx.lineJoin = 'round'

  const cell = (row: number, column: number) => {
    const a = row * mesh.columns + column
    const b = a + 1
    const c = a + mesh.columns
    const d = c + 1
    const mean = (at(mesh.heights, a) + at(mesh.heights, b) + at(mesh.heights, c) + at(mesh.heights, d)) / 4
    const bucket = Math.min(STEPS - 1, Math.floor(clamp01(mean / PEAK) * STEPS))
    ctx.beginPath()
    ctx.moveTo(at(mesh.screenX, a), at(mesh.screenY, a))
    ctx.lineTo(at(mesh.screenX, b), at(mesh.screenY, b))
    ctx.lineTo(at(mesh.screenX, d), at(mesh.screenY, d))
    ctx.lineTo(at(mesh.screenX, c), at(mesh.screenY, c))
    ctx.closePath()
    ctx.fillStyle = palette.fills[bucket] ?? palette.background
    ctx.fill()
    ctx.strokeStyle = palette.strokes[bucket] ?? palette.accent
    ctx.stroke()
  }

  if (rowsOuter) {
    for (const row of rowOrder) for (const column of columnOrder) cell(row, column)
  } else {
    for (const column of columnOrder) for (const row of rowOrder) cell(row, column)
  }
}

function drawSpider(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  view: View,
  walker: Walker,
  bodyPixels: number,
  strength: number,
): void {
  const { camera, palette } = view
  const { height: base } = surfacePoint(scene, camera, walker)
  if (!isVisible(scene.field, camera, walker.x, walker.y, HEIGHT * base + GROUND_LIFT)) return

  const size = bodyPixels / camera.scale
  const cos = Math.cos(walker.heading)
  const sin = Math.sin(walker.heading)
  const at = (joint: Joint): Point => {
    const x = walker.x + (cos * joint.x - sin * joint.y) * size
    const y = walker.y + (sin * joint.x + cos * joint.y) * size
    const ground = Math.min(value(scene.field, x, y), PEAK)
    return project(camera, x, y, HEIGHT * ground + GROUND_LIFT + joint.z * size)
  }

  const pose = gait(walker, scene.time)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = bodyPixels > 14 ? 1.6 : 1.15
  ctx.strokeStyle = withAlpha(palette.text, 0.9 * strength)
  ctx.beginPath()
  for (const leg of legs(pose.phase, pose.reach)) {
    const hip = at(leg.hip)
    const knee = at(leg.knee)
    const foot = at(leg.foot)
    ctx.moveTo(hip.x, hip.y)
    ctx.lineTo(knee.x, knee.y)
    ctx.lineTo(foot.x, foot.y)
  }
  ctx.stroke()

  const front = at({ x: -0.04, y: 0, z: 0.22 })
  const back = at({ x: -0.66, y: 0, z: 0.22 })
  const left = at({ x: -0.35, y: 0.26, z: 0.22 })
  const right = at({ x: -0.35, y: -0.26, z: 0.22 })
  ctx.fillStyle = withAlpha(palette.text, 0.95 * strength)
  ctx.beginPath()
  ctx.ellipse(
    (front.x + back.x) / 2,
    (front.y + back.y) / 2,
    Math.max(0.8, Math.hypot(front.x - back.x, front.y - back.y) / 2),
    Math.max(0.8, Math.hypot(left.x - right.x, left.y - right.y) / 2),
    Math.atan2(front.y - back.y, front.x - back.x),
    0,
    FULL_TURN,
  )
  ctx.fill()

  const head = at({ x: 0.3, y: 0, z: 0.28 })
  ctx.fillStyle = withAlpha(palette.accent, strength)
  ctx.beginPath()
  ctx.arc(head.x, head.y, Math.max(1.1, bodyPixels * 0.19), 0, FULL_TURN)
  ctx.fill()
}

function drawScouts(ctx: CanvasRenderingContext2D, scene: Scene, view: View): void {
  const { camera, palette, compact } = view
  ctx.lineCap = 'round'
  for (const scout of scene.scouts) {
    const strength = scoutAlpha(scout)
    if (strength <= 0.02) continue

    const points = [...scout.trail, { x: scout.x, y: scout.y }].map((point) => {
      const { screen, height } = surfacePoint(scene, camera, point, GROUND_LIFT)
      return { screen, visible: isVisible(scene.field, camera, point.x, point.y, HEIGHT * height + GROUND_LIFT) }
    })

    ctx.lineWidth = 1
    for (let index = 1; index < points.length; index += 1) {
      const from = points[index - 1]
      const to = points[index]
      if (!from || !to || !to.visible || !from.visible) continue
      const along = index / points.length
      ctx.strokeStyle = withAlpha(palette.hot, 0.5 * strength * along * along)
      ctx.beginPath()
      ctx.moveTo(from.screen.x, from.screen.y)
      ctx.lineTo(to.screen.x, to.screen.y)
      ctx.stroke()
    }

    drawSpider(ctx, scene, view, scout, compact ? COMPACT_SCOUT_BODY : SCOUT_BODY, strength)
  }
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, spacing: string): void {
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing
}

function drawAnchors(ctx: CanvasRenderingContext2D, scene: Scene, view: View): void {
  const { camera, palette, labels, compact, width } = view
  const offsets = compact ? COMPACT_OFFSETS : LABEL_OFFSETS
  const titleSize = compact ? 9 : 11
  const subtitleSize = compact ? 8 : 10

  scene.anchors.forEach((anchor, index) => {
    const { screen, height } = surfacePoint(scene, camera, anchor)
    const ground = project(camera, anchor.x, anchor.y, 0)
    const offset = offsets[index] ?? { x: 40, y: -50 }

    ctx.lineWidth = 1
    ctx.setLineDash([2, 3])
    ctx.strokeStyle = withAlpha(palette.hot, 0.35)
    ctx.beginPath()
    ctx.moveTo(screen.x, screen.y)
    ctx.lineTo(ground.x, ground.y)
    ctx.stroke()
    ctx.setLineDash([])

    const bodyPixels = (compact ? COMPACT_SCOUT_BODY : SCOUT_BODY) * ANCHOR_SCALE
    const pulse = (scene.time * 0.9 + index * 0.33) % 1
    ctx.strokeStyle = withAlpha(palette.hot, 0.5 * (1 - pulse))
    ctx.beginPath()
    ctx.arc(screen.x, screen.y, bodyPixels * 0.6 + pulse * bodyPixels, 0, FULL_TURN)
    ctx.stroke()
    drawSpider(ctx, scene, view, anchor, bodyPixels, 1)

    const title = `${labels.agent} ${String(index + 1).padStart(2, '0')}`.toUpperCase()
    const domain = labels.domains[index] ?? ''
    const subtitle = `${domain} · s ${height.toFixed(2)}`

    ctx.font = `600 ${titleSize}px ${palette.mono}`
    setLetterSpacing(ctx, '0.08em')
    const titleWidth = ctx.measureText(title).width
    ctx.font = `400 ${subtitleSize}px ${palette.mono}`
    setLetterSpacing(ctx, '0.02em')
    const subtitleWidth = compact ? 0 : ctx.measureText(subtitle).width
    const blockWidth = Math.max(titleWidth, subtitleWidth) + 4

    const toLeft = offset.x < 0
    let anchorX = screen.x + offset.x
    anchorX = toLeft ? Math.max(blockWidth + 10, anchorX) : Math.min(width - blockWidth - 10, anchorX)
    const anchorY = Math.max(subtitleSize + titleSize + 12, screen.y + offset.y)

    ctx.strokeStyle = withAlpha(palette.hot, 0.7)
    ctx.beginPath()
    ctx.moveTo(screen.x, screen.y)
    ctx.lineTo(anchorX, anchorY)
    ctx.lineTo(anchorX + (toLeft ? -blockWidth : blockWidth), anchorY)
    ctx.stroke()

    ctx.textAlign = toLeft ? 'right' : 'left'
    ctx.textBaseline = 'alphabetic'
    const textX = anchorX + (toLeft ? -1 : 1) * 1
    ctx.fillStyle = palette.text
    ctx.font = `600 ${titleSize}px ${palette.mono}`
    setLetterSpacing(ctx, '0.08em')
    ctx.fillText(title, textX, anchorY - (compact ? 4 : subtitleSize + 7))
    if (!compact) {
      ctx.fillStyle = palette.dim
      ctx.font = `400 ${subtitleSize}px ${palette.mono}`
      setLetterSpacing(ctx, '0.02em')
      ctx.fillText(subtitle, textX, anchorY - 5)
    }
  })
  setLetterSpacing(ctx, '0px')
}

function drawProbe(ctx: CanvasRenderingContext2D, scene: Scene, view: View): void {
  const { probe } = scene
  if (probe.weight < 0.06) return
  const { camera, palette, labels, compact, width } = view
  const { screen } = surfacePoint(scene, camera, probe)
  const strength = Math.min(1, probe.weight / 0.4)

  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.text, 0.8 * strength)
  ctx.beginPath()
  ctx.arc(screen.x, screen.y, 11, 0, Math.PI * 2)
  ctx.moveTo(screen.x - 17, screen.y)
  ctx.lineTo(screen.x - 6, screen.y)
  ctx.moveTo(screen.x + 6, screen.y)
  ctx.lineTo(screen.x + 17, screen.y)
  ctx.moveTo(screen.x, screen.y - 17)
  ctx.lineTo(screen.x, screen.y - 6)
  ctx.moveTo(screen.x, screen.y + 6)
  ctx.lineTo(screen.x, screen.y + 17)
  ctx.stroke()

  if (compact) return
  const label = labels.probe.toUpperCase()
  ctx.font = `600 10px ${palette.mono}`
  setLetterSpacing(ctx, '0.08em')
  const labelWidth = ctx.measureText(label).width
  const labelX = Math.min(width - labelWidth - 10, screen.x + 20)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = withAlpha(palette.text, strength)
  ctx.fillText(label, labelX, screen.y + 22)
  setLetterSpacing(ctx, '0px')
}

export function render(ctx: CanvasRenderingContext2D, scene: Scene, mesh: Mesh, view: View): void {
  ctx.clearRect(0, 0, view.width, view.height)
  drawSlab(ctx, view)
  drawMesh(ctx, scene, mesh, view)
  drawScouts(ctx, scene, view)
  drawAnchors(ctx, scene, view)
  drawProbe(ctx, scene, view)
}
