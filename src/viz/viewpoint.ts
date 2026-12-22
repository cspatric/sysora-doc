import type { Camera } from '../lib/camera.ts'
import type { Palette } from './palette.ts'

export interface Viewpoint {
  camera: Camera
  palette: Palette
  compact: boolean
}

export function pixelSize(view: Pick<Viewpoint, 'camera'>, size: number, depth: number): number {
  return (size * view.camera.focal) / depth
}
