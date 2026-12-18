import { clamp01 } from './landscape.ts'

export function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount
}

export function smoothstep(start: number, end: number, value: number): number {
  const amount = clamp01((value - start) / (end - start))
  return amount * amount * (3 - 2 * amount)
}
