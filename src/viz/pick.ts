import type { Point } from '../lib/geometry.ts'

export interface Candidate {
  index: number
  at: Point
  reach: number
}

export function nearest(candidates: readonly Candidate[], pointer: Point | null): number | null {
  if (!pointer) return null
  let best: number | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const candidate of candidates) {
    const distance = Math.hypot(candidate.at.x - pointer.x, candidate.at.y - pointer.y)
    if (distance <= candidate.reach && distance < bestDistance) {
      best = candidate.index
      bestDistance = distance
    }
  }
  return best
}
