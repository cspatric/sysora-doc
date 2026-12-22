export interface Point {
  x: number
  y: number
}

export const FULL_TURN = Math.PI * 2

export function clamp01(input: number): number {
  return Math.min(1, Math.max(0, input))
}

export function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const span = dx * dx + dy * dy
  const along = span === 0 ? 0 : clamp01(((point.x - from.x) * dx + (point.y - from.y) * dy) / span)
  return Math.hypot(point.x - (from.x + along * dx), point.y - (from.y + along * dy))
}
