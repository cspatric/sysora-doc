import type { Point } from './landscape.ts'

export interface Joint {
  x: number
  y: number
  z: number
}

export interface Leg {
  hip: Joint
  knee: Joint
  foot: Joint
}

export interface Walker extends Point {
  heading: number
  stride: number
  vx: number
  vy: number
}

export interface Gait {
  phase: number
  reach: number
}

interface LegSpec {
  hipX: number
  footX: number
  footY: number
}

export const CYCLE_LENGTH = 0.28
export const MIN_SPEED = 0.55
export const FULL_SPEED = 1.4
export const MAX_TURN = 7
export const LEG_COUNT = 8

const MEMORY = 0.35
const IDLE_REACH = 0.3
const FIDGET_RATE = 1.6
const SWING = 0.16
const LIFT = 0.22
const HIP_HEIGHT = 0.1
const HIP_HALF_WIDTH = 0.07
const KNEE_HEIGHT = 0.55
const KNEE_OUT = 0.2
const TURN = Math.PI * 2

const LEG_SPECS: readonly LegSpec[] = [
  { hipX: 0.3, footX: 0.82, footY: 0.62 },
  { hipX: 0.14, footX: 0.42, footY: 0.95 },
  { hipX: -0.02, footX: -0.16, footY: 0.95 },
  { hipX: -0.18, footX: -0.74, footY: 0.7 },
]

const SIDES: readonly (1 | -1)[] = [1, -1]

export const ABDOMEN = { centre: -0.35, length: 0.31, breadth: 0.26 } as const
export const HEAD = { centre: 0.3, radius: 0.19 } as const

export function legs(phase: number, reach: number): Leg[] {
  return LEG_SPECS.flatMap((spec, pair) =>
    SIDES.map((side) => {
      const angle = phase + ((pair + (side > 0 ? 0 : 1)) % 2) * Math.PI
      const swing = reach * SWING * Math.sin(angle)
      const lift = reach * LIFT * Math.max(0, Math.cos(angle))
      const hip: Joint = { x: spec.hipX, y: side * HIP_HALF_WIDTH, z: HIP_HEIGHT }
      const foot: Joint = { x: spec.footX + swing, y: side * spec.footY, z: lift }
      const knee: Joint = {
        x: (hip.x + foot.x) / 2,
        y: (hip.y + foot.y) / 2 + side * KNEE_OUT,
        z: KNEE_HEIGHT + lift / 2,
      }
      return { hip, knee, foot }
    }),
  )
}

export function createWalker(point: Point, heading: number, stride = 0): Walker {
  return { x: point.x, y: point.y, heading, stride, vx: 0, vy: 0 }
}

function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

export function turnToward(from: number, to: number, limit: number): number {
  return wrap(from + Math.max(-limit, Math.min(limit, wrap(to - from))))
}

export function speedOf(walker: Walker): number {
  return Math.hypot(walker.vx, walker.vy)
}

export function stepWalker(walker: Walker, next: Point, dt: number): Walker {
  if (dt <= 0) return { ...walker, x: next.x, y: next.y }
  const blend = 1 - Math.exp(-dt / MEMORY)
  const vx = walker.vx + ((next.x - walker.x) / dt - walker.vx) * blend
  const vy = walker.vy + ((next.y - walker.y) / dt - walker.vy) * blend
  const speed = Math.hypot(vx, vy)
  const heading = speed >= MIN_SPEED ? turnToward(walker.heading, Math.atan2(vy, vx), MAX_TURN * dt) : walker.heading
  return { x: next.x, y: next.y, heading, stride: walker.stride + speed * dt, vx, vy }
}

export function separation(from: Point, others: readonly Point[], radius: number, push: number): Point {
  let x = 0
  let y = 0
  for (const other of others) {
    const dx = from.x - other.x
    const dy = from.y - other.y
    const distance = Math.hypot(dx, dy)
    if (distance === 0 || distance >= radius) continue
    const strength = (push * (1 - distance / radius)) / distance
    x += dx * strength
    y += dy * strength
  }
  return { x, y }
}

export function gait(walker: Walker, time: number): Gait {
  return {
    phase: (walker.stride / CYCLE_LENGTH) * TURN + time * FIDGET_RATE,
    reach: Math.min(1, IDLE_REACH + speedOf(walker) / FULL_SPEED),
  }
}
