import { fitDistance, orbit, type Camera, type Viewport } from './camera.ts'
import { BOUNDS } from './landscape.ts'
import { FLOOR_HEIGHT, PEAK } from './terrain.ts'
import { vec, type Vec3 } from './vec3.ts'
import type { Margins } from './view.ts'

export interface Flight extends Viewport {
  margins: Margins
  rotated: boolean
}

export interface Pose {
  azimuth: number
  elevation: number
}

const TURN = Math.PI * 2
const FIELD_OF_VIEW = 0.5
const FOOTPRINT = 0.95
const FOOTPRINT_POINTS = 28
const FOOTPRINT_EXPONENT = 4
const TARGET = vec(0, 0, (PEAK + FLOOR_HEIGHT) / 2 - 0.04)
export const AXIS_OVERSHOOT = 0.32
const AZIMUTH_SAMPLES = 17
const ELEVATION_SAMPLES = 7

export const SWAY = {
  azimuth: { swing: 0.55, period: 36, phase: -0.75 },
  elevation: { centre: 0.86, swing: 0.12, period: 24, phase: 1.3 },
} as const

export const FOOTPRINT_CORNERS: readonly Vec3[] = Array.from({ length: FOOTPRINT_POINTS }, (_, index) => {
  const angle = (index / FOOTPRINT_POINTS) * TURN
  const reach = 2 / FOOTPRINT_EXPONENT
  const x = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** reach
  const y = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** reach
  return [FLOOR_HEIGHT, PEAK].map((height) => vec(x * BOUNDS.halfWidth * FOOTPRINT, y * BOUNDS.halfDepth * FOOTPRINT, height))
}).flat()

export const AXIS_TIPS: readonly [Vec3, Vec3, Vec3] = [
  vec(BOUNDS.halfWidth + AXIS_OVERSHOOT, -BOUNDS.halfDepth, FLOOR_HEIGHT),
  vec(-BOUNDS.halfWidth, BOUNDS.halfDepth + AXIS_OVERSHOOT, FLOOR_HEIGHT),
  vec(-BOUNDS.halfWidth, -BOUNDS.halfDepth, PEAK + AXIS_OVERSHOOT),
]

export const FIGURE_POINTS: readonly Vec3[] = [...FOOTPRINT_CORNERS, ...AXIS_TIPS]

export function poseAt(seconds: number): Pose {
  const { azimuth, elevation } = SWAY
  return {
    azimuth: azimuth.swing * Math.sin((TURN * seconds) / azimuth.period + azimuth.phase),
    elevation: elevation.centre + elevation.swing * Math.sin((TURN * seconds) / elevation.period + elevation.phase),
  }
}

function spread(centre: number, swing: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => centre + swing * (2 * (index / (count - 1)) - 1))
}

export function planFlight(view: Flight): (seconds: number) => Camera {
  const quarter = view.rotated ? Math.PI / 2 : 0
  const lens = { target: TARGET, fov: FIELD_OF_VIEW, width: view.width, height: view.height }
  let distance = 0
  for (const azimuth of spread(0, SWAY.azimuth.swing, AZIMUTH_SAMPLES)) {
    for (const elevation of spread(SWAY.elevation.centre, SWAY.elevation.swing, ELEVATION_SAMPLES)) {
      const fit = fitDistance({ ...lens, azimuth: azimuth + quarter, elevation }, FIGURE_POINTS, view.margins)
      distance = Math.max(distance, fit)
    }
  }
  return (seconds) => {
    const pose = poseAt(seconds)
    return orbit({ ...lens, azimuth: pose.azimuth + quarter, elevation: pose.elevation, distance })
  }
}
