import { describe, expect, it } from 'vitest'
import { BASELINE, HIGHEST, RANGE, SLOTS, SPREAD, WARN_Z } from './fleet.ts'
import { EDGES, FACES } from './cube.ts'
import { dot, length, sub, vec } from './vec3.ts'
import {
  AXIS_TIPS,
  BAND_HIGH,
  BAND_LOW,
  EXTENT,
  FLOOR_CORNERS,
  OVERSHOOT,
  PEAKS,
  WORLD,
  bandCorner,
  bandFace,
  toWorld,
} from './world.ts'

describe('toWorld', () => {
  it('puts cpu on x, io on y and memory up', () => {
    const point = toWorld([0.2, 0.4, 0.6])
    expect(point.x).toBeCloseTo(0.2 * WORLD, 9)
    expect(point.y).toBeCloseTo(0.6 * WORLD, 9)
    expect(point.z).toBeCloseTo(0.4 * WORLD, 9)
  })

  it('maps the end of the range to the end of the axes', () => {
    expect(toWorld([RANGE, RANGE, RANGE])).toEqual(vec(EXTENT, EXTENT, EXTENT))
  })
})

describe('AXIS_TIPS', () => {
  it('leaves each axis past the end of its range, in the order cpu, memory, io', () => {
    const [cpu, mem, io] = AXIS_TIPS
    expect(cpu).toEqual(vec(EXTENT + OVERSHOOT, 0, 0))
    expect(mem).toEqual(vec(0, 0, EXTENT + OVERSHOOT))
    expect(io).toEqual(vec(0, EXTENT + OVERSHOOT, 0))
  })
})

describe('the band', () => {
  it('surrounds the baseline by the warning distance on every axis', () => {
    for (const slot of SLOTS) {
      expect(BAND_LOW[slot]).toBeCloseTo(BASELINE[slot] - WARN_Z * SPREAD[slot], 12)
      expect(BAND_HIGH[slot]).toBeCloseTo(BASELINE[slot] + WARN_Z * SPREAD[slot], 12)
      expect(BAND_LOW[slot]).toBeGreaterThan(0)
      expect(BAND_HIGH[slot]).toBeLessThan(RANGE)
    }
  })

  it('has its corners at the low and high ends, one bit for each axis', () => {
    expect(bandCorner(0)).toEqual(toWorld(BAND_LOW))
    const far = toWorld(BAND_HIGH)
    const corner = bandCorner(7)
    expect(corner.x).toBeCloseTo(far.x, 9)
    expect(corner.y).toBeCloseTo(far.y, 9)
    expect(corner.z).toBeCloseTo(far.z, 9)
  })

  it('joins corners along the edges of a box, with the right length on each axis', () => {
    const sizes = [
      (BAND_HIGH[0] - BAND_LOW[0]) * WORLD,
      (BAND_HIGH[2] - BAND_LOW[2]) * WORLD,
      (BAND_HIGH[1] - BAND_LOW[1]) * WORLD,
    ]
    for (const [from, to] of EDGES) {
      const span = sub(bandCorner(to), bandCorner(from))
      const along = [Math.abs(span.x), Math.abs(span.y), Math.abs(span.z)]
      const moving = along.findIndex((value) => value > 1e-9)
      expect(along.filter((value) => value > 1e-9)).toHaveLength(1)
      expect(along[moving] ?? 0).toBeCloseTo(sizes[moving] ?? -1, 9)
      expect(length(span)).toBeCloseTo(sizes[moving] ?? -1, 9)
    }
  })

  it('names the face of each axis and side, with the normal on the matching world axis', () => {
    expect(FACES[bandFace(0, true)]?.normal).toEqual(vec(1, 0, 0))
    expect(FACES[bandFace(0, false)]?.normal).toEqual(vec(-1, 0, 0))
    expect(FACES[bandFace(1, true)]?.normal).toEqual(vec(0, 0, 1))
    expect(FACES[bandFace(1, false)]?.normal).toEqual(vec(0, 0, -1))
    expect(FACES[bandFace(2, true)]?.normal).toEqual(vec(0, 1, 0))
    expect(FACES[bandFace(2, false)]?.normal).toEqual(vec(0, -1, 0))
  })

  it('keeps the corners of a face on the side of the band its normal points to', () => {
    for (const slot of SLOTS) {
      for (const positive of [true, false]) {
        const face = FACES[bandFace(slot, positive)]
        if (!face) throw new Error('missing face')
        const middle = toWorld(BASELINE)
        for (const corner of face.corners) {
          const side = dot(face.normal, sub(bandCorner(corner), middle))
          expect(side).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('the figure', () => {
  it('puts the floor corners on the plane and the peaks inside the axes', () => {
    expect(FLOOR_CORNERS).toHaveLength(4)
    for (const corner of FLOOR_CORNERS) expect(corner.z).toBe(0)
    expect(PEAKS).toHaveLength(3)
    for (const peak of PEAKS) {
      for (const value of [peak.x, peak.y, peak.z]) {
        expect(value).toBeGreaterThan(0)
        expect(value).toBeLessThanOrEqual(HIGHEST * WORLD + 1e-9)
      }
    }
  })
})
