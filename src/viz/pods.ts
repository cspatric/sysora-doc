import { project, type Projected } from '../lib/camera.ts'
import { cubeCorners, tone, visibleFaces } from '../lib/cube.ts'
import type { PodFrame, Triple } from '../lib/fleet.ts'
import { FULL_TURN } from '../lib/geometry.ts'
import { vec, type Vec3 } from '../lib/vec3.ts'
import { toWorld } from '../lib/world.ts'
import { haloText, lineBetween, setLetterSpacing } from './draw.ts'
import { withAlpha } from './palette.ts'
import { pixelSize, type Viewpoint } from './viewpoint.ts'

export interface Placed {
  index: number
  frame: PodFrame
  centre: Vec3
  at: Projected
}

export const CUBE_HALF = 0.16
const ORIGIN = vec(0, 0, 0)
const RING = 0.26
const PULSE_RATE = 1.1

export function place(view: Pick<Viewpoint, 'camera'>, pods: readonly PodFrame[]): Placed[] {
  const placed: Placed[] = []
  pods.forEach((frame, index) => {
    if (frame.presence <= 0.01) return
    const centre = toWorld(frame.reading)
    const at = project(view.camera, centre)
    if (at) placed.push({ index, frame, centre, at })
  })
  return placed
}

export function drawVectors(ctx: CanvasRenderingContext2D, view: Viewpoint, placed: readonly Placed[]): void {
  const { camera, palette } = view
  ctx.lineCap = 'round'
  ctx.setLineDash([])
  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.text, 0.16)
  ctx.beginPath()
  for (const entry of placed) if (!entry.frame.flagged) lineBetween(ctx, camera, ORIGIN, entry.centre)
  ctx.stroke()

  ctx.lineWidth = 1.5
  ctx.strokeStyle = withAlpha(palette.accent, 0.9)
  ctx.beginPath()
  for (const entry of placed) if (entry.frame.flagged) lineBetween(ctx, camera, ORIGIN, entry.centre)
  ctx.stroke()
}

function drawCube(ctx: CanvasRenderingContext2D, view: Viewpoint, entry: Placed, focused: boolean): void {
  const { camera, palette } = view
  const { frame } = entry
  const fill = frame.flagged ? palette.accent : palette.text
  const edge = frame.flagged ? palette.hot : palette.text
  const corners = cubeCorners(entry.centre, CUBE_HALF).map((corner) => project(camera, corner))
  ctx.setLineDash([])
  ctx.lineJoin = 'round'
  ctx.lineWidth = focused || frame.flagged ? 1.3 : 1
  for (const face of visibleFaces(entry.centre, CUBE_HALF, camera.eye)) {
    const points = face.corners.map((corner) => corners[corner])
    if (points.some((point) => !point)) continue
    ctx.beginPath()
    for (const [at, point] of points.entries()) {
      if (!point) continue
      if (at === 0) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
    }
    ctx.closePath()
    const light = tone(face.normal)
    ctx.fillStyle = withAlpha(fill, (frame.flagged ? 0.3 + 0.5 * light : 0.08 + 0.3 * light) * frame.presence)
    ctx.fill()
    ctx.strokeStyle = withAlpha(edge, (frame.flagged ? 0.95 : focused ? 0.9 : 0.5) * frame.presence)
    ctx.stroke()
  }
}

export function drawCubes(ctx: CanvasRenderingContext2D, view: Viewpoint, placed: readonly Placed[], focus: ReadonlySet<number>): void {
  const farFirst = [...placed].sort((a, b) => b.at.depth - a.at.depth)
  for (const entry of farFirst) drawCube(ctx, view, entry, focus.has(entry.index))
}

export function drawRings(ctx: CanvasRenderingContext2D, view: Viewpoint, placed: readonly Placed[], time: number): void {
  const { palette } = view
  ctx.setLineDash([])
  ctx.lineWidth = 1.2
  for (const { at, frame } of placed) {
    if (frame.flagged) {
      const pulse = (time * PULSE_RATE) % 1
      ctx.strokeStyle = withAlpha(palette.accent, 0.55 * frame.presence)
      ctx.beginPath()
      ctx.arc(at.x, at.y, pixelSize(view, RING, at.depth), 0, FULL_TURN)
      ctx.stroke()
      ctx.strokeStyle = withAlpha(palette.accent, 0.7 * (1 - pulse) * frame.presence)
      ctx.beginPath()
      ctx.arc(at.x, at.y, pixelSize(view, RING * (1 + 1.1 * pulse), at.depth), 0, FULL_TURN)
      ctx.stroke()
    }
    if (frame.spawn < 1) {
      ctx.strokeStyle = withAlpha(palette.hot, 0.8 * (1 - frame.spawn))
      ctx.beginPath()
      ctx.arc(at.x, at.y, pixelSize(view, RING * (0.5 + 1.6 * frame.spawn), at.depth), 0, FULL_TURN)
      ctx.stroke()
    }
  }
}

export function drawTrail(ctx: CanvasRenderingContext2D, view: Viewpoint, readings: readonly Triple[]): void {
  const { camera, palette } = view
  const points = readings.map((reading) => project(camera, toWorld(reading)))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([])
  ctx.lineWidth = 1.8
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1]
    const to = points[index]
    if (!from || !to) continue
    ctx.strokeStyle = withAlpha(palette.accent, 0.75 * (index / (points.length - 1)) ** 1.3)
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  }
}

export function drawProjection(ctx: CanvasRenderingContext2D, view: Viewpoint, reading: Triple, flagged: boolean): void {
  const { camera, palette, compact } = view
  const pod = toWorld(reading)
  const floor = vec(pod.x, pod.y, 0)
  const feet = [vec(pod.x, 0, 0), vec(0, pod.y, 0), vec(0, 0, pod.z)]
  const strong = flagged ? palette.accent : palette.text

  ctx.lineCap = 'round'
  ctx.lineWidth = 1
  ctx.setLineDash([2, 4])
  ctx.strokeStyle = withAlpha(strong, flagged ? 0.6 : 0.42)
  ctx.beginPath()
  lineBetween(ctx, camera, pod, floor)
  lineBetween(ctx, camera, floor, feet[0] ?? floor)
  lineBetween(ctx, camera, floor, feet[1] ?? floor)
  lineBetween(ctx, camera, pod, feet[2] ?? pod)
  ctx.stroke()
  ctx.setLineDash([])

  const foot = project(camera, floor)
  if (foot) {
    ctx.strokeStyle = withAlpha(strong, 0.8)
    ctx.beginPath()
    ctx.arc(foot.x, foot.y, compact ? 2.5 : 3.5, 0, FULL_TURN)
    ctx.stroke()
  }

  if (compact) return
  ctx.font = `500 9px ${palette.mono}`
  setLetterSpacing(ctx, '0.02em')
  ctx.fillStyle = withAlpha(strong, 0.95)
  const halo = withAlpha(palette.background, 0.9)
  const marks: Array<{ at: Vec3; value: number; align: CanvasTextAlign; baseline: CanvasTextBaseline; dx: number; dy: number }> = [
    { at: feet[0] ?? floor, value: reading[0], align: 'center', baseline: 'top', dx: 0, dy: 8 },
    { at: feet[1] ?? floor, value: reading[2], align: 'right', baseline: 'middle', dx: -7, dy: 0 },
    { at: feet[2] ?? pod, value: reading[1], align: 'right', baseline: 'middle', dx: -7, dy: 0 },
  ]
  for (const mark of marks) {
    const at = project(camera, mark.at)
    if (!at) continue
    ctx.beginPath()
    ctx.arc(at.x, at.y, 2, 0, FULL_TURN)
    ctx.fill()
    ctx.textAlign = mark.align
    ctx.textBaseline = mark.baseline
    haloText(ctx, `${Math.round(mark.value * 100)}%`, at.x + mark.dx, at.y + mark.dy, withAlpha(strong, 0.95), halo)
  }
  setLetterSpacing(ctx, '0px')
}
