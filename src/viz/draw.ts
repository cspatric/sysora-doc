import { project, type Camera, type Projected } from '../lib/camera.ts'
import { FULL_TURN, type Point } from '../lib/geometry.ts'
import type { Vec3 } from '../lib/vec3.ts'
import { withAlpha, type Palette } from './palette.ts'

const HALO_WIDTH = 4
const HEAD_ANGLE = 0.46

export function setLetterSpacing(ctx: CanvasRenderingContext2D, spacing: string): void {
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing
}

export function knockout(ctx: CanvasRenderingContext2D, at: Point, radius: number, palette: Palette): void {
  const fade = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius)
  fade.addColorStop(0, withAlpha(palette.background, 0.82))
  fade.addColorStop(0.6, withAlpha(palette.background, 0.5))
  fade.addColorStop(1, withAlpha(palette.background, 0))
  ctx.fillStyle = fade
  ctx.beginPath()
  ctx.arc(at.x, at.y, radius, 0, FULL_TURN)
  ctx.fill()
}

export function haloText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, halo: string): void {
  ctx.lineJoin = 'round'
  ctx.lineWidth = HALO_WIDTH
  ctx.strokeStyle = halo
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

export function lineBetween(ctx: CanvasRenderingContext2D, camera: Camera, from: Vec3, to: Vec3): [Projected, Projected] | null {
  const a = project(camera, from)
  const b = project(camera, to)
  if (!a || !b) return null
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  return [a, b]
}

export function arrowHead(ctx: CanvasRenderingContext2D, from: Point, to: Point, size: number): void {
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
