import { project, type Camera, type Projected } from '../lib/camera.ts'
import type { Kernel } from '../lib/landscape.ts'
import { occluded } from '../lib/terrain.ts'
import type { Vec3 } from '../lib/vec3.ts'
import type { Palette } from './palette.ts'

export interface Scene {
  camera: Camera
  field: readonly Kernel[]
  palette: Palette
  compact: boolean
}

export function worldSize(scene: Scene, pixels: number): number {
  return (pixels * scene.camera.distance) / scene.camera.focal
}

export function pixelSize(scene: Scene, size: number, depth: number): number {
  return (size * scene.camera.focal) / depth
}

export function visible(scene: Scene, point: Vec3): Projected | null {
  const at = project(scene.camera, point)
  if (at === null) return null
  return occluded(scene.field, scene.camera.eye, point) ? null : at
}
