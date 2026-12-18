import type { Point } from './landscape.ts'
import { MAX_TURN, createWalker, stepWalker, turnToward, type Walker } from './spider.ts'

export interface Bounds {
  width: number
  height: number
}

export type Phase = 'away' | 'walking' | 'falling'

export interface Tumble {
  vx: number
  vy: number
  spin: number
  age: number
}

export interface Crawler {
  phase: Phase
  walker: Walker
  clock: number
  speed: number
  target: Point
  rest: number
  patience: number
  entered: boolean
  wait: number
  tumble: Tumble
}

export interface Pace {
  scrollSpeed: number
}

interface Range {
  min: number
  max: number
}

export const FIRST_WAIT = 2.5
export const AWAY: Range = { min: 7, max: 15 }
export const REST: Range = { min: 0.6, max: 2.4 }
export const PATIENCE: Range = { min: 6, max: 11 }
export const SPIN: Range = { min: 5, max: 9 }
export const CREEP = 1.3
export const SCURRY = 3.4
export const MARGIN = 0.7
export const ENTRY = 1.4
export const ARRIVE = 0.8
export const MIN_HOP = 4
export const HOP = 5
export const GRAVITY = 30
export const FALL_LIMIT = 6
export const EXIT = 1.5
export const SHRINK = 0.45
export const SHRINK_TIME = 1.1

const GAIN = 0.12
const SPEED_MEMORY = 0.18
const DRIFT = 2.4
const FLAIL = 1.6
const PICKS = 6

function between(range: Range, random: () => number): number {
  return range.min + (range.max - range.min) * random()
}

function approach(value: number, target: number, dt: number, memory: number): number {
  return value + (target - value) * (1 - Math.exp(-dt / memory))
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value))
}

function room(extent: number): number {
  return Math.max(0, extent - 2 * MARGIN)
}

function inset(point: Point, bounds: Bounds): Point {
  return {
    x: clamp(point.x, MARGIN, MARGIN + room(bounds.width)),
    y: clamp(point.y, MARGIN, MARGIN + room(bounds.height)),
  }
}

function within(point: Point, bounds: Bounds): boolean {
  const kept = inset(point, bounds)
  return kept.x === point.x && kept.y === point.y
}

function sample(bounds: Bounds, random: () => number): Point {
  return { x: MARGIN + room(bounds.width) * random(), y: MARGIN + room(bounds.height) * random() }
}

function pick(from: Point, bounds: Bounds, random: () => number): Point {
  let best = sample(bounds, random)
  for (let attempt = 1; attempt < PICKS && Math.hypot(best.x - from.x, best.y - from.y) < MIN_HOP; attempt += 1) {
    best = sample(bounds, random)
  }
  return best
}

function entryPoint(edge: number, along: number, bounds: Bounds): Point {
  switch (edge) {
    case 0:
      return { x: -ENTRY, y: bounds.height * along }
    case 1:
      return { x: bounds.width + ENTRY, y: bounds.height * along }
    case 2:
      return { x: bounds.width * along, y: -ENTRY }
    default:
      return { x: bounds.width * along, y: bounds.height + ENTRY }
  }
}

function idle(): Tumble {
  return { vx: 0, vy: 0, spin: 0, age: 0 }
}

export function createCrawler(random: () => number): Crawler {
  return {
    phase: 'away',
    walker: createWalker({ x: 0, y: 0 }, 0),
    clock: random() * 60,
    speed: 0,
    target: { x: 0, y: 0 },
    rest: 0,
    patience: 0,
    entered: false,
    wait: FIRST_WAIT,
    tumble: idle(),
  }
}

export function sizeOf(state: Crawler): number {
  if (state.phase !== 'falling') return 1
  const progress = clamp(state.tumble.age / SHRINK_TIME, 0, 1)
  return 1 - SHRINK * progress * progress * (3 - 2 * progress)
}

export function strike(state: Crawler, random: () => number): Crawler {
  if (state.phase !== 'walking') return state
  const side = random() < 0.5 ? -1 : 1
  return {
    ...state,
    phase: 'falling',
    rest: 0,
    tumble: {
      vx: (random() - 0.5) * DRIFT,
      vy: -HOP,
      spin: side * between(SPIN, random),
      age: 0,
    },
  }
}

function enter(state: Crawler, bounds: Bounds, random: () => number): Crawler {
  const target = sample(bounds, random)
  const start = entryPoint(Math.floor(random() * 4), 0.15 + 0.7 * random(), bounds)
  return {
    ...state,
    phase: 'walking',
    walker: createWalker(start, Math.atan2(target.y - start.y, target.x - start.x)),
    speed: CREEP,
    target,
    rest: 0,
    patience: between(PATIENCE, random),
    entered: false,
    wait: 0,
    tumble: idle(),
  }
}

function waiting(state: Crawler, bounds: Bounds, dt: number, random: () => number): Crawler {
  const wait = state.wait - dt
  return wait > 0 ? { ...state, wait } : enter(state, bounds, random)
}

function walking(state: Crawler, pace: Pace, bounds: Bounds, dt: number, random: () => number): Crawler {
  const { walker } = state
  const entered = state.entered || within(walker, bounds)
  const aim = inset(state.target, bounds)
  const distance = Math.hypot(aim.x - walker.x, aim.y - walker.y)

  let { target, rest, patience } = state
  if (rest > 0) {
    rest -= dt
    if (rest <= 0) {
      rest = 0
      target = pick(walker, bounds, random)
      patience = between(PATIENCE, random)
    }
  } else if (entered) {
    patience -= dt
    if (distance < ARRIVE) {
      rest = between(REST, random)
    } else if (patience <= 0) {
      target = pick(walker, bounds, random)
      patience = between(PATIENCE, random)
    }
  }

  const resting = rest > 0
  const heading = resting
    ? walker.heading
    : turnToward(walker.heading, Math.atan2(aim.y - walker.y, aim.x - walker.x), MAX_TURN * dt)
  const wanted = resting ? 0 : Math.min(SCURRY, CREEP + GAIN * pace.scrollSpeed)
  const speed = approach(state.speed, wanted, dt, SPEED_MEMORY)
  const moved = { x: walker.x + Math.cos(heading) * speed * dt, y: walker.y + Math.sin(heading) * speed * dt }

  return {
    ...state,
    walker: { ...stepWalker(walker, entered ? inset(moved, bounds) : moved, dt), heading },
    speed,
    target,
    rest,
    patience,
    entered,
  }
}

function tumbling(state: Crawler, bounds: Bounds, dt: number, random: () => number): Crawler {
  const age = state.tumble.age + dt
  const vx = state.tumble.vx
  const vy = state.tumble.vy + GRAVITY * dt
  const walker: Walker = {
    x: state.walker.x + vx * dt,
    y: state.walker.y + vy * dt,
    heading: state.walker.heading + state.tumble.spin * dt,
    stride: state.walker.stride + FLAIL * dt,
    vx,
    vy,
  }
  const tumble: Tumble = { ...state.tumble, vy, age }
  if (walker.y > bounds.height + EXIT || age >= FALL_LIMIT) {
    return { ...state, phase: 'away', walker, speed: 0, wait: between(AWAY, random), tumble }
  }
  return { ...state, walker, tumble }
}

export function advanceCrawler(
  state: Crawler,
  pace: Pace,
  bounds: Bounds,
  dt: number,
  random: () => number,
): Crawler {
  const next = { ...state, clock: state.clock + dt }
  switch (state.phase) {
    case 'away':
      return waiting(next, bounds, dt, random)
    case 'falling':
      return tumbling(next, bounds, dt, random)
    default:
      return walking(next, pace, bounds, dt, random)
  }
}
