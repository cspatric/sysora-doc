interface Point {
  x: number
  y: number
}

interface Ellipse {
  cx: number
  cy: number
  rx: number
  ry: number
}

export interface MarkGeometry {
  size: number
  strokeWidth: number
  legs: string
  abdomen: Ellipse
  head: { cx: number; cy: number; r: number }
  bounds: { x: number; y: number; width: number; height: number }
}

const SIZE = 64
const FIT = 56
const STROKE = 3
const LEFT_LEGS: readonly (readonly Point[])[] = [
  [
    { x: -4, y: -10 },
    { x: -13, y: -24 },
    { x: -25, y: -22 },
  ],
  [
    { x: -5.5, y: -5 },
    { x: -20, y: -15 },
    { x: -30, y: -8 },
  ],
  [
    { x: -5.5, y: 0 },
    { x: -20, y: 4 },
    { x: -29, y: 13 },
  ],
  [
    { x: -4.5, y: 5 },
    { x: -15, y: 15 },
    { x: -20, y: 28 },
  ],
]
const HEAD = { x: 0, y: -10.5, r: 5.3 }
const ABDOMEN: Ellipse = { cx: 0, cy: 6, rx: 7.2, ry: 10.6 }

function round(value: number): number {
  return Number(value.toFixed(2))
}

function build(): MarkGeometry {
  const legs = [...LEFT_LEGS, ...LEFT_LEGS.map((leg) => leg.map((point) => ({ x: -point.x, y: point.y })))]
  const reach = legs.flat()
  const half = STROKE / 2
  const minX = Math.min(Math.min(...reach.map((p) => p.x)) - half, HEAD.x - HEAD.r, ABDOMEN.cx - ABDOMEN.rx)
  const maxX = Math.max(Math.max(...reach.map((p) => p.x)) + half, HEAD.x + HEAD.r, ABDOMEN.cx + ABDOMEN.rx)
  const minY = Math.min(Math.min(...reach.map((p) => p.y)) - half, HEAD.y - HEAD.r, ABDOMEN.cy - ABDOMEN.ry)
  const maxY = Math.max(Math.max(...reach.map((p) => p.y)) + half, HEAD.y + HEAD.r, ABDOMEN.cy + ABDOMEN.ry)
  const scale = FIT / Math.max(maxX - minX, maxY - minY)
  const dx = SIZE / 2 - ((minX + maxX) / 2) * scale
  const dy = SIZE / 2 - ((minY + maxY) / 2) * scale
  const place = (point: Point): string => `${round(point.x * scale + dx)} ${round(point.y * scale + dy)}`

  return {
    size: SIZE,
    strokeWidth: round(STROKE * scale),
    legs: legs.map((leg) => leg.map((point, index) => `${index === 0 ? 'M' : 'L'}${place(point)}`).join('')).join(''),
    abdomen: {
      cx: round(ABDOMEN.cx * scale + dx),
      cy: round(ABDOMEN.cy * scale + dy),
      rx: round(ABDOMEN.rx * scale),
      ry: round(ABDOMEN.ry * scale),
    },
    head: { cx: round(HEAD.x * scale + dx), cy: round(HEAD.y * scale + dy), r: round(HEAD.r * scale) },
    bounds: {
      x: round(minX * scale + dx),
      y: round(minY * scale + dy),
      width: round((maxX - minX) * scale),
      height: round((maxY - minY) * scale),
    },
  }
}

export const mark: MarkGeometry = build()
