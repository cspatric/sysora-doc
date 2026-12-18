import {
  BOUNDS,
  clamp01,
  clampToBounds,
  createRandom,
  descend,
  loss,
  lossSlope,
  modesAt,
  prepare,
  type Descent,
  type Kernel,
  type Mode,
  type Point,
  type Random,
} from './landscape.ts'
import { CYCLE_LENGTH, MAX_TURN, createWalker, separation, stepWalker, turnToward, type Walker } from './spider.ts'

export interface Flow {
  steps: number
  tick: number
  duration: number
  anchors: Float32Array[]
  scouts: Float32Array[]
}

export interface Frame {
  progress: number
  tide: number
  time: number
  index: number
  modes: Mode[]
  field: Kernel[]
  anchors: Walker[]
  scouts: Walker[]
  loss: number
}

interface Gear {
  descent: Descent
  turnSpeed: number
}

export const SEED = 9
export const DURATION = 12
export const TICK = 1 / 60
export const ITERATIONS = 240
export const ANCHOR_COUNT = 3
export const SCOUT_COUNT = 9
export const START_LOSS = { min: 2.4, max: 6.4 } as const

const FIELDS = 6
const START_SPACING = 0.4
const DELAY_SHARE = 0.35
const START_RADIUS = { min: 1, max: 1.75 } as const
const SCOUT_SPACING = 0.15
const ANCHOR_SPACING = 0.27
const SPACING_PUSH = 3.2
const SETTLE_STEPS = 400
const SMOOTHING = 8

const SCOUT_GEAR: Gear = { descent: { rate: 0.042, heat: 0.0025, maxStep: 0.03 }, turnSpeed: 0.09 }
const ANCHOR_GEAR: Gear = { descent: { rate: 0.7, heat: 0, maxStep: 0.05 }, turnSpeed: 0.03 }

function record(tracks: Float32Array[], walkers: readonly Walker[], step: number): void {
  walkers.forEach((walker, index) => {
    const track = tracks[index]
    if (!track) return
    const base = step * FIELDS
    track[base] = walker.x
    track[base + 1] = walker.y
    track[base + 2] = walker.heading
    track[base + 3] = walker.stride
    track[base + 4] = walker.vx
    track[base + 5] = walker.vy
  })
}

function advance(field: readonly Kernel[], walker: Walker, gear: Gear, push: Point, random: Random): Walker {
  const target = descend(field, walker, TICK, gear.descent, random)
  const next = clampToBounds({ x: target.x + push.x * TICK, y: target.y + push.y * TICK })
  const moved = stepWalker(walker, next, TICK)
  const gradient = lossSlope(field, walker.x, walker.y)
  const driftX = -gradient.x * gear.descent.rate
  const driftY = -gradient.y * gear.descent.rate
  const heading =
    Math.hypot(driftX, driftY) >= gear.turnSpeed
      ? turnToward(walker.heading, Math.atan2(driftY, driftX), MAX_TURN * TICK)
      : walker.heading
  return { ...moved, heading }
}

function settleOnMinimum(field: readonly Kernel[], from: Point): Point {
  const random = createRandom(0)
  let point = from
  for (let step = 0; step < SETTLE_STEPS; step += 1) {
    point = descend(field, point, 0.05, { rate: 0.7, heat: 0, maxStep: 0.02 }, random)
  }
  return point
}

function scatter(field: readonly Kernel[], centres: readonly Point[], random: Random): Point[] {
  const points: Point[] = []
  const reach = { x: BOUNDS.halfWidth - 0.15, y: BOUNDS.halfDepth - 0.15 }
  const fits = (candidate: Point, spacing: number) => {
    if (Math.abs(candidate.x) > reach.x || Math.abs(candidate.y) > reach.y) return false
    const height = loss(field, candidate.x, candidate.y)
    if (height < START_LOSS.min || height > START_LOSS.max) return false
    return !points.some((point) => Math.hypot(point.x - candidate.x, point.y - candidate.y) < spacing)
  }

  const share = Math.ceil(SCOUT_COUNT / Math.max(1, centres.length))
  for (const centre of centres) {
    let placed = 0
    for (let attempt = 0; attempt < 800 && placed < share && points.length < SCOUT_COUNT; attempt += 1) {
      const angle = random.uniform() * Math.PI * 2
      const radius = START_RADIUS.min + random.uniform() * (START_RADIUS.max - START_RADIUS.min)
      const candidate = { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius * 0.75 }
      if (!fits(candidate, START_SPACING)) continue
      points.push(candidate)
      placed += 1
    }
  }

  for (const spacing of [START_SPACING * 0.7, START_SPACING * 0.5]) {
    for (let attempt = 0; attempt < 3000 && points.length < SCOUT_COUNT; attempt += 1) {
      const candidate = {
        x: (random.uniform() * 2 - 1) * reach.x,
        y: (random.uniform() * 2 - 1) * reach.y,
      }
      if (fits(candidate, spacing)) points.push(candidate)
    }
  }
  return points
}

function smoothTrack(track: Float32Array): void {
  const count = track.length / FIELDS
  const xs = new Float32Array(count)
  const ys = new Float32Array(count)
  for (let step = 0; step < count; step += 1) {
    let sumX = 0
    let sumY = 0
    let total = 0
    for (let at = Math.max(0, step - SMOOTHING); at <= Math.min(count - 1, step + SMOOTHING); at += 1) {
      const weight = SMOOTHING + 1 - Math.abs(at - step)
      sumX += (track[at * FIELDS] ?? 0) * weight
      sumY += (track[at * FIELDS + 1] ?? 0) * weight
      total += weight
    }
    xs[step] = sumX / total
    ys[step] = sumY / total
  }

  let stride = track[3] ?? 0
  for (let step = 0; step < count; step += 1) {
    const before = Math.max(0, step - 1)
    const after = Math.min(count - 1, step + 1)
    const span = (after - before) * TICK
    const base = step * FIELDS
    if (step > 0) stride += Math.hypot((xs[step] ?? 0) - (xs[step - 1] ?? 0), (ys[step] ?? 0) - (ys[step - 1] ?? 0))
    track[base] = xs[step] ?? 0
    track[base + 1] = ys[step] ?? 0
    track[base + 3] = stride
    track[base + 4] = ((xs[after] ?? 0) - (xs[before] ?? 0)) / span
    track[base + 5] = ((ys[after] ?? 0) - (ys[before] ?? 0)) / span
  }
}

function staggered(count: number, random: Random): number[] {
  const slots = Array.from({ length: count }, (_, index) => (index + random.uniform()) / count)
  for (let at = slots.length - 1; at > 0; at -= 1) {
    const other = Math.floor(random.uniform() * (at + 1))
    const held = slots[at] ?? 0
    slots[at] = slots[other] ?? 0
    slots[other] = held
  }
  return slots
}

export function buildFlow(seed = SEED): Flow {
  const random = createRandom(seed)
  const steps = Math.round(DURATION / TICK) + 1
  const opening = prepare(modesAt(0))

  let anchors = opening.slice(0, ANCHOR_COUNT).map((kernel, index) =>
    createWalker(settleOnMinimum(opening, kernel), index % 2 === 0 ? Math.PI - 0.3 : 0.3, index * 0.09),
  )
  const starts = scatter(opening, anchors, random)
  const delays = staggered(starts.length, random).map((slot) => DURATION * DELAY_SHARE * slot)
  let scouts = starts.map((point) => {
    const gradient = lossSlope(opening, point.x, point.y)
    return createWalker(point, Math.atan2(-gradient.y, -gradient.x), random.uniform() * CYCLE_LENGTH)
  })

  const anchorTracks = anchors.map(() => new Float32Array(steps * FIELDS))
  const scoutTracks = scouts.map(() => new Float32Array(steps * FIELDS))
  record(anchorTracks, anchors, 0)
  record(scoutTracks, scouts, 0)

  for (let step = 1; step < steps; step += 1) {
    const time = step * TICK
    const field = prepare(modesAt(time))
    const crowd = scouts
    const guides = anchors
    anchors = guides.map((anchor) => advance(field, anchor, ANCHOR_GEAR, { x: 0, y: 0 }, random))
    scouts = crowd.map((scout, index) => {
      if (time < (delays[index] ?? 0)) return scout
      const apart = separation(scout, crowd, SCOUT_SPACING, SPACING_PUSH)
      const clear = separation(scout, guides, ANCHOR_SPACING, SPACING_PUSH)
      return advance(field, scout, SCOUT_GEAR, { x: apart.x + clear.x, y: apart.y + clear.y }, random)
    })
    record(anchorTracks, anchors, step)
    record(scoutTracks, scouts, step)
  }

  anchorTracks.forEach(smoothTrack)
  scoutTracks.forEach(smoothTrack)
  return { steps, tick: TICK, duration: DURATION, anchors: anchorTracks, scouts: scoutTracks }
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

function poseAt(track: Float32Array, index: number): Walker {
  const last = track.length / FIELDS - 1
  const base = Math.min(last, Math.max(0, Math.floor(index)))
  const next = Math.min(last, base + 1)
  const blend = base === last ? 0 : clamp01(index - base)
  const from = base * FIELDS
  const to = next * FIELDS
  const mix = (offset: number) => {
    const a = track[from + offset] ?? 0
    const b = track[to + offset] ?? 0
    return a + (b - a) * blend
  }
  const headingFrom = track[from + 2] ?? 0
  const headingTo = track[to + 2] ?? 0
  return {
    x: mix(0),
    y: mix(1),
    heading: wrapAngle(headingFrom + wrapAngle(headingTo - headingFrom) * blend),
    stride: mix(3),
    vx: mix(4),
    vy: mix(5),
  }
}

export function sampleFlow(flow: Flow, progress: number, tide = progress): Frame {
  const clamped = clamp01(progress)
  const settled = clamp01(tide)
  const index = clamped * (flow.steps - 1)
  const time = clamped * flow.duration
  const modes = modesAt(settled * flow.duration)
  const field = prepare(modes)
  const scouts = flow.scouts.map((track) => poseAt(track, index))
  const total = scouts.reduce((sum, scout) => sum + loss(field, scout.x, scout.y), 0)
  return {
    progress: clamped,
    tide: settled,
    time,
    index,
    modes,
    field,
    anchors: flow.anchors.map((track) => poseAt(track, index)),
    scouts,
    loss: scouts.length === 0 ? 0 : total / scouts.length,
  }
}

export function trailOf(flow: Flow, scout: number, index: number, points: number, spacing: number): Point[] {
  const track = flow.scouts[scout]
  if (!track) return []
  const trail: Point[] = []
  for (let age = 0; age < points; age += 1) {
    const at = index - age * spacing
    if (at < 0 && age > 0) break
    const pose = poseAt(track, Math.max(0, at))
    trail.push({ x: pose.x, y: pose.y })
  }
  return trail
}
