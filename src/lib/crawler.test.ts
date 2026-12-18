import { describe, expect, it } from 'vitest'
import {
  AWAY,
  CREEP,
  ENTRY,
  EXIT,
  FALL_LIMIT,
  FIRST_WAIT,
  MARGIN,
  SCURRY,
  SHRINK,
  advanceCrawler,
  createCrawler,
  sizeOf,
  strike,
  type Bounds,
  type Crawler,
  type Pace,
} from './crawler'
import { createRandom } from './landscape'

const BOUNDS: Bounds = { width: 26, height: 16 }
const DT = 1 / 60
const CALM: Pace = { scrollSpeed: 0 }

type Visit = (state: Crawler) => void

function run(start: Crawler, seconds: number, random: () => number, pace: Pace = CALM, bounds: Bounds = BOUNDS, visit?: Visit): Crawler {
  let state = start
  for (let frame = 0; frame < Math.round(seconds / DT); frame += 1) {
    state = advanceCrawler(state, pace, bounds, DT, random)
    visit?.(state)
  }
  return state
}

function onScreen(seed: number): { state: Crawler; random: () => number } {
  const random = createRandom(seed).uniform
  const state = run(createCrawler(random), FIRST_WAIT + 60, random)
  return { state, random }
}

function outside(state: Crawler, bounds: Bounds = BOUNDS): boolean {
  const { x, y } = state.walker
  return x < 0 || x > bounds.width || y < 0 || y > bounds.height
}

function strikeAndFall(seed: number): { frames: Crawler[]; random: () => number } {
  const { state, random } = onScreen(seed)
  const frames: Crawler[] = [strike(state, random)]
  for (let frame = 0; frame < Math.round(FALL_LIMIT / DT) && frames[frames.length - 1]?.phase === 'falling'; frame += 1) {
    const last = frames[frames.length - 1]
    if (last) frames.push(advanceCrawler(last, CALM, BOUNDS, DT, random))
  }
  return { frames, random }
}

describe('arrival', () => {
  it('starts away and waits before the first walk', () => {
    const random = createRandom(1).uniform
    const first = createCrawler(random)
    expect(first.phase).toBe('away')
    expect(run(first, FIRST_WAIT - 0.2, random).phase).toBe('away')
  })

  it('walks in from outside the screen once the wait is over', () => {
    const random = createRandom(1).uniform
    const state = run(createCrawler(random), FIRST_WAIT + 0.1, random)
    expect(state.phase).toBe('walking')
    expect(state.entered).toBe(false)
    expect(outside(state)).toBe(true)
  })

  it('enters the screen from every side over many visits', () => {
    const sides = new Set<string>()
    for (let seed = 1; seed <= 60; seed += 1) {
      const random = createRandom(seed).uniform
      const state = run(createCrawler(random), FIRST_WAIT + 0.05, random)
      const { x, y } = state.walker
      if (x < 0) sides.add('left')
      else if (x > BOUNDS.width) sides.add('right')
      else if (y < 0) sides.add('top')
      else if (y > BOUNDS.height) sides.add('bottom')
    }
    expect([...sides].sort()).toEqual(['bottom', 'left', 'right', 'top'])
  })

  it('begins no further out than the entry distance', () => {
    const random = createRandom(4).uniform
    const state = run(createCrawler(random), FIRST_WAIT + 0.05, random)
    const { x, y } = state.walker
    expect(Math.min(x, BOUNDS.width - x, y, BOUNDS.height - y)).toBeGreaterThanOrEqual(-ENTRY - 0.2)
  })
})

describe('walking', () => {
  it('stays on the screen as the same spider for as long as it is left alone', () => {
    const { state, random } = onScreen(2)
    expect(state.entered).toBe(true)
    const phases = new Set<string>()
    let lost = 0
    let jumps = 0
    let before = state.walker
    run(state, 900, random, CALM, BOUNDS, (frame) => {
      phases.add(frame.phase)
      const { x, y } = frame.walker
      if (x < MARGIN - 1e-9 || x > BOUNDS.width - MARGIN + 1e-9 || y < MARGIN - 1e-9 || y > BOUNDS.height - MARGIN + 1e-9) lost += 1
      if (Math.hypot(x - before.x, y - before.y) > SCURRY * DT * 1.05) jumps += 1
      before = frame.walker
    })
    expect([...phases]).toEqual(['walking'])
    expect(lost).toBe(0)
    expect(jumps).toBe(0)
  })

  it('covers the whole screen, texts included', () => {
    const { state, random } = onScreen(3)
    const columns = 4
    const rows = 3
    const visited = new Set<string>()
    run(state, 1200, random, CALM, BOUNDS, (frame) => {
      const column = Math.min(columns - 1, Math.floor((frame.walker.x / BOUNDS.width) * columns))
      const row = Math.min(rows - 1, Math.floor((frame.walker.y / BOUNDS.height) * rows))
      visited.add(`${column}:${row}`)
    })
    expect(visited.size).toBe(columns * rows)
  })

  it('stops to look around now and then', () => {
    const { state, random } = onScreen(5)
    let resting = 0
    let still = 0
    run(state, 300, random, CALM, BOUNDS, (frame) => {
      if (frame.rest > 0) resting += 1
      if (frame.rest > 0 && Math.hypot(frame.walker.vx, frame.walker.vy) < 0.1) still += 1
    })
    expect(resting).toBeGreaterThan(60)
    expect(still).toBeGreaterThan(30)
  })

  it('creeps when the page is still and scurries when it is scrolled, never faster than the scurry', () => {
    const { state, random } = onScreen(6)
    let calm = 0
    run(state, 90, random, CALM, BOUNDS, (frame) => {
      calm = Math.max(calm, frame.speed)
    })
    let hurried = 0
    run(state, 90, random, { scrollSpeed: 40 }, BOUNDS, (frame) => {
      hurried = Math.max(hurried, frame.speed)
    })
    expect(calm).toBeLessThanOrEqual(CREEP + 1e-9)
    expect(hurried).toBeGreaterThan(CREEP + 1)
    expect(hurried).toBeLessThanOrEqual(SCURRY + 1e-9)
  })

  it('is repeatable for a given seed', () => {
    const first = onScreen(7)
    const second = onScreen(7)
    expect(run(first.state, 120, first.random).walker).toEqual(run(second.state, 120, second.random).walker)
  })

  it('stays inside a window that shrinks', () => {
    const { state, random } = onScreen(8)
    const small: Bounds = { width: 9, height: 6 }
    const next = run(state, 0.2, random, CALM, small)
    expect(next.walker.x).toBeLessThanOrEqual(small.width - MARGIN + 1e-9)
    expect(next.walker.y).toBeLessThanOrEqual(small.height - MARGIN + 1e-9)
  })
})

describe('strike', () => {
  it('does nothing while the spider is away', () => {
    const away = createCrawler(createRandom(1).uniform)
    expect(strike(away, createRandom(2).uniform)).toBe(away)
  })

  it('makes a walking spider fall, hopping up first', () => {
    const { state, random } = onScreen(9)
    const hit = strike(state, random)
    expect(hit.phase).toBe('falling')
    expect(hit.tumble.vy).toBeLessThan(0)
    expect(hit.walker.x).toBe(state.walker.x)
    expect(hit.walker.y).toBe(state.walker.y)
  })

  it('does nothing to a spider that is already falling', () => {
    const { state, random } = onScreen(9)
    const hit = strike(state, random)
    expect(strike(hit, random)).toBe(hit)
  })
})

describe('falling', () => {
  it('hops up, then drops off the bottom of the screen within a few seconds', () => {
    const { frames } = strikeAndFall(10)
    const first = frames[0]
    const last = frames[frames.length - 1]
    expect(first && last).toBeTruthy()
    if (!first || !last) return
    expect(Math.min(...frames.map((frame) => frame.walker.y))).toBeLessThan(first.walker.y)
    expect(last.phase).toBe('away')
    expect(last.walker.y).toBeGreaterThan(BOUNDS.height + EXIT)
    expect(last.tumble.age).toBeLessThan(FALL_LIMIT)
  })

  it('spins, flails its legs and shrinks while it falls', () => {
    const { frames } = strikeAndFall(10)
    const first = frames[0]
    const last = frames[frames.length - 1]
    if (!first || !last) throw new Error('no frames')
    expect(Math.abs(last.walker.heading - first.walker.heading)).toBeGreaterThan(Math.PI)
    expect(last.walker.stride).toBeGreaterThan(first.walker.stride + 1)
    const sizes = frames.filter((frame) => frame.phase === 'falling').map(sizeOf)
    expect(sizes[0]).toBe(1)
    expect(Math.min(...sizes)).toBeLessThan(0.65)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1 - SHRINK - 1e-9)
    for (let at = 1; at < sizes.length; at += 1) expect(sizes[at]).toBeLessThanOrEqual(sizes[at - 1] ?? 1)
  })

  it('never walks again until it has been away', () => {
    const { frames } = strikeAndFall(11)
    expect(frames.slice(0, -1).every((frame) => frame.phase === 'falling')).toBe(true)
  })

  it('keeps its full size while it walks', () => {
    expect(sizeOf(onScreen(12).state)).toBe(1)
  })
})

describe('the next spider', () => {
  it('comes back after a while, from outside the screen', () => {
    const { frames, random } = strikeAndFall(13)
    const gone = frames[frames.length - 1]
    if (!gone) throw new Error('no frames')
    expect(gone.phase).toBe('away')
    expect(gone.wait).toBeGreaterThanOrEqual(AWAY.min)
    expect(gone.wait).toBeLessThanOrEqual(AWAY.max)

    let waited = 0
    let state = gone
    while (state.phase === 'away' && waited < 30) {
      state = advanceCrawler(state, CALM, BOUNDS, DT, random)
      waited += DT
    }
    expect(state.phase).toBe('walking')
    expect(waited).toBeGreaterThanOrEqual(AWAY.min - 1)
    expect(waited).toBeLessThanOrEqual(AWAY.max + 1)
    expect(state.entered).toBe(false)
    expect(outside(state)).toBe(true)
  })

  it('is a fresh walker, not the one that fell', () => {
    const { frames, random } = strikeAndFall(14)
    const gone = frames[frames.length - 1]
    if (!gone) throw new Error('no frames')
    const back = run(gone, AWAY.max + 1, random)
    expect(back.phase).toBe('walking')
    expect(back.tumble.age).toBe(0)
    expect(back.walker.y).toBeLessThan(BOUNDS.height + EXIT)
  })
})
