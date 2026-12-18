import { describe, expect, it } from 'vitest'
import { orbit, project, rayThrough } from './camera.ts'
import { BOUNDS, modesAt, prepare, type Mode } from './landscape.ts'
import {
  PEAK,
  RELIEF,
  castRay,
  edgeFade,
  elevation,
  elevationRate,
  occluded,
  surfaceHeight,
  surfaceNormal,
  surfacePoint,
  surfaceSlope,
} from './terrain.ts'
import { dot, length, vec } from './vec3.ts'

const well: Mode = { weight: 1, x: 0, y: 0, sigmaX: 0.5, sigmaY: 0.5, angle: 0 }
const bowl = prepare([well])
const scene = prepare(modesAt(0))

describe('elevation', () => {
  it('starts at zero, rises with the loss and saturates below the peak', () => {
    expect(elevation(0)).toBe(0)
    expect(elevation(1)).toBeGreaterThan(0)
    expect(elevation(2)).toBeGreaterThan(elevation(1))
    expect(elevation(40)).toBeLessThan(PEAK)
    expect(elevation(40)).toBeGreaterThan(PEAK * 0.999)
    expect(elevation(-1)).toBeCloseTo(-elevation(1), 12)
  })

  it('has a rate that matches the finite difference', () => {
    for (const value of [-0.5, 0, 0.8, 2.5, 6]) {
      const step = 1e-5
      const numeric = (elevation(value + step) - elevation(value - step)) / (2 * step)
      expect(elevationRate(value)).toBeCloseTo(numeric, 7)
    }
    expect(elevationRate(0)).toBeCloseTo(RELIEF.scale, 12)
  })
})

describe('surface', () => {
  it('is lowest at the bottom of a well', () => {
    const bottom = surfaceHeight(bowl, 0, 0)
    for (const [x, y] of [
      [0.3, 0],
      [0, -0.6],
      [-1.2, 0.8],
    ] as const) {
      expect(surfaceHeight(bowl, x, y)).toBeGreaterThan(bottom)
    }
  })

  it('has a slope that matches the finite difference of the height', () => {
    for (const [x, y] of [
      [0.4, -0.2],
      [-1.1, 0.7],
      [1.6, 0.3],
    ] as const) {
      const step = 1e-5
      const slope = surfaceSlope(scene, x, y)
      const gx = (surfaceHeight(scene, x + step, y) - surfaceHeight(scene, x - step, y)) / (2 * step)
      const gy = (surfaceHeight(scene, x, y + step) - surfaceHeight(scene, x, y - step)) / (2 * step)
      expect(slope.x).toBeCloseTo(gx, 5)
      expect(slope.y).toBeCloseTo(gy, 5)
    }
  })

  it('has unit normals that point up, flat at the bottom of a well and tilted on a wall', () => {
    const flat = surfaceNormal(bowl, 0, 0)
    expect(flat.z).toBeCloseTo(1, 9)
    const wall = surfaceNormal(bowl, 0.7, 0)
    expect(length(wall)).toBeCloseTo(1, 12)
    expect(wall.z).toBeGreaterThan(0)
    expect(wall.z).toBeLessThan(1)
    expect(wall.x).toBeLessThan(0)
  })

  it('lifts a point off the surface', () => {
    expect(surfacePoint(scene, 0.5, 0.2, 0.05).z).toBeCloseTo(surfaceHeight(scene, 0.5, 0.2) + 0.05, 12)
  })
})

describe('edgeFade', () => {
  it('is solid in the middle and gone at the border and the corners', () => {
    expect(edgeFade(0, 0)).toBe(1)
    expect(edgeFade(BOUNDS.halfWidth * 0.5, BOUNDS.halfDepth * 0.5)).toBe(1)
    expect(edgeFade(BOUNDS.halfWidth, 0)).toBe(0)
    expect(edgeFade(0, BOUNDS.halfDepth)).toBe(0)
    expect(edgeFade(BOUNDS.halfWidth, BOUNDS.halfDepth)).toBe(0)
  })

  it('falls monotonically toward the border', () => {
    let last = 1
    for (let step = 0; step <= 20; step += 1) {
      const value = edgeFade((BOUNDS.halfWidth * step) / 20, 0)
      expect(value).toBeLessThanOrEqual(last + 1e-12)
      last = value
    }
  })
})

describe('occluded', () => {
  it('sees the bottom of a well from above', () => {
    expect(occluded(bowl, vec(0.4, -0.4, 3), surfacePoint(bowl, 0, 0, 0.01))).toBe(false)
  })

  it('does not see the bottom of a well from beyond its near wall', () => {
    expect(occluded(bowl, vec(-2.1, 0, 0.1), surfacePoint(bowl, 0, 0, 0.01))).toBe(true)
  })

  it('sees a point on the inner wall from above the rim', () => {
    expect(occluded(bowl, vec(-2.1, 0, 2), surfacePoint(bowl, -0.7, 0, 0.01))).toBe(false)
  })
})

describe('castRay', () => {
  const camera = orbit({
    target: vec(0, 0, 0.2),
    distance: 7,
    azimuth: 0.25,
    elevation: 0.75,
    fov: 0.5,
    width: 720,
    height: 600,
  })

  it('finds the surface point under a pixel', () => {
    for (const [x, y] of [
      [-1.4, 0.5],
      [0.2, -0.5],
      [1.3, 0.35],
      [0.6, 0.9],
    ] as const) {
      const point = surfacePoint(scene, x, y)
      const seen = project(camera, point)
      expect(seen).not.toBeNull()
      if (!seen) continue
      const hit = castRay(scene, rayThrough(camera, seen.x, seen.y))
      expect(hit).not.toBeNull()
      if (!hit) continue
      expect(Math.hypot(hit.x - point.x, hit.y - point.y)).toBeLessThan(2e-3)
      expect(hit.z).toBeCloseTo(surfaceHeight(scene, hit.x, hit.y), 4)
    }
  })

  it('misses when the ray points away from the plate', () => {
    expect(castRay(scene, { origin: vec(0, -5, 3), direction: vec(0, -0.3, 1) })).toBeNull()
    expect(castRay(scene, { origin: vec(9, 0, 2), direction: vec(1, 0, 0) })).toBeNull()
  })

  it('hits straight under a vertical ray', () => {
    const hit = castRay(scene, { origin: vec(0.4, -0.3, 5), direction: vec(0, 0, -1) })
    expect(hit).not.toBeNull()
    expect(hit?.x).toBeCloseTo(0.4, 9)
    expect(hit?.z).toBeCloseTo(surfaceHeight(scene, 0.4, -0.3), 4)
    expect(dot(vec(0, 0, 1), vec(0, 0, 1))).toBe(1)
  })
})
