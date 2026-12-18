import { describe, expect, it } from 'vitest'
import { modesAt, prepare, type Mode } from './landscape.ts'
import { createWalker, legs, type Walker } from './spider.ts'
import { BODY_LIFT, OUTLINE_POINTS, stand } from './spider3d.ts'
import { surfaceHeight, surfaceNormal } from './terrain.ts'
import { dot, length, sub } from './vec3.ts'

const well: Mode = { weight: 1, x: 0, y: 0, sigmaX: 0.6, sigmaY: 0.6, angle: 0 }
const bowl = prepare([well])
const scene = prepare(modesAt(0))
const SIZE = 0.1
const pose = { phase: 0.7, reach: 1 }

function walker(x: number, y: number, heading: number): Walker {
  return createWalker({ x, y }, heading)
}

describe('stand', () => {
  it('rests the body origin on the surface with a unit tangent frame', () => {
    for (const [x, y, heading] of [
      [0.4, -0.2, 0.3],
      [-1.2, 0.5, 2.4],
      [1.5, 0.9, -1.1],
    ] as const) {
      const spider = stand(scene, walker(x, y, heading), SIZE, pose)
      expect(spider.origin.z).toBeCloseTo(surfaceHeight(scene, x, y), 12)
      expect(length(spider.forward)).toBeCloseTo(1, 9)
      expect(length(spider.side)).toBeCloseTo(1, 9)
      expect(dot(spider.forward, spider.normal)).toBeCloseTo(0, 9)
      expect(dot(spider.side, spider.normal)).toBeCloseTo(0, 9)
      expect(dot(spider.forward, spider.side)).toBeCloseTo(0, 9)
    }
  })

  it('faces the heading on flat ground and tilts along the slope otherwise', () => {
    const flat = stand(bowl, walker(0, 0, 0.8), SIZE, pose)
    expect(flat.forward.x).toBeCloseTo(Math.cos(0.8), 9)
    expect(flat.forward.y).toBeCloseTo(Math.sin(0.8), 9)
    expect(flat.forward.z).toBeCloseTo(0, 9)

    const uphill = stand(bowl, walker(0.7, 0, 0), SIZE, pose)
    expect(uphill.forward.z).toBeGreaterThan(0)
    const downhill = stand(bowl, walker(0.7, 0, Math.PI), SIZE, pose)
    expect(downhill.forward.z).toBeLessThan(0)
    expect(uphill.normal).toEqual(surfaceNormal(bowl, 0.7, 0))
  })

  it('plants every foot at or above the surface and lifts it by the stride', () => {
    for (const [x, y, heading] of [
      [0.3, 0.1, 0.4],
      [-1.4, -0.6, 3],
      [1.8, 0.2, 1.7],
    ] as const) {
      for (const phase of [0, 1.1, 2.3, 4.0]) {
        const spider = stand(scene, walker(x, y, heading), SIZE, { phase, reach: 1 })
        const lifts = legs(phase, 1).map((leg) => leg.foot.z * SIZE)
        spider.limbs.forEach((limb, index) => {
          const ground = surfaceHeight(scene, limb.foot.x, limb.foot.y)
          expect(limb.foot.z - ground).toBeCloseTo(lifts[index] ?? 0, 9)
          expect(limb.foot.z).toBeGreaterThanOrEqual(ground - 1e-12)
        })
      }
    }
  })

  it('puts the hips above the body plane and the knees above the hips', () => {
    const spider = stand(scene, walker(0.2, -0.3, 0.9), SIZE, pose)
    expect(spider.limbs).toHaveLength(8)
    for (const limb of spider.limbs) {
      expect(dot(sub(limb.hip, spider.origin), spider.normal)).toBeGreaterThan(0)
      expect(dot(sub(limb.knee, limb.hip), spider.normal)).toBeGreaterThan(0)
    }
  })

  it('scales every dimension with the body size', () => {
    const small = stand(scene, walker(0.2, -0.3, 0.9), SIZE, pose)
    const large = stand(scene, walker(0.2, -0.3, 0.9), SIZE * 2, pose)
    const reach = (spider: ReturnType<typeof stand>) => length(sub(spider.abdomen[0] ?? spider.origin, spider.origin))
    expect(reach(large) / reach(small)).toBeCloseTo(2, 2)
  })

  it('outlines the abdomen and the head above the surface', () => {
    const spider = stand(scene, walker(0.2, -0.3, 0.9), SIZE, pose)
    expect(spider.abdomen).toHaveLength(OUTLINE_POINTS)
    expect(spider.head).toHaveLength(OUTLINE_POINTS)
    for (const point of [...spider.abdomen, ...spider.head]) {
      expect(dot(sub(point, spider.origin), spider.normal)).toBeCloseTo(BODY_LIFT * SIZE, 9)
    }
    const heading = { x: Math.cos(0.9), y: Math.sin(0.9) }
    const centre = (ring: typeof spider.head) => ({
      x: ring.reduce((sum, point) => sum + point.x, 0) / ring.length,
      y: ring.reduce((sum, point) => sum + point.y, 0) / ring.length,
    })
    const head = centre(spider.head)
    const abdomen = centre(spider.abdomen)
    expect((head.x - abdomen.x) * heading.x + (head.y - abdomen.y) * heading.y).toBeGreaterThan(0)
  })
})
