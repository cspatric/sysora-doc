import { project, type Camera } from '../lib/camera.ts'
import type { Standing } from '../lib/spider3d.ts'
import type { Vec3 } from '../lib/vec3.ts'
import type { SpriteStyle } from './spiderSprite.ts'

const MIN_WIDTH = 0.6
const MAX_WIDTH = 2.6

function fillOutline(ctx: CanvasRenderingContext2D, camera: Camera, outline: readonly Vec3[], color: string): void {
  const points = outline.map((point) => project(camera, point))
  const first = points[0]
  if (!first || points.some((point) => point === null)) return
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(first.x, first.y)
  for (const point of points) if (point) ctx.lineTo(point.x, point.y)
  ctx.closePath()
  ctx.fill()
}

export function drawStanding(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  spider: Standing,
  depth: number,
  style: SpriteStyle,
): void {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, (style.width * camera.distance) / depth))
  ctx.strokeStyle = style.limbs
  ctx.beginPath()
  for (const limb of spider.limbs) {
    const hip = project(camera, limb.hip)
    const knee = project(camera, limb.knee)
    const foot = project(camera, limb.foot)
    if (!hip || !knee || !foot) continue
    ctx.moveTo(hip.x, hip.y)
    ctx.lineTo(knee.x, knee.y)
    ctx.lineTo(foot.x, foot.y)
  }
  ctx.stroke()
  fillOutline(ctx, camera, spider.abdomen, style.body)
  fillOutline(ctx, camera, spider.head, style.head)
}
