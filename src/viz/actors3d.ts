import { project, type Projected } from '../lib/camera.ts'
import { trailOf, type Flow, type Frame } from '../lib/flow.ts'
import { loss } from '../lib/landscape.ts'
import { gait, type Walker } from '../lib/spider.ts'
import { stand, type Standing } from '../lib/spider3d.ts'
import { surfacePoint } from '../lib/terrain.ts'
import { add, scale } from '../lib/vec3.ts'
import { drawCallout, knockout, type Labels } from './actors.ts'
import { AGENT_BODY, FULL_TURN, SCOUT_BODY, TRAIL, drift } from './look.ts'
import { withAlpha } from './palette.ts'
import { pixelSize, visible, worldSize, type Scene } from './scene.ts'
import { spriteStyle } from './spiderSprite.ts'
import { drawStanding } from './spiderSprite3d.ts'

interface Actor {
  spider: Standing
  agent: boolean
  at: Projected
  size: number
}

const SILK_LIFT = 0.014
const RING_LIFT = 0.012
const RING_POINTS = 44
const CLEARANCE = 0.45
const HALO_REACH = 1.25

function bodyPixels(scene: Scene, agent: boolean): number {
  const body = agent ? AGENT_BODY : SCOUT_BODY
  return scene.compact ? body.compact : body.full
}

function runs(points: readonly (Projected | null)[], from: number, to: number, ctx: CanvasRenderingContext2D): void {
  let pen = false
  for (let index = Math.max(1, from); index < Math.min(to, points.length); index += 1) {
    const a = points[index - 1]
    const b = points[index]
    if (!a || !b) {
      pen = false
      continue
    }
    if (!pen) ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    pen = true
  }
}

export function drawTrails3d(ctx: CanvasRenderingContext2D, scene: Scene, flow: Flow, frame: Frame): void {
  const { field, palette } = scene
  const trails = frame.scouts.map((_, index) =>
    trailOf(flow, index, frame.index, TRAIL.points, TRAIL.spacing).map((point) =>
      visible(scene, surfacePoint(field, point.x, point.y, SILK_LIFT)),
    ),
  )
  const share = Math.ceil(TRAIL.points / TRAIL.alphas.length)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1
  TRAIL.alphas.forEach((alpha, bucket) => {
    ctx.strokeStyle = withAlpha(palette.hot, alpha)
    ctx.beginPath()
    for (const trail of trails) runs(trail, bucket * share, (bucket + 1) * share, ctx)
    ctx.stroke()
  })
}

export function drawRings3d(ctx: CanvasRenderingContext2D, scene: Scene, frame: Frame, ambient: number): void {
  const { field, palette } = scene
  const size = worldSize(scene, bodyPixels(scene, true))
  ctx.lineWidth = 1
  ctx.lineCap = 'round'
  frame.anchors.forEach((anchor, index) => {
    const pulse = (ambient * 0.9 + index * 0.33) % 1
    const radius = size * (0.6 + pulse)
    const ring = Array.from({ length: RING_POINTS + 1 }, (_, step) => {
      const angle = (step / RING_POINTS) * FULL_TURN
      return visible(scene, surfacePoint(field, anchor.x + Math.cos(angle) * radius, anchor.y + Math.sin(angle) * radius, RING_LIFT))
    })
    ctx.strokeStyle = withAlpha(palette.hot, 0.5 * (1 - pulse))
    ctx.beginPath()
    runs(ring, 1, ring.length, ctx)
    ctx.stroke()
  })
}

function actorOf(scene: Scene, walker: Walker, agent: boolean, ambient: number): Actor | null {
  const size = worldSize(scene, bodyPixels(scene, agent))
  const spider = stand(scene.field, walker, size, gait(walker, ambient))
  const at = visible(scene, add(spider.origin, scale(spider.normal, size * CLEARANCE)))
  return at === null ? null : { spider, agent, at, size }
}

export function drawSpiders3d(ctx: CanvasRenderingContext2D, scene: Scene, frame: Frame, ambient: number): void {
  const { camera, palette } = scene
  const actors = [
    ...frame.scouts.map((walker) => actorOf(scene, walker, false, ambient)),
    ...frame.anchors.map((walker) => actorOf(scene, walker, true, ambient)),
  ]
    .filter((actor): actor is Actor => actor !== null)
    .sort((a, b) => b.at.depth - a.at.depth)

  for (const { spider, agent, at, size } of actors) {
    knockout(ctx, at, pixelSize(scene, size, at.depth) * HALO_REACH, palette)
    drawStanding(ctx, camera, spider, at.depth, spriteStyle(palette, agent))
  }
}

export function drawCallouts3d(ctx: CanvasRenderingContext2D, scene: Scene, frame: Frame, labels: Labels, time: number): void {
  const { camera, field, palette, compact } = scene
  const size = worldSize(scene, bodyPixels(scene, true))
  const extent = { width: camera.width, height: camera.height, compact }
  frame.anchors.forEach((anchor, index) => {
    const at = project(camera, surfacePoint(field, anchor.x, anchor.y, size * CLEARANCE))
    if (at) drawCallout(ctx, index, at, loss(field, anchor.x, anchor.y), extent, palette, labels, drift(index, time))
  })
}
