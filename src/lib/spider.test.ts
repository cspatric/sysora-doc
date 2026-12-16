import { describe, expect, it } from 'vitest'
import {
  CYCLE_LENGTH,
  LEG_COUNT,
  MAX_TURN,
  MIN_SPEED,
  createWalker,
  gait,
  legs,
  separation,
  speedOf,
  stepWalker,
  turnToward,
  type Walker,
} from './spider'

function run(walker: Walker, velocity: { x: number; y: number }, seconds: number, dt = 1 / 60): Walker {
  let current = walker
  for (let elapsed = 0; elapsed < seconds; elapsed += dt) {
    current = stepWalker(current, { x: current.x + velocity.x * dt, y: current.y + velocity.y * dt }, dt)
  }
  return current
}

describe('legs', () => {
  it('has four legs on each side', () => {
    expect(legs(0, 1)).toHaveLength(LEG_COUNT)
  })

  it('mirrors the rest pose around the body axis', () => {
    const pose = legs(1.3, 0)
    for (let pair = 0; pair < LEG_COUNT / 2; pair += 1) {
      const left = pose[pair * 2]
      const right = pose[pair * 2 + 1]
      expect(left && right).toBeTruthy()
      if (!left || !right) continue
      expect(left.foot.x).toBeCloseTo(right.foot.x, 10)
      expect(left.foot.y).toBeCloseTo(-right.foot.y, 10)
      expect(left.knee.y).toBeCloseTo(-right.knee.y, 10)
      expect(left.hip.y).toBeCloseTo(-right.hip.y, 10)
    }
  })

  it('does not move a still spider with the phase', () => {
    const still = legs(0, 0).map((leg) => leg.foot)
    const later = legs(2.4, 0).map((leg) => leg.foot)
    expect(later).toEqual(still)
  })

  it('never puts a foot below the ground', () => {
    for (let step = 0; step < 64; step += 1) {
      for (const leg of legs((step / 64) * Math.PI * 2, 1)) expect(leg.foot.z).toBeGreaterThanOrEqual(0)
    }
  })

  it('keeps neighbouring legs on a side in antiphase', () => {
    const pose = legs(0, 1)
    const first = pose[0]
    const second = pose[2]
    expect(first && second).toBeTruthy()
    if (!first || !second) return
    expect(first.foot.z).toBeGreaterThan(0)
    expect(second.foot.z).toBe(0)
  })

  it('lifts the diagonal legs together', () => {
    const pose = legs(0, 1)
    const leftFront = pose[0]
    const rightSecond = pose[3]
    const rightFront = pose[1]
    expect(leftFront && rightSecond && rightFront).toBeTruthy()
    if (!leftFront || !rightSecond || !rightFront) return
    expect(leftFront.foot.z).toBeCloseTo(rightSecond.foot.z, 10)
    expect(rightFront.foot.z).toBe(0)
  })
})

describe('turnToward', () => {
  it('takes the short way around the circle', () => {
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1, 10)
    expect(turnToward(-3, 3, 0.1)).toBeCloseTo(-3.1, 10)
  })

  it('stops at the target when it is within reach', () => {
    expect(turnToward(0.2, 0.5, 1)).toBeCloseTo(0.5, 10)
  })

  it('limits the turn', () => {
    expect(turnToward(0, 2, 0.3)).toBeCloseTo(0.3, 10)
  })
})

describe('stepWalker', () => {
  it('turns toward the direction of travel', () => {
    const walker = run(createWalker({ x: 0, y: 0 }, Math.PI / 2), { x: 2, y: 0 }, 2)
    expect(Math.abs(walker.heading)).toBeLessThan(0.05)
  })

  it('holds its heading when it stands still', () => {
    const walker = run(createWalker({ x: 0, y: 0 }, 1.1), { x: 0, y: 0 }, 2)
    expect(walker.heading).toBeCloseTo(1.1, 10)
    expect(walker.stride).toBeCloseTo(0, 10)
  })

  it('holds its heading below the speed that counts as walking', () => {
    const slow = MIN_SPEED * 0.4
    const walker = run(createWalker({ x: 0, y: 0 }, 0.7), { x: 0, y: slow }, 3)
    expect(walker.heading).toBeCloseTo(0.7, 10)
  })

  it('never turns faster than the limit', () => {
    const dt = 1 / 60
    let walker = createWalker({ x: 0, y: 0 }, 0)
    walker = { ...walker, vx: -3, vy: 0 }
    const next = stepWalker(walker, { x: walker.x - 3 * dt, y: 0 }, dt)
    expect(Math.abs(next.heading - walker.heading)).toBeLessThanOrEqual(MAX_TURN * dt + 1e-9)
  })

  it('adds to the stride in proportion to the distance walked', () => {
    const walker = run(createWalker({ x: 0, y: 0 }, 0), { x: 2, y: 0 }, 3)
    expect(walker.stride).toBeGreaterThan(4)
    expect(walker.stride).toBeLessThan(6.2)
    expect(speedOf(walker)).toBeCloseTo(2, 1)
  })

  it('follows the point it was asked to move to', () => {
    const next = stepWalker(createWalker({ x: 1, y: 2 }, 0), { x: 1.5, y: 2.5 }, 1 / 60)
    expect(next.x).toBe(1.5)
    expect(next.y).toBe(2.5)
  })

  it('moves without turning when no time has passed', () => {
    const next = stepWalker(createWalker({ x: 0, y: 0 }, 0.4), { x: 1, y: 1 }, 0)
    expect(next.heading).toBe(0.4)
    expect(next.x).toBe(1)
  })
})

describe('separation', () => {
  it('pushes away from a close neighbour', () => {
    const push = separation({ x: 0, y: 0 }, [{ x: 0.1, y: 0 }], 0.2, 2)
    expect(push.x).toBeLessThan(0)
    expect(push.y).toBeCloseTo(0, 10)
  })

  it('is as strong as asked at contact and gone at the radius', () => {
    const contact = separation({ x: 0, y: 0 }, [{ x: 0.001, y: 0 }], 0.2, 2)
    expect(Math.hypot(contact.x, contact.y)).toBeCloseTo(2 * (1 - 0.005), 3)
    expect(separation({ x: 0, y: 0 }, [{ x: 0.2, y: 0 }], 0.2, 2)).toEqual({ x: 0, y: 0 })
    expect(separation({ x: 0, y: 0 }, [{ x: 0.5, y: 0.5 }], 0.2, 2)).toEqual({ x: 0, y: 0 })
  })

  it('ignores a body at the same point instead of dividing by zero', () => {
    const push = separation({ x: 1, y: 1 }, [{ x: 1, y: 1 }], 0.2, 2)
    expect(push).toEqual({ x: 0, y: 0 })
  })

  it('cancels out between neighbours on opposite sides', () => {
    const push = separation(
      { x: 0, y: 0 },
      [
        { x: 0.1, y: 0 },
        { x: -0.1, y: 0 },
      ],
      0.2,
      2,
    )
    expect(push.x).toBeCloseTo(0, 10)
    expect(push.y).toBeCloseTo(0, 10)
  })
})

describe('gait', () => {
  it('steps wider the faster it walks, within bounds', () => {
    const idle = gait(createWalker({ x: 0, y: 0 }, 0), 0)
    const walking = gait(run(createWalker({ x: 0, y: 0 }, 0), { x: 0.5, y: 0 }, 2), 0)
    const sprinting = gait(run(createWalker({ x: 0, y: 0 }, 0), { x: 6, y: 0 }, 2), 0)
    expect(idle.reach).toBeGreaterThan(0)
    expect(walking.reach).toBeGreaterThan(idle.reach)
    expect(sprinting.reach).toBe(1)
  })

  it('advances one cycle per cycle length', () => {
    const start = createWalker({ x: 0, y: 0 }, 0)
    const moved = { ...start, stride: CYCLE_LENGTH }
    expect(gait(moved, 0).phase - gait(start, 0).phase).toBeCloseTo(Math.PI * 2, 10)
  })
})
