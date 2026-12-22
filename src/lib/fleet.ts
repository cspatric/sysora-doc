import { smoothstep } from './ease.ts'
import { clamp01 } from './geometry.ts'
import { seeded } from './random.ts'

export type Slot = 0 | 1 | 2
export type Triple = readonly [number, number, number]

export const AXES = ['cpu', 'mem', 'io'] as const
export const SLOTS: readonly Slot[] = [0, 1, 2]

export const BASELINE: Triple = [0.32, 0.3, 0.27]
export const SPREAD: Triple = [0.08, 0.075, 0.08]
export const WARN_Z = 3
export const RANGE = 0.72
export const LOWEST = 0.02
export const HIGHEST = 0.7

export const TIMELINE = { quiet: 3, rise: 5, hold: 3, exit: 1.2, rest: 1.8 } as const
export const PERIOD = TIMELINE.quiet + TIMELINE.rise + TIMELINE.hold + TIMELINE.exit + TIMELINE.rest

const RISE_AT = TIMELINE.quiet
const HOLD_AT = RISE_AT + TIMELINE.rise
const EXIT_AT = HOLD_AT + TIMELINE.hold
const FLIP_AT = EXIT_AT + TIMELINE.exit / 2
const REST_AT = EXIT_AT + TIMELINE.exit
const SPAWN_SPAN = 0.9

export const START_AT = 1
export const STILL_AT = HOLD_AT + TIMELINE.hold / 2

export interface PodSpec {
  role: string
  ordinal: number | null
  anchor: Triple
  sway: Triple
  rate: Triple
  phase: Triple
}

export interface Incident {
  pod: number
  axis: Slot
  peak: number
  shape: number
  kill: string | null
}

export interface Beat {
  cycle: number
  local: number
  incident: Incident
  lift: number
  presence: number
  spawn: number
  status: string
  restarted: boolean
}

export interface PodFrame {
  name: string
  reading: Triple
  z: Triple
  axis: Slot
  flagged: boolean
  presence: number
  spawn: number
  status: string
}

export interface FleetFrame {
  round: number
  pods: readonly PodFrame[]
  flagged: number
}

export const PODS: readonly PodSpec[] = [
  {
    role: 'api',
    ordinal: null,
    anchor: [0.4, -0.9, 0.9],
    sway: [0.42, 0.28, 0.3],
    rate: [0.63, 0.41, 0.77],
    phase: [0.3, 1.9, 4.1],
  },
  {
    role: 'web',
    ordinal: null,
    anchor: [-1, -0.2, -0.8],
    sway: [0.3, 0.36, 0.4],
    rate: [0.51, 0.69, 0.37],
    phase: [2.2, 0.4, 3.3],
  },
  {
    role: 'worker',
    ordinal: null,
    anchor: [-0.4, 0.9, -0.9],
    sway: [0.36, 0.3, 0.34],
    rate: [0.44, 0.58, 0.72],
    phase: [5.1, 2.6, 0.9],
  },
  {
    role: 'redis',
    ordinal: 0,
    anchor: [-1, 1, 0.5],
    sway: [0.26, 0.4, 0.28],
    rate: [0.79, 0.35, 0.56],
    phase: [1.4, 3.8, 5.5],
  },
  {
    role: 'pg',
    ordinal: 1,
    anchor: [1.1, 0.4, 0.5],
    sway: [0.34, 0.26, 0.42],
    rate: [0.38, 0.66, 0.47],
    phase: [3.9, 0.7, 2.4],
  },
  {
    role: 'ingest',
    ordinal: null,
    anchor: [0.9, -0.7, -0.9],
    sway: [0.4, 0.34, 0.26],
    rate: [0.57, 0.48, 0.83],
    phase: [4.6, 5.2, 1.6],
  },
]

const LEAK: Incident = { pod: 2, axis: 1, peak: 3.8, shape: 1, kill: 'OOMKilled' }
const SURGE: Incident = { pod: 0, axis: 0, peak: 3.6, shape: 0.5, kill: null }
const BURST: Incident = { pod: 4, axis: 2, peak: 4.1, shape: 2.2, kill: null }

export const INCIDENTS: readonly Incident[] = [LEAK, SURGE, BURST]

const names = new Map<string, string>()

export function triple<T>(make: (slot: Slot) => T): [T, T, T] {
  return [make(0), make(1), make(2)]
}

function incidentOf(cycle: number): Incident {
  return INCIDENTS[cycle % INCIDENTS.length] ?? LEAK
}

function liftOf(local: number, incident: Incident): number {
  if (local < RISE_AT) return 0
  if (local < HOLD_AT) return ((local - RISE_AT) / TIMELINE.rise) ** incident.shape
  if (local < EXIT_AT) return 1
  if (incident.kill !== null) return local < FLIP_AT ? 1 : 0
  return local < REST_AT ? 1 - smoothstep(EXIT_AT, REST_AT, local) : 0
}

function presenceOf(local: number, incident: Incident): number {
  if (incident.kill === null || local < EXIT_AT || local >= REST_AT) return 1
  const half = TIMELINE.exit / 2
  return local < FLIP_AT ? 1 - (local - EXIT_AT) / half : (local - FLIP_AT) / half
}

function spawnOf(local: number, incident: Incident): number {
  if (incident.kill === null || local < FLIP_AT) return 1
  return clamp01((local - FLIP_AT) / SPAWN_SPAN)
}

function statusOf(local: number, incident: Incident): string {
  if (incident.kill === null || local < EXIT_AT || local >= REST_AT) return 'Running'
  return local < FLIP_AT ? incident.kill : 'ContainerCreating'
}

export function beatAt(time: number): Beat {
  const seconds = Math.max(0, time)
  const cycle = Math.floor(seconds / PERIOD)
  const local = seconds - cycle * PERIOD
  const incident = incidentOf(cycle)
  return {
    cycle,
    local,
    incident,
    lift: liftOf(local, incident),
    presence: presenceOf(local, incident),
    spawn: spawnOf(local, incident),
    status: statusOf(local, incident),
    restarted: incident.kill !== null && local >= FLIP_AT,
  }
}

function generationOf(pod: number, beat: Beat): number {
  const rounds = Math.floor(beat.cycle / INCIDENTS.length)
  const into = beat.cycle % INCIDENTS.length
  let count = 0
  INCIDENTS.forEach((incident, index) => {
    if (incident.pod !== pod || incident.kill === null) return
    count += rounds + (index < into ? 1 : 0)
    if (index === into && beat.restarted) count += 1
  })
  return count
}

function nameOf(spec: PodSpec, pod: number, generation: number): string {
  if (spec.ordinal !== null) return `${spec.role}-${spec.ordinal}`
  const key = `${pod}:${generation}`
  const known = names.get(key)
  if (known !== undefined) return known
  const random = seeded(pod * 7919 + generation * 104729 + 17)
  const name = `${spec.role}-${Math.floor(random() * 0x10000)
    .toString(16)
    .padStart(4, '0')}`
  names.set(key, name)
  return name
}

function frameOf(spec: PodSpec, pod: number, time: number, beat: Beat): PodFrame {
  const active = beat.incident.pod === pod
  const reading = triple((slot) => {
    const sway = spec.anchor[slot] + spec.sway[slot] * Math.sin(spec.rate[slot] * time + spec.phase[slot])
    const bump = active && slot === beat.incident.axis ? beat.incident.peak * beat.lift : 0
    return Math.min(HIGHEST, Math.max(LOWEST, BASELINE[slot] + SPREAD[slot] * (sway + bump)))
  })
  const z = triple((slot) => (reading[slot] - BASELINE[slot]) / SPREAD[slot])
  let axis: Slot = 0
  for (const slot of SLOTS) if (Math.abs(z[slot]) > Math.abs(z[axis])) axis = slot
  const presence = active ? beat.presence : 1
  return {
    name: nameOf(spec, pod, generationOf(pod, beat)),
    reading,
    z,
    axis,
    flagged: presence > 0.5 && Math.abs(z[axis]) >= WARN_Z,
    presence,
    spawn: active ? beat.spawn : 1,
    status: active ? beat.status : 'Running',
  }
}

export function sampleFleet(time: number): FleetFrame {
  const beat = beatAt(time)
  const pods = PODS.map((spec, pod) => frameOf(spec, pod, time, beat))
  return { round: Math.floor(Math.max(0, time)), pods, flagged: pods.filter((pod) => pod.flagged).length }
}

export function trailOf(pod: number, time: number, span: number, count: number): Triple[] {
  const spec = PODS[pod]
  if (!spec || count < 2) return []
  const now = beatAt(time)
  const points: Triple[] = []
  for (let step = 0; step < count; step += 1) {
    const at = time - span * (1 - step / (count - 1))
    if (at < 0) continue
    const then = beatAt(at)
    if (then.cycle !== now.cycle || then.restarted !== now.restarted) continue
    points.push(frameOf(spec, pod, at, then).reading)
  }
  return points
}
