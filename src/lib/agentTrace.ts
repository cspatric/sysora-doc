import { facts } from '../config/facts.ts'
import type { NanoId, NanoModel } from '../config/nano.ts'
import { gaussian, seeded } from './random.ts'

export interface TracePoint {
  x: number
  y: number
}

export interface TraceFlag extends TracePoint {
  seconds: number
}

export interface AgentTrace {
  points: TracePoint[]
  onset: TracePoint
  model: TraceFlag
  rules: TraceFlag | null
}

export const TRACE_SPAN = 240
export const TRACE_ONSET = 40

interface Shape {
  seed: number
  scale: number
  base: number
  noise: number
  level(since: number): number
}

const SHAPES: Record<NanoId, Shape> = {
  'nano-memory': {
    seed: 11,
    scale: 0.6,
    base: 0.1,
    noise: 0.006,
    level: (since) => 0.1 + (0.4 * since) / 300,
  },
  'nano-cpu': {
    seed: 23,
    scale: 1,
    base: 0.12,
    noise: 0.02,
    level: (since) => 0.12 + 0.84 * Math.min(1, since / 10),
  },
  'nano-io': {
    seed: 37,
    scale: 0.8,
    base: 0.04,
    noise: 0.012,
    level: (since) => {
      const ramp = Math.min(1, since / 10)
      return 0.04 + 0.46 * ramp + 0.08 * ramp * Math.sin(since / 12)
    },
  },
}

function clamp(value: number, ceiling: number): number {
  return Math.min(Math.max(value, 0), ceiling)
}

export function buildTrace(model: NanoModel): AgentTrace {
  const shape = SHAPES[model.id]
  const random = seeded(shape.seed)
  const level = (seconds: number): number => (seconds < TRACE_ONSET ? shape.base : shape.level(seconds - TRACE_ONSET))
  const place = (seconds: number, value: number): TracePoint => ({
    x: seconds / TRACE_SPAN,
    y: clamp(value, shape.scale) / shape.scale,
  })

  const rounds = Math.round(TRACE_SPAN / facts.intervalSeconds)
  const points = Array.from({ length: rounds + 1 }, (_, round) => {
    const seconds = round * facts.intervalSeconds
    return place(seconds, level(seconds) + gaussian(random) * shape.noise)
  })

  const flag = (delay: number): TraceFlag => {
    const seconds = TRACE_ONSET + delay
    return { ...place(seconds, level(seconds)), seconds: delay }
  }

  return {
    points,
    onset: place(TRACE_ONSET, shape.base),
    model: flag(model.delaySeconds),
    rules: model.rulesDelaySeconds === null ? null : flag(model.rulesDelaySeconds),
  }
}
