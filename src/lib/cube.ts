import { add, dot, normalize, scale, sub, vec, type Vec3 } from './vec3.ts'

export interface Face {
  corners: readonly [number, number, number, number]
  normal: Vec3
}

export const CORNER_COUNT = 8

export const EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
]

export const FACES: readonly Face[] = [
  { corners: [1, 3, 7, 5], normal: vec(1, 0, 0) },
  { corners: [0, 4, 6, 2], normal: vec(-1, 0, 0) },
  { corners: [2, 6, 7, 3], normal: vec(0, 1, 0) },
  { corners: [0, 1, 5, 4], normal: vec(0, -1, 0) },
  { corners: [4, 5, 7, 6], normal: vec(0, 0, 1) },
  { corners: [0, 2, 3, 1], normal: vec(0, 0, -1) },
]

const LIGHT = normalize(vec(-0.45, -0.55, 0.7))

export function cornerOf(center: Vec3, half: number, index: number): Vec3 {
  return vec(
    center.x + ((index & 1) === 0 ? -half : half),
    center.y + ((index & 2) === 0 ? -half : half),
    center.z + ((index & 4) === 0 ? -half : half),
  )
}

export function cubeCorners(center: Vec3, half: number): Vec3[] {
  return Array.from({ length: CORNER_COUNT }, (_, index) => cornerOf(center, half, index))
}

export function visibleFaces(center: Vec3, half: number, eye: Vec3): Face[] {
  return FACES.filter((face) => dot(face.normal, sub(eye, add(center, scale(face.normal, half)))) > 0)
}

export function tone(normal: Vec3): number {
  return 0.4 + 0.6 * Math.max(0, dot(normal, LIGHT))
}
