import { describe, expect, it } from 'vitest'
import {
  FLEE_RADIUS,
  GONE,
  LINGER,
  MARGIN,
  advanceCrawler,
  isGone,
  spawnCrawler,
  wanderTarget,
  type Bounds,
  type Crawler,
  type Stimulus,
} from './crawler'
import { createWalker } from './spider'

const BOUNDS: Bounds = { width: 25, height: 14 }
const DT = 1 / 60

function scrolling(scrollSpeed: number): Stimulus {
  return { scrollSpeed, pointer: null, suppressed: false }
}

function resting(at = { x: 10, y: 7 }): Crawler {
  return { walker: createWalker(at, 0), clock: 0, quiet: 0, presence: 1, speed: 0 }
}

function run(start: Crawler, stimulus: Stimulus, seconds: number, bounds: Bounds = BOUNDS) {
  let state = start
  let path = 0
  for (let frame = 0; frame < Math.round(seconds / DT); frame += 1) {
    const before = state.walker
    state = advanceCrawler(state, stimulus, bounds, DT)
    path += Math.hypot(state.walker.x - before.x, state.walker.y - before.y)
  }
  return { state, path }
}

function seeded(): () => number {
  let seed = 12345
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

describe('wanderTarget', () => {
  it('stays inside the bounds for a long time', () => {
    for (let clock = 0; clock < 600; clock += 0.5) {
      const point = wanderTarget(clock, BOUNDS)
      expect(point.x).toBeGreaterThan(0)
      expect(point.x).toBeLessThan(BOUNDS.width)
      expect(point.y).toBeGreaterThan(0)
      expect(point.y).toBeLessThan(BOUNDS.height)
    }
  })
})

describe('spawnCrawler', () => {
  it('starts hidden at an edge, facing the page', () => {
    for (let trial = 0; trial < 20; trial += 1) {
      const crawler = spawnCrawler(BOUNDS, seeded())
      expect(crawler.presence).toBe(0)
      expect(isGone(crawler)).toBe(true)
      const atLeft = crawler.walker.x <= MARGIN + 1e-9
      const atRight = crawler.walker.x >= BOUNDS.width - MARGIN - 1e-9
      expect(atLeft || atRight).toBe(true)
      expect(Math.cos(crawler.walker.heading) * (atLeft ? 1 : -1)).toBeGreaterThan(0.5)
    }
  })
})

describe('advanceCrawler', () => {
  it('covers more ground when the page scrolls faster', () => {
    const slow = run(resting(), scrolling(3), 2).path
    const fast = run(resting(), scrolling(30), 2).path
    expect(fast).toBeGreaterThan(slow * 1.8)
  })

  it('walks the way it faces', () => {
    const wide: Bounds = { width: 400, height: 400 }
    let state = resting({ x: 200, y: 200 })
    for (let frame = 0; frame < 30; frame += 1) state = advanceCrawler(state, scrolling(30), wide, DT)
    const before = state.walker
    state = advanceCrawler(state, scrolling(30), wide, DT)
    const moved = Math.atan2(state.walker.y - before.y, state.walker.x - before.x)
    expect(Math.cos(moved - state.walker.heading)).toBeGreaterThan(0.9999)
  })

  it('never leaves the page', () => {
    let state = resting()
    for (let frame = 0; frame < 60 * 30; frame += 1) {
      state = advanceCrawler(state, scrolling(40), BOUNDS, DT)
      expect(state.walker.x).toBeGreaterThanOrEqual(MARGIN - 1e-9)
      expect(state.walker.x).toBeLessThanOrEqual(BOUNDS.width - MARGIN + 1e-9)
      expect(state.walker.y).toBeGreaterThanOrEqual(MARGIN - 1e-9)
      expect(state.walker.y).toBeLessThanOrEqual(BOUNDS.height - MARGIN + 1e-9)
    }
  })

  it('appears while the page scrolls and fades out after it stops', () => {
    const appeared = run({ ...resting(), presence: 0 }, scrolling(20), 1.5).state
    expect(appeared.presence).toBeGreaterThan(0.95)
    expect(isGone(appeared)).toBe(false)

    const stopped = run(appeared, scrolling(0), LINGER + 5).state
    expect(stopped.presence).toBeLessThan(GONE)
    expect(isGone(stopped)).toBe(true)
  })

  it('stands still shortly after the scrolling stops', () => {
    const moving = run(resting(), scrolling(30), 2).state
    const halted = run(moving, scrolling(0), 1.6)
    expect(halted.path).toBeLessThan(run(moving, scrolling(30), 1.6).path * 0.5)
  })

  it('stays away while it is suppressed', () => {
    const state = run({ ...resting(), presence: 0 }, { scrollSpeed: 30, pointer: null, suppressed: true }, LINGER + 1).state
    expect(state.presence).toBeLessThan(GONE)
    expect(isGone(state)).toBe(true)
  })

  it('runs away from a pointer that comes close', () => {
    const start = resting({ x: 10, y: 7 })
    const pointer = { x: 9, y: 7 }
    const after = run({ ...start, quiet: 1 }, { scrollSpeed: 0, pointer, suppressed: false }, 1).state
    const before = Math.hypot(start.walker.x - pointer.x, start.walker.y - pointer.y)
    const now = Math.hypot(after.walker.x - pointer.x, after.walker.y - pointer.y)
    expect(now).toBeGreaterThan(before + 1)
    expect(now).toBeGreaterThan(FLEE_RADIUS * 0.7)
  })

  it('ignores a pointer that is far away', () => {
    const near = run(resting(), { scrollSpeed: 20, pointer: { x: 10, y: 7 + 4 * FLEE_RADIUS }, suppressed: false }, 1).path
    const none = run(resting(), scrolling(20), 1).path
    expect(near).toBeCloseTo(none, 6)
  })
})
