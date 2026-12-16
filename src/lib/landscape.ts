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

export interface Camera {
  yaw: number
  elevation: number
  scale: number
  centerX: number
  centerY: number
}

export interface Margins {
  left: number
  right: number
  top: number
  bottom: number
}

export interface Climb {
  rate: number
  heat: number
  maxStep: number
}

export interface Random {
  uniform: () => number
  gaussian: () => number
}

export const BOUNDS = { halfWidth: 2.4, halfDepth: 1.2 } as const
export const HEIGHT = 1.1
export const PEAK_REACH = { x: 0.82, y: 0.6 } as const
export const PEAK = 1.75
export const CREST = 1.45

export const MODE_SPECS: readonly ModeSpec[] = [
  {
    weight: 1,
    x: -1.6,
    y: 0.1,
    sigmaX: 0.5,
    sigmaY: 0.4,
    angle: 0.4,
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
    x: 0.2,
    y: -0.15,
    sigmaX: 0.48,
    sigmaY: 0.44,
    angle: -0.3,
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
    x: 1.7,
    y: 0.2,
    sigmaX: 0.45,
    sigmaY: 0.36,
    angle: 0.2,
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
    x: -0.5,
    y: 0.75,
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

export function clamp01(input: number): number {
  return Math.min(1, Math.max(0, input))
}

export function clampToBounds(point: Point): Point {
  return {
    x: Math.min(BOUNDS.halfWidth, Math.max(-BOUNDS.halfWidth, point.x)),
    y: Math.min(BOUNDS.halfDepth, Math.max(-BOUNDS.halfDepth, point.y)),
  }
}

export function climb(field: readonly Kernel[], from: Point, dt: number, options: Climb, random: Random): Point {
  const gradient = slope(field, from.x, from.y)
  let stepX = gradient.x * options.rate * dt
  let stepY = gradient.y * options.rate * dt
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

export function project(camera: Camera, x: number, y: number, z: number): Point {
  const across = x * Math.cos(camera.yaw) - y * Math.sin(camera.yaw)
  const depth = x * Math.sin(camera.yaw) + y * Math.cos(camera.yaw)
  const up = depth * Math.sin(camera.elevation) + z * Math.cos(camera.elevation)
  return { x: camera.centerX + camera.scale * across, y: camera.centerY - camera.scale * up }
}

export function unproject(camera: Camera, screenX: number, screenY: number): Point {
  const across = (screenX - camera.centerX) / camera.scale
  const up = (camera.centerY - screenY) / camera.scale
  const depth = up / Math.sin(camera.elevation)
  return clampToBounds({
    x: across * Math.cos(camera.yaw) + depth * Math.sin(camera.yaw),
    y: depth * Math.cos(camera.yaw) - across * Math.sin(camera.yaw),
  })
}

export function fitCamera(width: number, height: number, yaw: number, elevation: number, margins: Margins): Camera {
  const unit: Camera = { yaw, elevation, scale: 1, centerX: 0, centerY: 0 }
  const corners: Point[] = [
    { x: -BOUNDS.halfWidth, y: -BOUNDS.halfDepth },
    { x: BOUNDS.halfWidth, y: -BOUNDS.halfDepth },
    { x: BOUNDS.halfWidth, y: BOUNDS.halfDepth },
    { x: -BOUNDS.halfWidth, y: BOUNDS.halfDepth },
  ]
  const crest = [
    { x: -BOUNDS.halfWidth * PEAK_REACH.x, y: -BOUNDS.halfDepth * PEAK_REACH.y },
    { x: BOUNDS.halfWidth * PEAK_REACH.x, y: -BOUNDS.halfDepth * PEAK_REACH.y },
    { x: BOUNDS.halfWidth * PEAK_REACH.x, y: BOUNDS.halfDepth * PEAK_REACH.y },
    { x: -BOUNDS.halfWidth * PEAK_REACH.x, y: BOUNDS.halfDepth * PEAK_REACH.y },
  ]
  const projected = [
    ...corners.map((corner) => project(unit, corner.x, corner.y, -0.08)),
    ...crest.map((corner) => project(unit, corner.x, corner.y, HEIGHT * CREST)),
  ]
  const left = Math.min(...projected.map((point) => point.x))
  const right = Math.max(...projected.map((point) => point.x))
  const top = Math.min(...projected.map((point) => point.y))
  const bottom = Math.max(...projected.map((point) => point.y))

  const availableWidth = Math.max(1, width - margins.left - margins.right)
  const availableHeight = Math.max(1, height - margins.top - margins.bottom)
  const scale = Math.min(availableWidth / (right - left), availableHeight / (bottom - top))
  const centerX = margins.left + (availableWidth - scale * (right - left)) / 2 - scale * left
  const centerY = margins.top + (availableHeight - scale * (bottom - top)) / 2 - scale * top
  return { yaw, elevation, scale, centerX, centerY }
}

export function isVisible(field: readonly Kernel[], camera: Camera, x: number, y: number, z: number): boolean {
  const towardX = -Math.sin(camera.yaw)
  const towardY = -Math.cos(camera.yaw)
  const rise = Math.tan(camera.elevation)
  for (let step = 1; step <= 16; step += 1) {
    const distance = step * 0.1
    const px = x + towardX * distance
    const py = y + towardY * distance
    if (Math.abs(px) > BOUNDS.halfWidth || Math.abs(py) > BOUNDS.halfDepth) return true
    if (HEIGHT * value(field, px, py) > z + distance * rise + 0.02) return false
  }
  return true
}
