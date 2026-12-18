import { trailOf, type Flow, type Frame } from '../lib/flow.ts'
import { loss, type Point } from '../lib/landscape.ts'
import { gait, type Walker } from '../lib/spider.ts'
import { onScreenHeading, toScreen, type View } from '../lib/view.ts'
import { withAlpha, type Palette } from './palette.ts'
import { drawSpiderSprite, type SpriteStyle } from './spiderSprite.ts'

export interface Labels {
  agent: string
  domains: readonly string[]
  step: string
}

export interface Stage {
  view: View
  compact: boolean
}

const FULL_TURN = Math.PI * 2
const SCOUT_BODY = 9
const COMPACT_SCOUT_BODY = 6.5
const AGENT_BODY = 17
const COMPACT_AGENT_BODY = 12
const TRAIL_POINTS = 28
const TRAIL_SPACING = 6
const TRAIL_ALPHAS: readonly number[] = [0.55, 0.36, 0.22, 0.1]
const EDGE = 10
const HALO_WIDTH = 4

export function setLetterSpacing(ctx: CanvasRenderingContext2D, spacing: string): void {
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing
}

function spriteStyle(palette: Palette, agent: boolean): SpriteStyle {
  return {
    limbs: withAlpha(palette.text, agent ? 0.95 : 0.85),
    body: withAlpha(palette.text, 0.95),
    head: palette.accent,
    width: agent ? 1.5 : 1.05,
  }
}

function knockout(ctx: CanvasRenderingContext2D, at: Point, radius: number, palette: Palette): void {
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
    trailOf(flow, index, frame.index, TRAIL_POINTS, TRAIL_SPACING).map((point) =>
      toScreen(stage.view, point.x, point.y),
    ),
  )
  const share = Math.ceil(TRAIL_POINTS / TRAIL_ALPHAS.length)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 1
  TRAIL_ALPHAS.forEach((alpha, bucket) => {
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
  const size = stage.compact ? COMPACT_SCOUT_BODY : SCOUT_BODY
  for (const scout of frame.scouts) drawSpider(ctx, scout, stage, size, palette, false, ambient)
}

function drawCallout(
  ctx: CanvasRenderingContext2D,
  index: number,
  at: Point,
  height: number,
  stage: Stage,
  palette: Palette,
  labels: Labels,
): void {
  const { view, compact } = stage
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

  const middle = view.width / 2
  const side = at.x < middle - view.width * 0.08 ? -1 : at.x > middle + view.width * 0.08 ? 1 : index % 2 === 0 ? -1 : 1
  const lift = at.y < view.height / 2 ? -1 : 1
  let elbowX = at.x + side * (compact ? 18 : 26)
  const elbowY = Math.min(
    view.height - EDGE,
    Math.max(titleSize + subtitleSize + 14, at.y + lift * (compact ? 34 : 50)),
  )
  const end = elbowX + side * block
  if (end < EDGE) elbowX += EDGE - end
  if (end > view.width - EDGE) elbowX -= end - (view.width - EDGE)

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
  const size = stage.compact ? COMPACT_AGENT_BODY : AGENT_BODY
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
    if (anchor) drawCallout(ctx, index, at, loss(frame.field, anchor.x, anchor.y), stage, palette, labels)
  })
}
