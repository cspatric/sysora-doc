import type { Point } from './landscape.ts'
import { MAX_TURN, createWalker, stepWalker, turnToward, type Walker } from './spider.ts'

export interface Bounds {
  width: number
  height: number
}

export interface Crawler {
  walker: Walker
  clock: number
  quiet: number
  presence: number
  speed: number
}

export interface Stimulus {
  scrollSpeed: number
  pointer: Point | null
  suppressed: boolean
}

export const ACTIVE_SCROLL = 0.35
export const LINGER = 2.2
export const CREEP = 0.7
export const SCURRY = 3.4
export const MARGIN = 0.7
export const FLEE_RADIUS = 2.4
export const GONE = 0.01

const GAIN = 0.12
const HALT_AFTER = 0.4
const SPEED_MEMORY = 0.18
const FADE_IN = 0.25
const FADE_OUT = 0.6

function approach(value: number, target: number, dt: number, memory: number): number {
  return value + (target - value) * (1 - Math.exp(-dt / memory))
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value))
}

function inside(point: Point, bounds: Bounds): Point {
  return {
    x: clamp(point.x, MARGIN, Math.max(MARGIN, bounds.width - MARGIN)),
    y: clamp(point.y, MARGIN, Math.max(MARGIN, bounds.height - MARGIN)),
  }
}

export function wanderTarget(clock: number, bounds: Bounds): Point {
  return {
    x: bounds.width * (0.5 + 0.4 * Math.sin(clock * 0.2 + 1.3)),
    y: bounds.height * (0.5 + 0.36 * Math.sin(clock * 0.14)),
  }
}

function goalOf(walker: Walker, wander: Point, pointer: Point | null): { goal: Point; fleeing: boolean } {
  if (!pointer) return { goal: wander, fleeing: false }
  const dx = walker.x - pointer.x
  const dy = walker.y - pointer.y
  const distance = Math.hypot(dx, dy)
  if (distance === 0 || distance >= FLEE_RADIUS) return { goal: wander, fleeing: false }
  return {
    goal: { x: walker.x + (dx / distance) * FLEE_RADIUS, y: walker.y + (dy / distance) * FLEE_RADIUS },
    fleeing: true,
  }
}

function pace(scrollSpeed: number, quiet: number, fleeing: boolean): number {
  if (fleeing) return SCURRY
  if (quiet > HALT_AFTER) return 0
  return Math.min(SCURRY, CREEP + GAIN * scrollSpeed)
}

export function spawnCrawler(bounds: Bounds, random: () => number): Crawler {
  const fromLeft = random() < 0.5
  const point = inside({ x: fromLeft ? 0 : bounds.width, y: bounds.height * (0.2 + 0.6 * random()) }, bounds)
  const heading = (fromLeft ? 0 : Math.PI) + (random() - 0.5) * 0.8
  return { walker: createWalker(point, heading), clock: random() * 60, quiet: LINGER, presence: 0, speed: 0 }
}

export function advanceCrawler(state: Crawler, stimulus: Stimulus, bounds: Bounds, dt: number): Crawler {
  const moving = !stimulus.suppressed && stimulus.scrollSpeed > ACTIVE_SCROLL
  const quiet = moving ? 0 : state.quiet + dt
  const wanted = !stimulus.suppressed && quiet < LINGER ? 1 : 0
  const presence = approach(state.presence, wanted, dt, wanted === 1 ? FADE_IN : FADE_OUT)
  const clock = state.clock + dt

  const { walker } = state
  const { goal, fleeing } = goalOf(walker, wanderTarget(clock, bounds), stimulus.pointer)
  const heading = turnToward(walker.heading, Math.atan2(goal.y - walker.y, goal.x - walker.x), MAX_TURN * dt)
  const speed = approach(state.speed, pace(stimulus.scrollSpeed, quiet, fleeing), dt, SPEED_MEMORY)
  const next = inside(
    { x: walker.x + Math.cos(heading) * speed * dt, y: walker.y + Math.sin(heading) * speed * dt },
    bounds,
  )

  return { walker: { ...stepWalker(walker, next, dt), heading }, clock, quiet, presence, speed }
}

export function isGone(state: Crawler): boolean {
  return state.presence < GONE && state.quiet >= LINGER
}
