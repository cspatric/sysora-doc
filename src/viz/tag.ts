import { distanceToSegment, type Point } from '../lib/geometry.ts'
import { haloText, setLetterSpacing } from './draw.ts'
import { withAlpha, type Palette } from './palette.ts'

export interface Tag {
  title: string
  subtitle: string
  flagged: boolean
}

export interface Extent {
  width: number
  height: number
  compact: boolean
}

export interface Obstacle extends Point {
  weight: number
  radius?: number
}

export interface Size {
  width: number
  height: number
}

type Direction = 1 | -1

export interface Drawn {
  footprint: Obstacle[]
  choice: Choice
}

export interface Choice {
  side: Direction
  lift: Direction
  far: boolean
}

export interface Placement {
  side: Direction
  elbow: Point
  end: number
  choice: Choice
}

export const EDGE = 10
export const CEILING = 70
const HALO_WIDTH = 4
const SIDE_BAND = 0.08
const SWITCH_COST = 2
const PAD = 5
const LEADER_CLEARANCE = 5
const SELF_CLEARANCE = 14
const FOOTPRINT_STEP = 14
const FOOTPRINT_WEIGHT = 4
const FAR_COST = 1
const LEADER_SHARE = 0.5
const RISES = { regular: [50, 96], compact: [34, 60] } as const

function flip(direction: Direction): Direction {
  return direction === 1 ? -1 : 1
}

function layout(at: Point, width: number, extent: Extent, top: number, choice: Choice): Placement {
  const [near, far] = extent.compact ? RISES.compact : RISES.regular
  const { side, lift } = choice
  let elbowX = at.x + side * (extent.compact ? 18 : 26)
  const elbowY = Math.min(extent.height - EDGE, Math.max(top, at.y + lift * (choice.far ? far : near)))
  const end = elbowX + side * width
  if (end < EDGE) elbowX += EDGE - end
  if (end > extent.width - EDGE) elbowX -= end - (extent.width - EDGE)
  return { side, elbow: { x: elbowX, y: elbowY }, end: elbowX + side * width, choice }
}

function distance(from: Choice, to: Choice): number {
  return SWITCH_COST * ((from.side === to.side ? 0 : 1) + (from.lift === to.lift ? 0 : 1)) + (from.far === to.far ? 0 : FAR_COST)
}

function crowding(placement: Placement, at: Point, height: number, obstacles: readonly Obstacle[]): number {
  const left = Math.min(placement.elbow.x, placement.end) - PAD
  const right = Math.max(placement.elbow.x, placement.end) + PAD
  const top = placement.elbow.y - height - PAD
  const bottom = placement.elbow.y + PAD
  let cost = 0
  for (const obstacle of obstacles) {
    if (Math.hypot(obstacle.x - at.x, obstacle.y - at.y) < SELF_CLEARANCE) continue
    const radius = obstacle.radius ?? 0
    const inside =
      obstacle.x >= left - radius && obstacle.x <= right + radius && obstacle.y >= top - radius && obstacle.y <= bottom + radius
    if (inside) cost += obstacle.weight
    else if (distanceToSegment(obstacle, at, placement.elbow) < LEADER_CLEARANCE + radius) cost += obstacle.weight * LEADER_SHARE
  }
  return cost
}

export function footprint(placement: Placement, size: Size): Obstacle[] {
  const near = Math.min(placement.elbow.x, placement.end)
  const far = Math.max(placement.elbow.x, placement.end)
  const rows = [placement.elbow.y - size.height * 0.75, placement.elbow.y - size.height * 0.25]
  const points: Obstacle[] = []
  for (let x = near; x < far + FOOTPRINT_STEP; x += FOOTPRINT_STEP) {
    for (const y of rows) points.push({ x: Math.min(x, far), y, weight: FOOTPRINT_WEIGHT })
  }
  return points
}

export function placeTag(
  at: Point,
  size: Size,
  extent: Extent,
  slot: number,
  top: number,
  obstacles: readonly Obstacle[] = [],
  previous?: Choice,
): Placement {
  const middle = extent.width / 2
  const outward = at.x < middle - extent.width * SIDE_BAND ? -1 : at.x > middle + extent.width * SIDE_BAND ? 1 : null
  const preferred: Choice = previous ?? {
    side: outward ?? (slot % 2 === 0 ? -1 : 1),
    lift: at.y < extent.height / 2 ? -1 : 1,
    far: false,
  }
  let best = layout(at, size.width, extent, top, preferred)
  let lowest = crowding(best, at, size.height, obstacles)
  if (lowest === 0) return best
  for (const side of [preferred.side, flip(preferred.side)]) {
    for (const lift of [preferred.lift, flip(preferred.lift)]) {
      for (const far of [preferred.far, !preferred.far]) {
        const choice: Choice = { side, lift, far }
        if (side === preferred.side && lift === preferred.lift && far === preferred.far) continue
        const placement = layout(at, size.width, extent, top, choice)
        const cost = crowding(placement, at, size.height, obstacles) + distance(choice, preferred)
        if (cost < lowest) {
          best = placement
          lowest = cost
        }
      }
    }
  }
  return best
}

export function drawTag(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  tag: Tag,
  at: Point,
  extent: Extent,
  slot: number,
  obstacles: readonly Obstacle[] = [],
  previous?: Choice,
): Drawn {
  const { compact } = extent
  const titleSize = compact ? 9 : 11
  const subtitleSize = compact ? 8 : 10

  ctx.font = `600 ${titleSize}px ${palette.mono}`
  setLetterSpacing(ctx, '0.04em')
  const titleWidth = ctx.measureText(tag.title).width
  let subtitleWidth = 0
  if (!compact) {
    ctx.font = `400 ${subtitleSize}px ${palette.mono}`
    setLetterSpacing(ctx, '0.02em')
    subtitleWidth = ctx.measureText(tag.subtitle).width
  }
  const size: Size = {
    width: Math.max(titleWidth, subtitleWidth) + 4,
    height: compact ? titleSize + 3 : titleSize + subtitleSize + 6,
  }
  const top = compact ? titleSize + subtitleSize + 14 : CEILING
  const placement = placeTag(at, size, extent, slot, top, obstacles, previous)
  const { side, elbow, end } = placement

  const halo = withAlpha(palette.background, 0.9)
  const leader = () => {
    ctx.beginPath()
    ctx.moveTo(at.x, at.y)
    ctx.lineTo(elbow.x, elbow.y)
    ctx.lineTo(end, elbow.y)
    ctx.stroke()
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([])
  ctx.lineWidth = HALO_WIDTH
  ctx.strokeStyle = halo
  leader()
  ctx.lineWidth = 1
  ctx.strokeStyle = tag.flagged ? withAlpha(palette.accent, 0.85) : withAlpha(palette.dim, 0.8)
  leader()

  ctx.textAlign = side < 0 ? 'right' : 'left'
  ctx.textBaseline = 'alphabetic'
  const textX = elbow.x + side
  ctx.font = `600 ${titleSize}px ${palette.mono}`
  setLetterSpacing(ctx, '0.04em')
  haloText(ctx, tag.title, textX, elbow.y - (compact ? 4 : subtitleSize + 7), palette.text, halo)
  if (!compact) {
    ctx.font = `400 ${subtitleSize}px ${palette.mono}`
    setLetterSpacing(ctx, '0.02em')
    haloText(ctx, tag.subtitle, textX, elbow.y - 5, tag.flagged ? palette.accent : palette.dim, halo)
  }
  setLetterSpacing(ctx, '0px')
  return { footprint: footprint(placement, size), choice: placement.choice }
}
