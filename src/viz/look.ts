import type { Point } from '../lib/landscape.ts'

export const FULL_TURN = Math.PI * 2

export const SCOUT_BODY = { full: 9, compact: 6.5 } as const
export const AGENT_BODY = { full: 17, compact: 12 } as const

export const TRAIL = { points: 28, spacing: 6, alphas: [0.55, 0.36, 0.22, 0.1] as readonly number[] } as const

export function drift(index: number, time: number): Point {
  return { x: Math.cos(time * 0.5 + index * 1.3) * 2.4, y: Math.sin(time * 0.8 + index * 2.1) * 3.2 }
}
