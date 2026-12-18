import type { Kernel } from './landscape.ts'
import { ABDOMEN, HEAD, legs, type Gait, type Joint, type Walker } from './spider.ts'
import { surfaceHeight, surfaceNormal, surfacePoint } from './terrain.ts'
import { add, cross, dot, normalize, scale, sub, type Vec3 } from './vec3.ts'

export interface Limb {
  hip: Vec3
  knee: Vec3
  foot: Vec3
}

export interface Standing {
  origin: Vec3
  normal: Vec3
  forward: Vec3
  side: Vec3
  abdomen: Vec3[]
  head: Vec3[]
  limbs: Limb[]
}

export const OUTLINE_POINTS = 14
export const BODY_LIFT = 0.16

function outline(centre: Vec3, forward: Vec3, side: Vec3, along: number, across: number): Vec3[] {
  return Array.from({ length: OUTLINE_POINTS }, (_, index) => {
    const angle = (index / OUTLINE_POINTS) * Math.PI * 2
    return add(centre, add(scale(forward, Math.cos(angle) * along), scale(side, Math.sin(angle) * across)))
  })
}

export function stand(field: readonly Kernel[], walker: Walker, size: number, pose: Gait): Standing {
  const origin = surfacePoint(field, walker.x, walker.y)
  const normal = surfaceNormal(field, walker.x, walker.y)
  const heading = { x: Math.cos(walker.heading), y: Math.sin(walker.heading), z: 0 }
  const forward = normalize(sub(heading, scale(normal, dot(heading, normal))))
  const side = cross(normal, forward)
  const planarSide = { x: -heading.y, y: heading.x }

  const raised = (joint: Joint): Vec3 =>
    add(origin, add(add(scale(forward, joint.x * size), scale(side, joint.y * size)), scale(normal, joint.z * size)))
  const grounded = (joint: Joint): Vec3 => {
    const x = origin.x + (heading.x * joint.x + planarSide.x * joint.y) * size
    const y = origin.y + (heading.y * joint.x + planarSide.y * joint.y) * size
    return { x, y, z: surfaceHeight(field, x, y) + joint.z * size }
  }
  const centre = (offset: number) => raised({ x: offset, y: 0, z: BODY_LIFT })

  return {
    origin,
    normal,
    forward,
    side,
    abdomen: outline(centre(ABDOMEN.centre), forward, side, ABDOMEN.length * size, ABDOMEN.breadth * size),
    head: outline(centre(HEAD.centre), forward, side, HEAD.radius * size, HEAD.radius * size),
    limbs: legs(pose.phase, pose.reach).map((leg) => ({
      hip: raised(leg.hip),
      knee: raised(leg.knee),
      foot: grounded(leg.foot),
    })),
  }
}
