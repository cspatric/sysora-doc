export interface Point {
  x: number
  y: number
}

export interface Mode {
  weight: number
  x: number
  y: number
  sigmaX: number
  sigmaY: number
  angle: number
}

export interface ModeSpec extends Mode {
  driftX: number
  driftY: number
  rateX: number
  rateY: number
  phaseX: number
  phaseY: number
  breath: number
  breathRate: number
  breathPhase: number
}

export interface Kernel {
  weight: number
  x: number
  y: number
  cos: number
  sin: number
  invX: number
  invY: number
}

export interface Descent {
  rate: number
  heat: number
  maxStep: number
}

export interface Random {
  uniform: () => number
  gaussian: () => number
}

export const BOUNDS = { halfWidth: 2.2, halfDepth: 1.4 } as const

const FLOOR = 1e-12

export const MODE_SPECS: readonly ModeSpec[] = [
  {
    weight: 1,
    x: -1.5,
    y: 0.5,
    sigmaX: 0.5,
    sigmaY: 0.4,
    angle: 0.5,
    driftX: 0.2,
    driftY: 0.14,
    rateX: 0.23,
    rateY: 0.31,
    phaseX: 0.4,
    phaseY: 1.1,
    breath: 0.14,
    breathRate: 0.5,
    breathPhase: 0.2,
  },
  {
    weight: 1.35,
    x: 0.15,
    y: -0.5,
    sigmaX: 0.5,
    sigmaY: 0.44,
    angle: -0.35,
    driftX: 0.18,
    driftY: 0.2,
    rateX: 0.27,
    rateY: 0.19,
    phaseX: 2.1,
    phaseY: 0.3,
    breath: 0.12,
    breathRate: 0.43,
    breathPhase: 1.7,
  },
  {
    weight: 0.9,
    x: 1.45,
    y: 0.4,
    sigmaX: 0.45,
    sigmaY: 0.36,
    angle: 0.25,
    driftX: 0.18,
    driftY: 0.12,
    rateX: 0.21,
    rateY: 0.29,
    phaseX: 3.4,
    phaseY: 2.2,
    breath: 0.18,
    breathRate: 0.57,
    breathPhase: 2.6,
  },
  {
    weight: 0.28,
    x: -0.45,
    y: 0.85,
    sigmaX: 0.9,
    sigmaY: 0.3,
    angle: 0,
    driftX: 0.25,
    driftY: 0.1,
    rateX: 0.15,
    rateY: 0.2,
    phaseX: 1.2,
    phaseY: 4.1,
    breath: 0.2,
    breathRate: 0.35,
    breathPhase: 0.9,
  },
]

export function modesAt(time: number, specs: readonly ModeSpec[] = MODE_SPECS): Mode[] {
  return specs.map((spec) => ({
    weight: spec.weight * (1 + spec.breath * Math.sin(spec.breathRate * time + spec.breathPhase)),
    x: spec.x + spec.driftX * Math.sin(spec.rateX * time + spec.phaseX),
    y: spec.y + spec.driftY * Math.cos(spec.rateY * time + spec.phaseY),
    sigmaX: spec.sigmaX,
    sigmaY: spec.sigmaY,
    angle: spec.angle,
  }))
}

export function prepare(modes: readonly Mode[]): Kernel[] {
  return modes.map((mode) => ({
    weight: mode.weight,
    x: mode.x,
    y: mode.y,
    cos: Math.cos(mode.angle),
    sin: Math.sin(mode.angle),
    invX: 1 / (mode.sigmaX * mode.sigmaX),
    invY: 1 / (mode.sigmaY * mode.sigmaY),
  }))
}

export function value(field: readonly Kernel[], x: number, y: number): number {
  let total = 0
  for (const kernel of field) {
    const dx = x - kernel.x
    const dy = y - kernel.y
    const u = dx * kernel.cos + dy * kernel.sin
    const v = dy * kernel.cos - dx * kernel.sin
    total += kernel.weight * Math.exp(-0.5 * (u * u * kernel.invX + v * v * kernel.invY))
  }
  return total
}

export function slope(field: readonly Kernel[], x: number, y: number): Point {
  let gx = 0
  let gy = 0
  for (const kernel of field) {
    const dx = x - kernel.x
    const dy = y - kernel.y
    const u = dx * kernel.cos + dy * kernel.sin
    const v = dy * kernel.cos - dx * kernel.sin
    const g = kernel.weight * Math.exp(-0.5 * (u * u * kernel.invX + v * v * kernel.invY))
    const gu = u * kernel.invX
    const gv = v * kernel.invY
    gx -= g * (gu * kernel.cos - gv * kernel.sin)
    gy -= g * (gu * kernel.sin + gv * kernel.cos)
  }
  return { x: gx, y: gy }
}

export function loss(field: readonly Kernel[], x: number, y: number): number {
  return -Math.log(Math.max(value(field, x, y), FLOOR))
}

export function lossSlope(field: readonly Kernel[], x: number, y: number): Point {
  const height = Math.max(value(field, x, y), FLOOR)
  const gradient = slope(field, x, y)
  return { x: -gradient.x / height, y: -gradient.y / height }
}

export function clamp01(input: number): number {
  return Math.min(1, Math.max(0, input))
}

export function clampToBounds(point: Point): Point {
  return {
    x: Math.min(BOUNDS.halfWidth, Math.max(-BOUNDS.halfWidth, point.x)),
    y: Math.min(BOUNDS.halfDepth, Math.max(-BOUNDS.halfDepth, point.y)),
  }
}

export function descend(field: readonly Kernel[], from: Point, dt: number, options: Descent, random: Random): Point {
  const gradient = lossSlope(field, from.x, from.y)
  let stepX = -gradient.x * options.rate * dt
  let stepY = -gradient.y * options.rate * dt
  const length = Math.hypot(stepX, stepY)
  if (length > options.maxStep) {
    stepX *= options.maxStep / length
    stepY *= options.maxStep / length
  }
  const noise = Math.sqrt(2 * options.heat * dt)
  return clampToBounds({
    x: from.x + stepX + noise * random.gaussian(),
    y: from.y + stepY + noise * random.gaussian(),
  })
}

export function createRandom(seed: number): Random {
  let state = seed >>> 0
  const uniform = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  const gaussian = () => {
    const first = Math.max(uniform(), 1e-12)
    const second = uniform()
    return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second)
  }
  return { uniform, gaussian }
}
