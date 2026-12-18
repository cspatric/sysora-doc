import { describe, expect, it } from 'vitest'
import {
  BOUNDS,
  clamp01,
  createRandom,
  descend,
  loss,
  lossSlope,
  modesAt,
  prepare,
  slope,
  value,
  type Mode,
} from './landscape.ts'

const single: Mode = { weight: 1, x: 0.3, y: -0.2, sigmaX: 0.5, sigmaY: 0.3, angle: 0.6 }
const quiet = { rate: 0.2, heat: 0, maxStep: 0.05 }

describe('value', () => {
  it('peaks at the center with the weight of the mode', () => {
    const field = prepare([single])
    expect(value(field, single.x, single.y)).toBeCloseTo(1, 12)
  })

  it('falls off with distance and sums modes', () => {
    const one = prepare([single])
    const two = prepare([single, single])
    expect(value(one, 1.5, 0.5)).toBeLessThan(0.05)
    expect(value(two, 0.5, 0)).toBeCloseTo(2 * value(one, 0.5, 0), 12)
  })
})

describe('slope', () => {
  it('vanishes at the center of a mode', () => {
    const gradient = slope(prepare([single]), single.x, single.y)
    expect(gradient.x).toBeCloseTo(0, 12)
    expect(gradient.y).toBeCloseTo(0, 12)
  })

  it('matches a central finite difference', () => {
    const field = prepare(modesAt(4.2))
    const step = 1e-5
    for (const [x, y] of [
      [-1.2, 0.1],
      [0.4, -0.5],
      [1.6, 0.6],
    ] as const) {
      const analytic = slope(field, x, y)
      const dx = (value(field, x + step, y) - value(field, x - step, y)) / (2 * step)
      const dy = (value(field, x, y + step) - value(field, x, y - step)) / (2 * step)
      expect(analytic.x).toBeCloseTo(dx, 6)
      expect(analytic.y).toBeCloseTo(dy, 6)
    }
  })
})

describe('loss', () => {
  it('is the negative log of the height and bottoms out at the weight of a mode', () => {
    const field = prepare([{ ...single, weight: 2 }])
    expect(loss(field, single.x, single.y)).toBeCloseTo(-Math.log(2), 12)
    expect(loss(field, single.x + 0.4, single.y)).toBeGreaterThan(loss(field, single.x, single.y))
  })

  it('stays finite where the height underflows', () => {
    const field = prepare([single])
    expect(Number.isFinite(loss(field, 40, 40))).toBe(true)
  })
})

describe('lossSlope', () => {
  it('matches a central finite difference of the loss', () => {
    const field = prepare(modesAt(7.5))
    const step = 1e-5
    for (const [x, y] of [
      [-1.3, 0.3],
      [0.5, -0.6],
      [1.2, 0.9],
      [0, 0],
    ] as const) {
      const analytic = lossSlope(field, x, y)
      const dx = (loss(field, x + step, y) - loss(field, x - step, y)) / (2 * step)
      const dy = (loss(field, x, y + step) - loss(field, x, y - step)) / (2 * step)
      expect(analytic.x).toBeCloseTo(dx, 5)
      expect(analytic.y).toBeCloseTo(dy, 5)
    }
  })

  it('points away from the nearest mode and grows with the distance', () => {
    const field = prepare([single])
    const near = lossSlope(field, single.x + 0.2, single.y)
    const far = lossSlope(field, single.x + 0.8, single.y)
    expect(Math.hypot(far.x, far.y)).toBeGreaterThan(Math.hypot(near.x, near.y))
    expect(far.x * 0.8).toBeGreaterThan(0)
  })
})

describe('descend', () => {
  it('converges on the nearest mode without noise', () => {
    const field = prepare([single])
    const random = createRandom(1)
    let point = { x: single.x + 0.8, y: single.y + 0.5 }
    const before = loss(field, point.x, point.y)
    for (let step = 0; step < 900; step += 1) point = descend(field, point, 0.016, { ...quiet, rate: 1.2 }, random)
    expect(loss(field, point.x, point.y)).toBeLessThan(before)
    expect(Math.hypot(point.x - single.x, point.y - single.y)).toBeLessThan(0.02)
  })

  it('keeps moving where the height is almost flat', () => {
    const field = prepare([single])
    const random = createRandom(3)
    const from = { x: single.x + 1.6, y: single.y + 0.9 }
    const next = descend(field, from, 0.05, { rate: 0.5, heat: 0, maxStep: 1 }, random)
    expect(Math.hypot(next.x - from.x, next.y - from.y)).toBeGreaterThan(0.01)
  })

  it('never leaves the plate', () => {
    const field = prepare([{ ...single, x: 5, y: 5 }])
    const random = createRandom(2)
    let point = { x: 0, y: 0 }
    for (let step = 0; step < 400; step += 1) {
      point = descend(field, point, 0.05, { rate: 30, heat: 0.5, maxStep: 1 }, random)
      expect(Math.abs(point.x)).toBeLessThanOrEqual(BOUNDS.halfWidth)
      expect(Math.abs(point.y)).toBeLessThanOrEqual(BOUNDS.halfDepth)
    }
  })
})

describe('createRandom', () => {
  it('repeats for a seed and stays in the unit interval', () => {
    const first = createRandom(7)
    const second = createRandom(7)
    for (let index = 0; index < 50; index += 1) {
      const draw = first.uniform()
      expect(draw).toBe(second.uniform())
      expect(draw).toBeGreaterThanOrEqual(0)
      expect(draw).toBeLessThan(1)
    }
  })

  it('draws gaussians with mean near zero and variance near one', () => {
    const random = createRandom(11)
    const draws = Array.from({ length: 20000 }, () => random.gaussian())
    const mean = draws.reduce((sum, draw) => sum + draw, 0) / draws.length
    const variance = draws.reduce((sum, draw) => sum + (draw - mean) ** 2, 0) / draws.length
    expect(Math.abs(mean)).toBeLessThan(0.03)
    expect(variance).toBeGreaterThan(0.95)
    expect(variance).toBeLessThan(1.05)
  })
})

describe('clamp01', () => {
  it('limits to the unit interval', () => {
    expect(clamp01(-3)).toBe(0)
    expect(clamp01(0.4)).toBe(0.4)
    expect(clamp01(7)).toBe(1)
  })
})
