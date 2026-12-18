import type { Ray } from './camera.ts'
import { smoothstep } from './ease.ts'
import { BOUNDS, loss, lossSlope, type Kernel, type Point } from './landscape.ts'
import { along, normalize, type Vec3 } from './vec3.ts'

export const RELIEF = { scale: 0.3, cap: 3.4 } as const
export const PEAK = RELIEF.scale * RELIEF.cap
export const FLOOR_HEIGHT = -0.3
export const FADE = { start: 0.84, power: 4 } as const
export const FOG = { near: 1.2, far: 6, floor: 0.42 } as const

const OCCLUSION = { samples: 28, clearance: 0.02, tail: 0.94 } as const
const MARCH_STEPS = 110
const BISECTIONS = 16

export function elevation(value: number): number {
  return PEAK * Math.tanh(value / RELIEF.cap)
}

export function elevationRate(value: number): number {
  const level = Math.tanh(value / RELIEF.cap)
  return RELIEF.scale * (1 - level * level)
}

export function surfaceHeight(field: readonly Kernel[], x: number, y: number): number {
  return elevation(loss(field, x, y))
}

export function surfaceSlope(field: readonly Kernel[], x: number, y: number): Point {
  const rate = elevationRate(loss(field, x, y))
  const gradient = lossSlope(field, x, y)
  return { x: rate * gradient.x, y: rate * gradient.y }
}

export function surfaceNormal(field: readonly Kernel[], x: number, y: number): Vec3 {
  const slope = surfaceSlope(field, x, y)
  return normalize({ x: -slope.x, y: -slope.y, z: 1 })
}

export function surfacePoint(field: readonly Kernel[], x: number, y: number, lift = 0): Vec3 {
  return { x, y, z: surfaceHeight(field, x, y) + lift }
}

export function edgeFade(x: number, y: number): number {
  const reach =
    (Math.abs(x / BOUNDS.halfWidth) ** FADE.power + Math.abs(y / BOUNDS.halfDepth) ** FADE.power) ** (1 / FADE.power)
  return 1 - smoothstep(FADE.start, 1, reach)
}

export function fogAt(distance: number, focus: number): number {
  return FOG.floor + (1 - FOG.floor) * (1 - smoothstep(focus + FOG.near, focus + FOG.far, distance))
}

export function occluded(field: readonly Kernel[], from: Vec3, to: Vec3): boolean {
  for (let step = 1; step <= OCCLUSION.samples; step += 1) {
    const amount = (step / OCCLUSION.samples) * OCCLUSION.tail
    const x = from.x + (to.x - from.x) * amount
    const y = from.y + (to.y - from.y) * amount
    const z = from.z + (to.z - from.z) * amount
    if (surfaceHeight(field, x, y) > z + OCCLUSION.clearance) return true
  }
  return false
}

function span(origin: number, direction: number, low: number, high: number): [number, number] | null {
  if (Math.abs(direction) < 1e-12) return origin >= low && origin <= high ? [-Infinity, Infinity] : null
  const first = (low - origin) / direction
  const second = (high - origin) / direction
  return first < second ? [first, second] : [second, first]
}

function crossing(ray: Ray): [number, number] | null {
  const ranges = [
    span(ray.origin.x, ray.direction.x, -BOUNDS.halfWidth, BOUNDS.halfWidth),
    span(ray.origin.y, ray.direction.y, -BOUNDS.halfDepth, BOUNDS.halfDepth),
    span(ray.origin.z, ray.direction.z, FLOOR_HEIGHT, PEAK),
  ]
  let enter = 0
  let exit = Infinity
  for (const range of ranges) {
    if (range === null) return null
    enter = Math.max(enter, range[0])
    exit = Math.min(exit, range[1])
  }
  return enter < exit ? [enter, exit] : null
}

export function castRay(field: readonly Kernel[], ray: Ray): Vec3 | null {
  const range = crossing(ray)
  if (range === null) return null
  const [enter, exit] = range
  const clearance = (distance: number) => {
    const point = along(ray.origin, ray.direction, distance)
    return point.z - surfaceHeight(field, point.x, point.y)
  }

  if (clearance(enter) <= 0) return along(ray.origin, ray.direction, enter)
  let before = enter
  for (let step = 1; step <= MARCH_STEPS; step += 1) {
    const distance = enter + ((exit - enter) * step) / MARCH_STEPS
    if (clearance(distance) <= 0) {
      let low = before
      let high = distance
      for (let round = 0; round < BISECTIONS; round += 1) {
        const middle = (low + high) / 2
        if (clearance(middle) > 0) low = middle
        else high = middle
      }
      return along(ray.origin, ray.direction, (low + high) / 2)
    }
    before = distance
  }
  return null
}
