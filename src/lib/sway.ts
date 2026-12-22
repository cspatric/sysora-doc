import { fitDistance, orbit, type Camera, type Viewport } from './camera.ts'
import { BASELINE } from './fleet.ts'
import { vec, type Vec3 } from './vec3.ts'
import type { Margins } from './view.ts'
import { AXIS_TIPS, EXTENT, FLOOR_CORNERS, PEAKS, WORLD } from './world.ts'

export interface Sway extends Viewport {
  margins: Margins
}

export interface Pose {
  azimuth: number
  elevation: number
}

const TURN = Math.PI * 2
const FIELD_OF_VIEW = 0.5
const TARGET = vec(EXTENT / 2, EXTENT / 2, BASELINE[1] * WORLD)
const AZIMUTH_SAMPLES = 17
const ELEVATION_SAMPLES = 7

export const SWAY = {
  azimuth: { centre: 0.62, swing: 0.32, period: 36, phase: -0.75 },
  elevation: { centre: 0.52, swing: 0.1, period: 24, phase: 1.3 },
} as const

export const FIGURE_POINTS: readonly Vec3[] = [...FLOOR_CORNERS, ...AXIS_TIPS, ...PEAKS]

export function poseAt(seconds: number): Pose {
  const { azimuth, elevation } = SWAY
  return {
    azimuth: azimuth.centre + azimuth.swing * Math.sin((TURN * seconds) / azimuth.period + azimuth.phase),
    elevation: elevation.centre + elevation.swing * Math.sin((TURN * seconds) / elevation.period + elevation.phase),
  }
}

function spread(centre: number, swing: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => centre + swing * (2 * (index / (count - 1)) - 1))
}

export function planSway(view: Sway): (seconds: number) => Camera {
  const lens = { target: TARGET, fov: FIELD_OF_VIEW, width: view.width, height: view.height }
  let distance = 0
  for (const azimuth of spread(SWAY.azimuth.centre, SWAY.azimuth.swing, AZIMUTH_SAMPLES)) {
    for (const elevation of spread(SWAY.elevation.centre, SWAY.elevation.swing, ELEVATION_SAMPLES)) {
      distance = Math.max(distance, fitDistance({ ...lens, azimuth, elevation }, FIGURE_POINTS, view.margins))
    }
  }
  return (seconds) => {
    const pose = poseAt(seconds)
    return orbit({ ...lens, azimuth: pose.azimuth, elevation: pose.elevation, distance })
  }
}
