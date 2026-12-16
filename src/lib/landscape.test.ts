import { describe, expect, it } from 'vitest'
import {
  BOUNDS,
  CREST,
  HEIGHT,
  PEAK,
  PEAK_REACH,
  clamp01,
  climb,
  createRandom,
  fitCamera,
  isVisible,
  modesAt,
  prepare,
  project,
  slope,
  unproject,
  value,
  type Mode,
} from './landscape.ts'

const single: Mode = { weight: 1, x: 0.3, y: -0.2, sigmaX: 0.5, sigmaY: 0.3, angle: 0.6 }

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

  it('stays inside the height budget of the drawing', () => {
    for (const time of [0, 3, 9, 27, 81]) {
      const field = prepare(modesAt(time))
      let highest = 0
      for (let x = -BOUNDS.halfWidth; x <= BOUNDS.halfWidth; x += 0.1) {
        for (let y = -BOUNDS.halfDepth; y <= BOUNDS.halfDepth; y += 0.1) highest = Math.max(highest, value(field, x, y))
      }
      expect(highest).toBeLessThanOrEqual(PEAK)
    }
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

describe('climb', () => {
  it('converges on the nearest mode without noise', () => {
    const field = prepare([single])
    const random = createRandom(1)
    let point = { x: single.x + 0.8, y: single.y + 0.5 }
    const before = value(field, point.x, point.y)
    for (let step = 0; step < 600; step += 1) {
      point = climb(field, point, 0.016, { rate: 1.5, heat: 0, maxStep: 0.05 }, random)
    }
    expect(value(field, point.x, point.y)).toBeGreaterThan(before)
    expect(Math.hypot(point.x - single.x, point.y - single.y)).toBeLessThan(0.05)
  })

  it('never leaves the plate', () => {
    const field = prepare([{ ...single, x: 5, y: 5 }])
    const random = createRandom(2)
    let point = { x: 0, y: 0 }
    for (let step = 0; step < 400; step += 1) {
      point = climb(field, point, 0.05, { rate: 30, heat: 0.5, maxStep: 1 }, random)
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

describe('camera', () => {
  const camera = fitCamera(800, 400, 0.38, 0.55, { left: 20, right: 20, top: 60, bottom: 30 })

  it('keeps the whole plate and the highest crest inside the margins', () => {
    const inside = (x: number, y: number, z: number) => {
      const screen = project(camera, x, y, z)
      expect(screen.x).toBeGreaterThanOrEqual(20 - 1e-6)
      expect(screen.x).toBeLessThanOrEqual(780 + 1e-6)
      expect(screen.y).toBeGreaterThanOrEqual(60 - 1e-6)
      expect(screen.y).toBeLessThanOrEqual(370 + 1e-6)
    }
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        inside(x * BOUNDS.halfWidth, y * BOUNDS.halfDepth, -0.08)
        inside(x * BOUNDS.halfWidth * PEAK_REACH.x, y * BOUNDS.halfDepth * PEAK_REACH.y, HEIGHT * CREST)
      }
    }
  })

  it('inverts the projection on the ground plane', () => {
    for (const [x, y] of [
      [-1.8, -0.7],
      [0, 0],
      [2.1, 0.9],
    ] as const) {
      const screen = project(camera, x, y, 0)
      const back = unproject(camera, screen.x, screen.y)
      expect(back.x).toBeCloseTo(x, 9)
      expect(back.y).toBeCloseTo(y, 9)
    }
  })
})

describe('isVisible', () => {
  const camera = fitCamera(800, 400, 0, 0.5, { left: 0, right: 0, top: 0, bottom: 0 })
  const wall = prepare([{ weight: 1.4, x: 0, y: -0.5, sigmaX: 2, sigmaY: 0.25, angle: 0 }])

  it('hides a point that sits behind a ridge, and shows one in front of it', () => {
    expect(isVisible(wall, camera, 0, 0.1, 0)).toBe(false)
    expect(isVisible(wall, camera, 0, -1.1, 0)).toBe(true)
  })

  it('shows a point that rides on the surface at the top of the ridge', () => {
    expect(isVisible(wall, camera, 0, -0.5, HEIGHT * value(wall, 0, -0.5))).toBe(true)
  })
})

describe('clamp01', () => {
  it('limits to the unit interval', () => {
    expect(clamp01(-3)).toBe(0)
    expect(clamp01(0.4)).toBe(0.4)
    expect(clamp01(7)).toBe(1)
  })
})
