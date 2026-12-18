import { trailOf, type Flow, type Frame } from '../lib/flow.ts'
import { loss, type Point } from '../lib/landscape.ts'
import { gait, type Walker } from '../lib/spider.ts'
import { onScreenHeading, toScreen, type View } from '../lib/view.ts'
import { AGENT_BODY, FULL_TURN, SCOUT_BODY, TRAIL, drift } from './look.ts'
import { withAlpha, type Palette } from './palette.ts'
import { drawSpiderSprite, spriteStyle } from './spiderSprite.ts'

export interface Labels {
  agent: string
  domains: readonly string[]
  step: string
}

export interface Extent {
  width: number
  height: number
  compact: boolean
}

export interface Stage {
  view: View
  compact: boolean
}

const EDGE = 10
const HALO_WIDTH = 4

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

function drawSpider(
  ctx: CanvasRenderingContext2D,
  walker: Walker,
  stage: Stage,
  size: number,
  palette: Palette,
  agent: boolean,
  ambient: number,
): Point {
  const at = toScreen(stage.view, walker.x, walker.y)
  knockout(ctx, at, size * 1.25, palette)
  drawSpiderSprite(
    ctx,
    at.x,
    at.y,
    onScreenHeading(stage.view, walker.heading),
    size,
    gait(walker, ambient),
    spriteStyle(palette, agent),
  )
  return at
}

export function drawTrails(
  ctx: CanvasRenderingContext2D,
  flow: Flow,
  frame: Frame,
  stage: Stage,
  palette: Palette,
): void {
  const trails = frame.scouts.map((_, index) =>
    trailOf(flow, index, frame.index, TRAIL.points, TRAIL.spacing).map((point) =>
      toScreen(stage.view, point.x, point.y),
    ),
  )
  const share = Math.ceil(TRAIL.points / TRAIL.alphas.length)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1
  TRAIL.alphas.forEach((alpha, bucket) => {
    ctx.strokeStyle = withAlpha(palette.hot, alpha)
    ctx.beginPath()
    for (const trail of trails) {
      const from = Math.max(0, bucket * share - 1)
      const part = trail.slice(from, (bucket + 1) * share)
      const first = part[0]
      if (!first || part.length < 2) continue
      ctx.moveTo(first.x, first.y)
      for (let at = 1; at < part.length; at += 1) ctx.lineTo(part[at]?.x ?? first.x, part[at]?.y ?? first.y)
    }
    ctx.stroke()
  })
}

export function drawScouts(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  stage: Stage,
  palette: Palette,
  ambient: number,
): void {
  const size = stage.compact ? SCOUT_BODY.compact : SCOUT_BODY.full
  for (const scout of frame.scouts) drawSpider(ctx, scout, stage, size, palette, false, ambient)
}

export function drawCallout(
  ctx: CanvasRenderingContext2D,
  index: number,
  at: Point,
  height: number,
  extent: Extent,
  palette: Palette,
  labels: Labels,
  float: Point,
): void {
  const { compact } = extent
  const titleSize = compact ? 9 : 11
  const subtitleSize = compact ? 8 : 10
  const title = `${labels.agent} ${String(index + 1).padStart(2, '0')}`.toUpperCase()
  const subtitle = `${labels.domains[index] ?? ''} · L ${height.toFixed(2)}`

  ctx.font = `600 ${titleSize}px ${palette.mono}`
  setLetterSpacing(ctx, '0.08em')
  const titleWidth = ctx.measureText(title).width
  ctx.font = `400 ${subtitleSize}px ${palette.mono}`
  setLetterSpacing(ctx, '0.02em')
  const subtitleWidth = compact ? 0 : ctx.measureText(subtitle).width
  const block = Math.max(titleWidth, subtitleWidth) + 4

  const middle = extent.width / 2
  const side = at.x < middle - extent.width * 0.08 ? -1 : at.x > middle + extent.width * 0.08 ? 1 : index % 2 === 0 ? -1 : 1
  const lift = at.y < extent.height / 2 ? -1 : 1
  let elbowX = at.x + side * (compact ? 18 : 26) + float.x
  const elbowY = Math.min(
    extent.height - EDGE,
    Math.max(titleSize + subtitleSize + 14, at.y + lift * (compact ? 34 : 50) + float.y),
  )
  const end = elbowX + side * block
  if (end < EDGE) elbowX += EDGE - end
  if (end > extent.width - EDGE) elbowX -= end - (extent.width - EDGE)

  const halo = withAlpha(palette.background, 0.9)
  const leader = () => {
    ctx.beginPath()
    ctx.moveTo(at.x, at.y)
    ctx.lineTo(elbowX, elbowY)
    ctx.lineTo(elbowX + side * block, elbowY)
    ctx.stroke()
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = HALO_WIDTH
  ctx.strokeStyle = halo
  leader()
  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.hot, 0.7)
  leader()

  ctx.textAlign = side < 0 ? 'right' : 'left'
  ctx.textBaseline = 'alphabetic'
  const textX = elbowX + side
  ctx.font = `600 ${titleSize}px ${palette.mono}`
  setLetterSpacing(ctx, '0.08em')
  haloText(ctx, title, textX, elbowY - (compact ? 4 : subtitleSize + 7), palette.text, halo)
  if (!compact) {
    ctx.font = `400 ${subtitleSize}px ${palette.mono}`
    setLetterSpacing(ctx, '0.02em')
    haloText(ctx, subtitle, textX, elbowY - 5, palette.dim, halo)
  }
  setLetterSpacing(ctx, '0px')
}

export function haloText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, halo: string): void {
  ctx.lineJoin = 'round'
  ctx.lineWidth = HALO_WIDTH
  ctx.strokeStyle = halo
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

export function drawAgents(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  stage: Stage,
  palette: Palette,
  labels: Labels,
  ambient: number,
): void {
  const size = stage.compact ? AGENT_BODY.compact : AGENT_BODY.full
  const places = frame.anchors.map((anchor, index) => {
    const pulse = (ambient * 0.9 + index * 0.33) % 1
    const at = toScreen(stage.view, anchor.x, anchor.y)
    ctx.lineWidth = 1
    ctx.strokeStyle = withAlpha(palette.hot, 0.5 * (1 - pulse))
    ctx.beginPath()
    ctx.arc(at.x, at.y, size * 0.6 + pulse * size, 0, FULL_TURN)
    ctx.stroke()
    drawSpider(ctx, anchor, stage, size, palette, true, ambient)
    return at
  })
  places.forEach((at, index) => {
    const anchor = frame.anchors[index]
    if (!anchor) return
    const extent = { width: stage.view.width, height: stage.view.height, compact: stage.compact }
    drawCallout(ctx, index, at, loss(frame.field, anchor.x, anchor.y), extent, palette, labels, drift(index, ambient))
  })
}
