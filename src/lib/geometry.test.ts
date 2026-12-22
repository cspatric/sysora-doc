import { describe, expect, it } from 'vitest'
import { FULL_TURN, clamp01 } from './geometry.ts'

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
