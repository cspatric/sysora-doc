import { describe, expect, it } from 'vitest'
import { FULL_TURN, clamp01, distanceToSegment } from './geometry.ts'

describe('clamp01', () => {
  it('keeps values inside the unit interval as they are', () => {
    expect(clamp01(0)).toBe(0)
    expect(clamp01(0.25)).toBe(0.25)
    expect(clamp01(1)).toBe(1)
  })

  it('pins values outside the interval to its ends', () => {
    expect(clamp01(-3)).toBe(0)
    expect(clamp01(7.5)).toBe(1)
  })
})

describe('FULL_TURN', () => {
  it('is one turn in radians', () => {
    expect(FULL_TURN).toBeCloseTo(6.283185307, 8)
  })
})

describe('distanceToSegment', () => {
  const from = { x: 0, y: 0 }
  const to = { x: 10, y: 0 }

  it('measures the perpendicular distance for a point beside the segment', () => {
    expect(distanceToSegment({ x: 4, y: 3 }, from, to)).toBeCloseTo(3, 12)
    expect(distanceToSegment({ x: 4, y: -3 }, from, to)).toBeCloseTo(3, 12)
  })

  it('measures the distance to the nearest end for a point past the segment', () => {
    expect(distanceToSegment({ x: -3, y: 4 }, from, to)).toBeCloseTo(5, 12)
    expect(distanceToSegment({ x: 13, y: 4 }, from, to)).toBeCloseTo(5, 12)
  })

  it('is zero for a point on the segment', () => {
    expect(distanceToSegment({ x: 6, y: 0 }, from, to)).toBe(0)
  })

  it('falls back to the point distance for a segment that is a single point', () => {
    expect(distanceToSegment({ x: 3, y: 4 }, from, from)).toBeCloseTo(5, 12)
  })
})
