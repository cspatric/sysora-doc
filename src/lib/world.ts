import { BASELINE, HIGHEST, RANGE, SLOTS, SPREAD, WARN_Z, triple, type Slot, type Triple } from './fleet.ts'
import { vec, type Vec3 } from './vec3.ts'

export const WORLD = 5
export const EXTENT = RANGE * WORLD
export const OVERSHOOT = 0.3

export const AXIS_TIPS: readonly [Vec3, Vec3, Vec3] = [
  vec(EXTENT + OVERSHOOT, 0, 0),
  vec(0, 0, EXTENT + OVERSHOOT),
  vec(0, EXTENT + OVERSHOOT, 0),
]

export const BAND_LOW: Triple = triple((slot) => BASELINE[slot] - WARN_Z * SPREAD[slot])
export const BAND_HIGH: Triple = triple((slot) => BASELINE[slot] + WARN_Z * SPREAD[slot])

export function toWorld(reading: Triple): Vec3 {
  return vec(reading[0] * WORLD, reading[2] * WORLD, reading[1] * WORLD)
}

export function bandCorner(index: number): Vec3 {
  const pick = (slot: Slot, bit: number) => ((index & bit) === 0 ? BAND_LOW[slot] : BAND_HIGH[slot])
  return vec(pick(0, 1) * WORLD, pick(2, 2) * WORLD, pick(1, 4) * WORLD)
}

export function bandFace(slot: Slot, positive: boolean): number {
  const axis = slot === 0 ? 0 : slot === 1 ? 2 : 1
  return axis * 2 + (positive ? 0 : 1)
}

export const FLOOR_CORNERS: readonly Vec3[] = [vec(0, 0, 0), vec(EXTENT, 0, 0), vec(EXTENT, EXTENT, 0), vec(0, EXTENT, 0)]

export const PEAKS: readonly Vec3[] = SLOTS.map((slot) => toWorld(triple((other) => (other === slot ? HIGHEST : BASELINE[other]))))
