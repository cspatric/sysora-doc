export interface Point {
  x: number
  y: number
}

export const FULL_TURN = Math.PI * 2

export function clamp01(input: number): number {
  return Math.min(1, Math.max(0, input))
}
