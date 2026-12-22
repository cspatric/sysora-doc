import { project, type Camera } from '../lib/camera.ts'
import { EDGES, FACES, type Face } from '../lib/cube.ts'
import { BASELINE } from '../lib/fleet.ts'
import { vec } from '../lib/vec3.ts'
import { bandCorner, toWorld } from '../lib/world.ts'
import { lineBetween } from './draw.ts'
import { withAlpha } from './palette.ts'
import type { Viewpoint } from './viewpoint.ts'

const CROSS = 0.16

function traceFace(ctx: CanvasRenderingContext2D, camera: Camera, face: Face): boolean {
  const corners = face.corners.map((corner) => project(camera, bandCorner(corner)))
  ctx.beginPath()
  for (const [at, point] of corners.entries()) {
    if (!point) return false
    if (at === 0) ctx.moveTo(point.x, point.y)
    else ctx.lineTo(point.x, point.y)
  }
  ctx.closePath()
  return true
}

export function drawBand(ctx: CanvasRenderingContext2D, view: Viewpoint, lit: readonly number[], pulse: number): void {
  const { camera, palette } = view
  ctx.lineWidth = 1
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([3, 4])
  ctx.strokeStyle = withAlpha(palette.dim, 0.46)
  ctx.beginPath()
  for (const [from, to] of EDGES) lineBetween(ctx, camera, bandCorner(from), bandCorner(to))
  ctx.stroke()
  ctx.setLineDash([])

  for (const index of lit) {
    const face = FACES[index]
    if (!face || !traceFace(ctx, camera, face)) continue
    ctx.fillStyle = withAlpha(palette.accent, 0.04 + 0.06 * pulse)
    ctx.fill()
    ctx.lineWidth = 1.4
    ctx.strokeStyle = withAlpha(palette.accent, 0.5 + 0.4 * pulse)
    ctx.stroke()
  }
}

export function drawBaseline(ctx: CanvasRenderingContext2D, view: Viewpoint): void {
  const { camera, palette } = view
  const centre = toWorld(BASELINE)
  ctx.lineWidth = 1
  ctx.lineCap = 'round'
  ctx.setLineDash([])
  ctx.strokeStyle = withAlpha(palette.text, 0.4)
  ctx.beginPath()
  lineBetween(ctx, camera, vec(centre.x - CROSS, centre.y, centre.z), vec(centre.x + CROSS, centre.y, centre.z))
  lineBetween(ctx, camera, vec(centre.x, centre.y - CROSS, centre.z), vec(centre.x, centre.y + CROSS, centre.z))
  lineBetween(ctx, camera, vec(centre.x, centre.y, centre.z - CROSS), vec(centre.x, centre.y, centre.z + CROSS))
  ctx.stroke()
}
