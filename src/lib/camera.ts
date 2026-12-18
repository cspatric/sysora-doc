import { UP, add, cross, dot, normalize, scale, sub, type Vec3 } from './vec3.ts'
import type { Margins } from './view.ts'

export interface Viewport {
  width: number
  height: number
}

export interface LookAt extends Viewport {
  eye: Vec3
  target: Vec3
  fov: number
}

export interface Camera extends Viewport {
  eye: Vec3
  target: Vec3
  right: Vec3
  up: Vec3
  forward: Vec3
  fov: number
  focal: number
  distance: number
}

export interface Orbit extends Viewport {
  target: Vec3
  distance: number
  azimuth: number
  elevation: number
  fov: number
}

export interface Projected {
  x: number
  y: number
  depth: number
}

export interface Ray {
  origin: Vec3
  direction: Vec3
}

type Row = readonly [number, number, number, number]

export const NEAR = 0.1
export const FAR = 80

export function createCamera({ eye, target, fov, width, height }: LookAt): Camera {
  const offset = sub(target, eye)
  const forward = normalize(offset)
  const side = cross(forward, UP)
  const right = dot(side, side) < 1e-12 ? { x: 1, y: 0, z: 0 } : normalize(side)
  return {
    eye,
    target,
    right,
    up: cross(right, forward),
    forward,
    fov,
    width,
    height,
    focal: height / 2 / Math.tan(fov / 2),
    distance: Math.hypot(offset.x, offset.y, offset.z),
  }
}

export function orbit({ target, distance, azimuth, elevation, ...lens }: Orbit): Camera {
  const flat = distance * Math.cos(elevation)
  const eye = add(target, {
    x: flat * Math.sin(azimuth),
    y: -flat * Math.cos(azimuth),
    z: distance * Math.sin(elevation),
  })
  return createCamera({ eye, target, ...lens })
}

export function project(camera: Camera, point: Vec3): Projected | null {
  const offset = sub(point, camera.eye)
  const depth = dot(offset, camera.forward)
  if (depth < NEAR) return null
  const ratio = camera.focal / depth
  return {
    x: camera.width / 2 + dot(offset, camera.right) * ratio,
    y: camera.height / 2 - dot(offset, camera.up) * ratio,
    depth,
  }
}

export function rayThrough(camera: Camera, x: number, y: number): Ray {
  const sideways = (x - camera.width / 2) / camera.focal
  const upward = (camera.height / 2 - y) / camera.focal
  const direction = add(camera.forward, add(scale(camera.right, sideways), scale(camera.up, upward)))
  return { origin: camera.eye, direction: normalize(direction) }
}

export function viewProjection(camera: Camera, out: Float32Array = new Float32Array(16)): Float32Array {
  const { eye, right, up, forward } = camera
  const lens = 1 / Math.tan(camera.fov / 2)
  const aspect = camera.width / camera.height
  const depthA = (FAR + NEAR) / (NEAR - FAR)
  const depthB = (2 * FAR * NEAR) / (NEAR - FAR)
  const first: Row = [right.x, right.y, right.z, -dot(right, eye)]
  const second: Row = [up.x, up.y, up.z, -dot(up, eye)]
  const third: Row = [-forward.x, -forward.y, -forward.z, dot(forward, eye)]

  const put = (column: 0 | 1 | 2 | 3) => {
    out[column * 4] = (first[column] * lens) / aspect
    out[column * 4 + 1] = second[column] * lens
    out[column * 4 + 2] = depthA * third[column] + (column === 3 ? depthB : 0)
    out[column * 4 + 3] = -third[column]
  }
  put(0)
  put(1)
  put(2)
  put(3)
  return out
}

export function fitDistance(params: Omit<Orbit, 'distance'>, points: readonly Vec3[], margins: Margins): number {
  const fits = (distance: number) => {
    const camera = orbit({ ...params, distance })
    return points.every((point) => {
      const seen = project(camera, point)
      return (
        seen !== null &&
        seen.x >= margins.left &&
        seen.x <= camera.width - margins.right &&
        seen.y >= margins.top &&
        seen.y <= camera.height - margins.bottom
      )
    })
  }
  let near = 0.5
  let far = 60
  if (!fits(far)) return far
  for (let step = 0; step < 32; step += 1) {
    const middle = (near + far) / 2
    if (fits(middle)) far = middle
    else near = middle
  }
  return far
}
