import { describe, expect, it } from 'vitest'
import { gaussian, seeded } from './random.ts'

function draw(random: () => number, count: number): number[] {
  return Array.from({ length: count }, () => random())
}

describe('seeded', () => {
  it('repeats the same sequence for the same seed', () => {
    expect(draw(seeded(7), 20)).toEqual(draw(seeded(7), 20))
  })

  it('gives another sequence for another seed', () => {
    expect(draw(seeded(7), 20)).not.toEqual(draw(seeded(8), 20))
  })

  it('stays in the half-open unit interval', () => {
    for (const value of draw(seeded(3), 2000)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('gaussian', () => {
  it('has a mean near zero and a spread near one', () => {
    const random = seeded(11)
    const values = Array.from({ length: 6000 }, () => gaussian(random))
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
    expect(Math.abs(mean)).toBeLessThan(0.05)
    expect(Math.abs(Math.sqrt(variance) - 1)).toBeLessThan(0.05)
  })

  it('stays finite when the generator returns zero', () => {
    const zeros = [0, 0]
    const value = gaussian(() => zeros.shift() ?? 0)
    expect(Number.isFinite(value)).toBe(true)
  })
})
