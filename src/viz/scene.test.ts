import { describe, expect, it } from 'vitest'
import { BOUNDS, value } from '../lib/landscape'
import { ANCHOR_COUNT, advance, createScene, settle } from './scene'

function boardMean(scene: ReturnType<typeof createScene>): number {
  let total = 0
  let count = 0
  for (let column = 0; column <= 24; column += 1) {
    for (let row = 0; row <= 12; row += 1) {
      const x = -BOUNDS.halfWidth + (2 * BOUNDS.halfWidth * column) / 24
      const y = -BOUNDS.halfDepth + (2 * BOUNDS.halfDepth * row) / 12
      total += value(scene.field, x, y)
      count += 1
    }
  }
  return total / count
}

describe('scene', () => {
  it('gives every spider a finite pose', () => {
    const scene = createScene(7)
    settle(scene, 5)
    expect(scene.anchors).toHaveLength(ANCHOR_COUNT)
    for (const walker of [...scene.anchors, ...scene.scouts]) {
      expect(Number.isFinite(walker.x)).toBe(true)
      expect(Number.isFinite(walker.y)).toBe(true)
      expect(Number.isFinite(walker.heading)).toBe(true)
      expect(Number.isFinite(walker.stride)).toBe(true)
      expect(Math.abs(walker.heading)).toBeLessThanOrEqual(Math.PI + 1e-9)
    }
  })

  it('lets the scouts climb above the average of the board', () => {
    const scene = createScene(7)
    settle(scene, 6)
    const heights = scene.scouts.map((scout) => value(scene.field, scout.x, scout.y))
    const mean = heights.reduce((total, height) => total + height, 0) / heights.length
    expect(mean).toBeGreaterThan(boardMean(scene) * 2)
  })

  it('only ever adds to the stride of a scout that stays alive', () => {
    const scene = createScene(7)
    settle(scene, 3)
    const before = scene.scouts.map((scout) => ({ age: scout.age, stride: scout.stride }))
    advance(scene, 1 / 60)
    scene.scouts.forEach((scout, index) => {
      const earlier = before[index]
      if (!earlier || scout.age < earlier.age) return
      expect(scout.stride).toBeGreaterThanOrEqual(earlier.stride)
    })
  })

  it('repeats the same walk for the same seed', () => {
    const first = createScene(11)
    const second = createScene(11)
    settle(first, 4)
    settle(second, 4)
    expect(second.scouts).toEqual(first.scouts)
    expect(second.anchors).toEqual(first.anchors)
  })
})
