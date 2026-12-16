import {
  clampToBounds,
  climb,
  createRandom,
  modesAt,
  prepare,
  type Climb,
  type Kernel,
  type Mode,
  type Point,
  type Random,
} from '../lib/landscape.ts'
import { CYCLE_LENGTH, createWalker, separation, stepWalker, type Walker } from '../lib/spider.ts'

export interface Scout extends Walker {
  age: number
  life: number
  trail: Point[]
}

export interface Probe extends Point {
  weight: number
  target: number
}

export interface Scene {
  time: number
  trailClock: number
  random: Random
  modes: Mode[]
  field: Kernel[]
  anchors: Walker[]
  scouts: Scout[]
  probe: Probe
}

export const ANCHOR_COUNT = 3
export const TRAIL_LENGTH = 26

const SCOUT_COUNT = 18
const TRAIL_INTERVAL = 0.04
const PROBE_WEIGHT = 0.55
const PROBE_SIGMA = 0.3
const PROBE_EASE = 3

const SCOUT_SPACING = 0.15
const ANCHOR_SPACING = 0.27
const SPACING_PUSH = 3.2

const ANCHOR_CLIMB: Climb = { rate: 1.6, heat: 0, maxStep: 0.08 }
const SCOUT_CLIMB: Climb = { rate: 1.3, heat: 0.05, maxStep: 0.05 }

function currentModes(time: number, probe: Probe): Mode[] {
  const modes = modesAt(time)
  if (probe.weight > 0.01) {
    modes.push({ weight: probe.weight, x: probe.x, y: probe.y, sigmaX: PROBE_SIGMA, sigmaY: PROBE_SIGMA, angle: 0 })
  }
  return modes
}

function spawn(modes: readonly Mode[], random: Random): Scout {
  const mode = modes[Math.floor(random.uniform() * modes.length)]
  const angle = random.uniform() * Math.PI * 2
  const radius = 0.7 + random.uniform()
  const origin = clampToBounds({
    x: (mode?.x ?? 0) + Math.cos(angle) * radius,
    y: (mode?.y ?? 0) + Math.sin(angle) * radius * 0.6,
  })
  const walker = createWalker(origin, (random.uniform() - 0.5) * Math.PI * 2, random.uniform() * CYCLE_LENGTH)
  return { ...walker, age: 0, life: 4 + random.uniform() * 3, trail: [] }
}

function anchorHeading(index: number): number {
  return index % 2 === 0 ? Math.PI - 0.3 : 0.3
}

export function createScene(seed: number): Scene {
  const random = createRandom(seed)
  const probe: Probe = { x: 0, y: 0, weight: 0, target: 0 }
  const modes = currentModes(0, probe)
  const scouts = Array.from({ length: SCOUT_COUNT }, () => {
    const scout = spawn(modes, random)
    scout.age = random.uniform() * scout.life
    return scout
  })
  return {
    time: 0,
    trailClock: 0,
    random,
    modes,
    field: prepare(modes),
    anchors: modes.slice(0, ANCHOR_COUNT).map((mode, index) => createWalker(mode, anchorHeading(index), index * 0.09)),
    scouts,
    probe,
  }
}

export function setProbe(scene: Scene, point: Point | null): void {
  if (point === null) {
    scene.probe.target = 0
    return
  }
  scene.probe.x = point.x
  scene.probe.y = point.y
  scene.probe.target = PROBE_WEIGHT
}

export function advance(scene: Scene, dt: number): void {
  scene.time += dt
  scene.probe.weight += (scene.probe.target - scene.probe.weight) * (1 - Math.exp(-PROBE_EASE * dt))
  scene.modes = currentModes(scene.time, scene.probe)
  scene.field = prepare(scene.modes)
  scene.anchors = scene.anchors.map((anchor) =>
    stepWalker(anchor, climb(scene.field, anchor, dt, ANCHOR_CLIMB, scene.random), dt),
  )

  scene.trailClock += dt
  const record = scene.trailClock >= TRAIL_INTERVAL
  if (record) scene.trailClock -= TRAIL_INTERVAL

  const crowd = scene.scouts
  scene.scouts = crowd.map((scout) => {
    const age = scout.age + dt
    if (age > scout.life) return spawn(scene.modes, scene.random)
    const climbed = climb(scene.field, scout, dt, SCOUT_CLIMB, scene.random)
    const apart = separation(scout, crowd, SCOUT_SPACING, SPACING_PUSH)
    const clear = separation(scout, scene.anchors, ANCHOR_SPACING, SPACING_PUSH)
    const next = clampToBounds({ x: climbed.x + (apart.x + clear.x) * dt, y: climbed.y + (apart.y + clear.y) * dt })
    const trail = record ? [...scout.trail, { x: scout.x, y: scout.y }].slice(-TRAIL_LENGTH) : scout.trail
    return { ...stepWalker(scout, next, dt), age, life: scout.life, trail }
  })
}

export function settle(scene: Scene, seconds: number): void {
  const step = 1 / 30
  for (let elapsed = 0; elapsed < seconds; elapsed += step) advance(scene, step)
}

export function scoutAlpha(scout: Scout): number {
  const rise = Math.min(1, scout.age / 0.6)
  const fall = Math.min(1, (scout.life - scout.age) / 0.9)
  return Math.max(0, Math.min(rise, fall))
}
