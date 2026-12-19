import type { Point } from '../lib/landscape.ts'
import { FULL_TURN } from './look.ts'
import { withAlpha, type Palette } from './palette.ts'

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
