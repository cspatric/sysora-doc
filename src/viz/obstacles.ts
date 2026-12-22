import { project } from '../lib/camera.ts'
import { FACES } from '../lib/cube.ts'
import { mix, vec, type Vec3 } from '../lib/vec3.ts'
import { AXIS_TIPS, bandCorner } from '../lib/world.ts'
import { axisLabels, ticksOf } from './grid.ts'
import { CUBE_HALF, type Placed } from './pods.ts'
import type { Obstacle } from './tag.ts'
import { pixelSize, type Viewpoint } from './viewpoint.ts'

export const AXIS_SAMPLES = 20
export const VECTOR_SAMPLES = 8
export const EDGE_SAMPLES = 8
export const POD_WEIGHT = 6
export const TIP_WEIGHT = 3
export const TICK_WEIGHT = 2
export const EDGE_WEIGHT = 2
export const LABEL_WEIGHT = 4
const LABEL_HALF = 11
const LABEL_REACH = 12
const POD_REACH = 1.25
const ORIGIN = vec(0, 0, 0)

export function obstaclesOf(
  view: Pick<Viewpoint, 'camera' | 'compact'>,
  placed: readonly Placed[],
  lit: readonly number[] = [],
): Obstacle[] {
  const found: Obstacle[] = []
  const add = (at: Vec3, weight: number): void => {
    const projected = project(view.camera, at)
    if (projected) found.push({ x: projected.x, y: projected.y, weight })
  }
  const trace = (to: Vec3, samples: number): void => {
    for (let step = 1; step < samples; step += 1) add(mix(ORIGIN, to, step / samples), 1)
  }

  for (const tip of AXIS_TIPS) {
    trace(tip, AXIS_SAMPLES)
    add(tip, TIP_WEIGHT)
  }
  for (const label of axisLabels(view.camera)) {
    const shift = label.align === 'left' ? LABEL_HALF : label.align === 'right' ? -LABEL_HALF : 0
    found.push({ x: label.x + shift, y: label.y, weight: LABEL_WEIGHT, radius: LABEL_REACH })
  }
  if (!view.compact) {
    for (const slot of [0, 1, 2] as const) for (const tick of ticksOf(slot)) add(tick.to, TICK_WEIGHT)
  }
  for (const index of lit) {
    const face = FACES[index]
    if (!face) continue
    face.corners.forEach((corner, at) => {
      const from = bandCorner(corner)
      const to = bandCorner(face.corners[(at + 1) % face.corners.length] ?? corner)
      for (let step = 0; step < EDGE_SAMPLES; step += 1) add(mix(from, to, step / EDGE_SAMPLES), EDGE_WEIGHT)
    })
  }
  for (const entry of placed) {
    trace(entry.centre, VECTOR_SAMPLES)
    found.push({ x: entry.at.x, y: entry.at.y, weight: POD_WEIGHT, radius: pixelSize(view, CUBE_HALF * POD_REACH, entry.at.depth) })
  }
  return found
}
