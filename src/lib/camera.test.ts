import { describe, expect, it } from 'vitest'
import { FAR, NEAR, createCamera, fitDistance, orbit, project, rayThrough, viewProjection } from './camera.ts'
import { add, dot, length, scale, sub, vec } from './vec3.ts'

const lens = { fov: 0.6, width: 800, height: 500 }
const target = vec(0.2, -0.1, 0.3)

function through(matrix: Float32Array, point: { x: number; y: number; z: number }) {
  const column = [point.x, point.y, point.z, 1]
  const row = (index: number) => column.reduce((sum, value, at) => sum + (matrix[at * 4 + index] ?? 0) * value, 0)
  return { x: row(0), y: row(1), z: row(2), w: row(3) }
}

describe('orbit', () => {
  it('keeps the eye at the distance and looks at the target', () => {
    for (const [azimuth, elevation] of [
      [0, 0.8],
      [0.6, 0.4],
      [-1.2, 1.1],
    ] as const) {
      const camera = orbit({ ...lens, target, distance: 7, azimuth, elevation })
      expect(length(sub(camera.eye, target))).toBeCloseTo(7, 9)
      expect(camera.distance).toBeCloseTo(7, 9)
      const seen = project(camera, target)
      expect(seen?.x).toBeCloseTo(400, 6)
      expect(seen?.y).toBeCloseTo(250, 6)
      expect(seen?.depth).toBeCloseTo(7, 9)
    }
  })

  it('raises the eye with the elevation and swings it around with the azimuth', () => {
    const low = orbit({ ...lens, target, distance: 5, azimuth: 0, elevation: 0.3 })
    const high = orbit({ ...lens, target, distance: 5, azimuth: 0, elevation: 1.2 })
    expect(high.eye.z).toBeGreaterThan(low.eye.z)
    const south = orbit({ ...lens, target, distance: 5, azimuth: 0, elevation: 0.5 })
    const east = orbit({ ...lens, target, distance: 5, azimuth: Math.PI / 2, elevation: 0.5 })
    expect(south.eye.y).toBeLessThan(target.y)
    expect(east.eye.x).toBeGreaterThan(target.x)
  })

  it('builds an orthonormal basis even when looking straight down', () => {
    const camera = createCamera({ ...lens, eye: vec(0, 0, 5), target: vec(0, 0, 0) })
    expect(length(camera.right)).toBeCloseTo(1, 9)
    expect(length(camera.up)).toBeCloseTo(1, 9)
    expect(dot(camera.right, camera.up)).toBeCloseTo(0, 9)
    expect(dot(camera.forward, camera.up)).toBeCloseTo(0, 9)
  })
})

describe('project', () => {
  const camera = orbit({ ...lens, target, distance: 6, azimuth: 0.3, elevation: 0.7 })

  it('rejects points behind the camera', () => {
    expect(project(camera, add(camera.eye, scale(camera.forward, -2)))).toBeNull()
  })

  it('moves a point up on the screen when it rises', () => {
    const low = project(camera, vec(0, 0, 0))
    const high = project(camera, vec(0, 0, 0.5))
    expect(high && low && high.y < low.y).toBe(true)
  })

  it('shrinks with the depth', () => {
    const near = project(camera, add(target, scale(camera.right, 1)))
    const far = project(camera, add(add(target, scale(camera.forward, 4)), scale(camera.right, 1)))
    expect(near && far && Math.abs(far.x - 400) < Math.abs(near.x - 400)).toBe(true)
  })

  it('is inverted by the ray through the same pixel', () => {
    for (const point of [vec(1.2, 0.4, 0.2), vec(-1.8, -0.9, 0), vec(0.3, 1.1, 0.5)]) {
      const seen = project(camera, point)
      expect(seen).not.toBeNull()
      if (!seen) continue
      const ray = rayThrough(camera, seen.x, seen.y)
      const toward = sub(point, ray.origin)
      const reach = dot(toward, ray.direction)
      const closest = add(ray.origin, scale(ray.direction, reach))
      expect(length(sub(closest, point))).toBeLessThan(1e-9)
    }
  })
})

describe('viewProjection', () => {
  const camera = orbit({ ...lens, target, distance: 6, azimuth: -0.4, elevation: 0.9 })
  const matrix = viewProjection(camera)

  it('lands where project puts a point', () => {
    for (const point of [vec(0, 0, 0), vec(1.9, -1.1, 0.4), vec(-2, 1.2, 0.1)]) {
      const clip = through(matrix, point)
      const seen = project(camera, point)
      expect(seen).not.toBeNull()
      expect(((clip.x / clip.w + 1) / 2) * camera.width).toBeCloseTo(seen?.x ?? Number.NaN, 4)
      expect(((1 - clip.y / clip.w) / 2) * camera.height).toBeCloseTo(seen?.y ?? Number.NaN, 4)
      expect(clip.w).toBeCloseTo(seen?.depth ?? Number.NaN, 5)
    }
  })

  it('maps the near plane to -1 and the far plane to 1', () => {
    const near = through(matrix, add(camera.eye, scale(camera.forward, NEAR)))
    const far = through(matrix, add(camera.eye, scale(camera.forward, FAR)))
    expect(near.z / near.w).toBeCloseTo(-1, 4)
    expect(far.z / far.w).toBeCloseTo(1, 4)
  })

  it('writes into a given array', () => {
    const out = new Float32Array(16)
    expect(viewProjection(camera, out)).toBe(out)
  })
})

describe('fitDistance', () => {
  const margins = { left: 20, right: 30, top: 40, bottom: 25 }
  const points = [vec(-2, -1, 0), vec(2, -1, 0), vec(2, 1, 0.5), vec(-2, 1, 0.5)]
  const params = { ...lens, target, azimuth: 0.2, elevation: 0.8 }

  it('keeps every point inside the margins and touches them', () => {
    const distance = fitDistance(params, points, margins)
    const camera = orbit({ ...params, distance })
    const seen = points.map((point) => project(camera, point))
    const xs = seen.map((entry) => entry?.x ?? Number.NaN)
    const ys = seen.map((entry) => entry?.y ?? Number.NaN)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(margins.left - 1e-3)
    expect(Math.max(...xs)).toBeLessThanOrEqual(lens.width - margins.right + 1e-3)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(margins.top - 1e-3)
    expect(Math.max(...ys)).toBeLessThanOrEqual(lens.height - margins.bottom + 1e-3)
    const touches =
      Math.min(...xs) < margins.left + 0.5 ||
      Math.max(...xs) > lens.width - margins.right - 0.5 ||
      Math.min(...ys) < margins.top + 0.5 ||
      Math.max(...ys) > lens.height - margins.bottom - 0.5
    expect(touches).toBe(true)
  })

  it('backs off further for a smaller viewport', () => {
    const wide = fitDistance(params, points, margins)
    const small = fitDistance({ ...params, width: 400, height: 250 }, points, margins)
    expect(small).toBeGreaterThan(wide)
  })
})
