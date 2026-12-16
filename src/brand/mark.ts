interface Point {
  x: number
  y: number
}

export interface MarkGeometry {
  size: number
  body: string
  head: { cx: number; cy: number; r: number }
  bounds: { x: number; y: number; width: number; height: number }
}

const SIZE = 64
const RADIUS = 12
const TOP_CENTER: Point = { x: 32, y: 20 }
const BOTTOM_CENTER: Point = { x: 32, y: 44 }
const SPAN = (235 * Math.PI) / 180
const ARC = SPAN * RADIUS
const LENGTH = 2 * ARC
const HEAD_ANGLE = -1.5 * Math.PI + SPAN
const STEPS = 64
const HEAD_WIDTH = 10.5
const TAIL_WIDTH = 5
const HEAD_RADIUS = 5.8

function angleAt(distance: number): number {
  return distance <= ARC ? HEAD_ANGLE - distance / RADIUS : -Math.PI / 2 + (distance - ARC) / RADIUS
}

function pointAt(distance: number): Point {
  const angle = angleAt(distance)
  const center = distance <= ARC ? TOP_CENTER : BOTTOM_CENTER
  return { x: center.x + RADIUS * Math.cos(angle), y: center.y + RADIUS * Math.sin(angle) }
}

function directionAt(distance: number): Point {
  const angle = angleAt(distance)
  return distance <= ARC ? { x: Math.sin(angle), y: -Math.cos(angle) } : { x: -Math.sin(angle), y: Math.cos(angle) }
}

function widthAt(distance: number): number {
  return HEAD_WIDTH - (HEAD_WIDTH - TAIL_WIDTH) * (distance / LENGTH)
}

function round(value: number): number {
  return Number(value.toFixed(2))
}

function outline(): { left: Point[]; right: Point[] } {
  const left: Point[] = []
  const right: Point[] = []
  for (let step = 0; step <= STEPS; step += 1) {
    const distance = (LENGTH * step) / STEPS
    const point = pointAt(distance)
    const direction = directionAt(distance)
    const half = widthAt(distance) / 2
    left.push({ x: point.x - direction.y * half, y: point.y + direction.x * half })
    right.push({ x: point.x + direction.y * half, y: point.y - direction.x * half })
  }
  return { left, right }
}

function build(): MarkGeometry {
  const { left, right } = outline()
  const headCenter = pointAt(0)
  const all = [...left, ...right]
  const minX = Math.min(...all.map((p) => p.x), headCenter.x - HEAD_RADIUS)
  const maxX = Math.max(...all.map((p) => p.x), headCenter.x + HEAD_RADIUS)
  const minY = Math.min(...all.map((p) => p.y), headCenter.y - HEAD_RADIUS)
  const maxY = Math.max(...all.map((p) => p.y), headCenter.y + HEAD_RADIUS)
  const dx = SIZE / 2 - (minX + maxX) / 2
  const dy = SIZE / 2 - (minY + maxY) / 2
  const place = (p: Point): string => `${round(p.x + dx)} ${round(p.y + dy)}`

  const tailRadius = round(TAIL_WIDTH / 2)
  const commands = [
    `M${place(left[0] as Point)}`,
    ...left.slice(1).map((p) => `L${place(p)}`),
    `A${tailRadius} ${tailRadius} 0 0 0 ${place(right[STEPS] as Point)}`,
    ...right
      .slice(0, STEPS)
      .reverse()
      .map((p) => `L${place(p)}`),
    'Z',
  ]

  return {
    size: SIZE,
    body: commands.join(''),
    head: { cx: round(headCenter.x + dx), cy: round(headCenter.y + dy), r: HEAD_RADIUS },
    bounds: { x: round(minX + dx), y: round(minY + dy), width: round(maxX - minX), height: round(maxY - minY) },
  }
}

export const mark: MarkGeometry = build()
