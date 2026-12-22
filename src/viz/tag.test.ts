import { describe, expect, it } from 'vitest'
import { CEILING, EDGE, footprint, placeTag, type Choice, type Extent, type Obstacle, type Placement, type Size } from './tag.ts'

const wide: Extent = { width: 640, height: 520, compact: false }
const narrow: Extent = { width: 340, height: 520, compact: true }
const TOP = 36

function box(width: number): Size {
  return { width, height: 28 }
}

function grid(extent: Extent) {
  const points = []
  for (let x = 0; x <= extent.width; x += extent.width / 8) {
    for (let y = 0; y <= extent.height; y += extent.height / 8) points.push({ x, y })
  }
  return points
}

function crowd(at: Placement, count: number): Obstacle[] {
  const near = Math.min(at.elbow.x, at.end)
  const far = Math.max(at.elbow.x, at.end)
  return Array.from({ length: count }, (_, index) => ({
    x: near + ((far - near) * index) / Math.max(1, count - 1),
    y: at.elbow.y - 12,
    weight: 6,
  }))
}

describe('placeTag', () => {
  it('puts the label on the outer side of the pod: left of the middle goes left, right goes right', () => {
    expect(placeTag({ x: 100, y: 200 }, box(80), wide, 0, TOP).side).toBe(-1)
    expect(placeTag({ x: 540, y: 200 }, box(80), wide, 0, TOP).side).toBe(1)
  })

  it('alternates by slot for a pod in the middle, so two labels do not collide', () => {
    expect(placeTag({ x: 320, y: 200 }, box(80), wide, 0, TOP).side).toBe(-1)
    expect(placeTag({ x: 320, y: 200 }, box(80), wide, 1, TOP).side).toBe(1)
  })

  it('lifts the label above a pod in the upper half and drops it below one in the lower half', () => {
    expect(placeTag({ x: 100, y: 100 }, box(80), wide, 0, TOP).elbow.y).toBeLessThan(100)
    expect(placeTag({ x: 100, y: 420 }, box(80), wide, 0, TOP).elbow.y).toBeGreaterThan(420 - 1)
  })

  it('keeps the whole label inside the area, wherever the pod is and however long the text', () => {
    for (const extent of [wide, narrow]) {
      const obstacles = grid(extent).map((point) => ({ ...point, weight: 3 }))
      for (const at of grid(extent)) {
        for (const block of [40, 90, 160]) {
          for (const slot of [0, 1]) {
            for (const crowded of [[], obstacles]) {
              const { side, elbow, end } = placeTag(at, box(block), extent, slot, TOP, crowded)
              const near = Math.min(elbow.x, end)
              const far = Math.max(elbow.x, end)
              expect(near).toBeGreaterThanOrEqual(EDGE - 1e-9)
              expect(far).toBeLessThanOrEqual(extent.width - EDGE + 1e-9)
              expect(elbow.y).toBeGreaterThanOrEqual(TOP)
              expect(elbow.y).toBeLessThanOrEqual(extent.height - EDGE)
              expect(Math.abs(end - elbow.x)).toBeCloseTo(block, 9)
              expect(Math.sign(end - elbow.x)).toBe(side)
            }
          }
        }
      }
    }
  })

  it('uses a shorter leader on a narrow stage', () => {
    const near = placeTag({ x: 200, y: 200 }, box(60), narrow, 0, TOP)
    const far = placeTag({ x: 200, y: 200 }, box(60), wide, 0, TOP)
    expect(Math.abs(near.elbow.x - 200)).toBeLessThan(Math.abs(far.elbow.x - 200))
  })

  it('never goes above the ceiling it is given', () => {
    expect(placeTag({ x: 300, y: 40 }, box(80), wide, 0, CEILING).elbow.y).toBeGreaterThanOrEqual(CEILING)
  })

  it('keeps the outward placement while nothing is in the way', () => {
    const at = { x: 100, y: 200 }
    const far = [{ x: 600, y: 500, weight: 50 }]
    expect(placeTag(at, box(80), wide, 0, TOP, far)).toEqual(placeTag(at, box(80), wide, 0, TOP))
  })

  it('drops the label below the pod when the space above it is crowded', () => {
    const at = { x: 100, y: 200 }
    const plain = placeTag(at, box(80), wide, 0, TOP)
    const moved = placeTag(at, box(80), wide, 0, TOP, crowd(plain, 5))
    expect(plain.elbow.y).toBeLessThan(200)
    expect(moved.elbow.y).toBeGreaterThan(200)
  })

  it('reaches higher before giving up the outward side when only the near position is crowded', () => {
    const at = { x: 100, y: 200 }
    const plain = placeTag(at, box(80), wide, 0, TOP)
    const blockers = [20, 35, 50].map((x) => ({ x, y: plain.elbow.y - 12, weight: 6 }))
    const moved = placeTag(at, box(80), wide, 0, TOP, blockers)
    expect(moved.side).toBe(plain.side)
    expect(moved.elbow.y).toBeLessThan(plain.elbow.y - 20)
  })

  it('reports the choice it made, so that the next frame can start from it', () => {
    const placement = placeTag({ x: 100, y: 200 }, box(80), wide, 0, TOP)
    expect(placement.choice).toEqual({ side: -1, lift: -1, far: false })
    expect(placeTag({ x: 540, y: 420 }, box(80), wide, 0, TOP).choice).toEqual({ side: 1, lift: 1, far: false })
  })

  it('starts from the position it had before while that is not crowded', () => {
    const at = { x: 100, y: 200 }
    const before: Choice = { side: 1, lift: 1, far: false }
    const kept = placeTag(at, box(80), wide, 0, TOP, [], before)
    expect(kept.choice).toEqual(before)
    expect(kept.side).toBe(1)
    expect(kept.elbow.y).toBeGreaterThan(200)
  })

  it('gives up the position it had before once that is crowded', () => {
    const at = { x: 100, y: 200 }
    const before: Choice = { side: -1, lift: -1, far: false }
    const there = placeTag(at, box(80), wide, 0, TOP, [], before)
    const moved = placeTag(at, box(80), wide, 0, TOP, crowd(there, 5), before)
    expect(moved.choice).not.toEqual(before)
  })

  it('does not jump for a gain smaller than the cost of moving', () => {
    const at = { x: 100, y: 200 }
    const before: Choice = { side: -1, lift: -1, far: false }
    const there = placeTag(at, box(80), wide, 0, TOP, [], before)
    const faint = [{ x: 40, y: there.elbow.y - 12, weight: 0.1 }]
    expect(placeTag(at, box(80), wide, 0, TOP, faint, before).choice).toEqual(before)
  })

  it('treats an obstacle with a radius as a disc, not a point', () => {
    const at = { x: 100, y: 200 }
    const plain = placeTag(at, box(80), wide, 0, TOP)
    const point = [{ x: 50, y: 175, weight: 6 }]
    const disc = [{ x: 50, y: 175, weight: 6, radius: 25 }]
    expect(placeTag(at, box(80), wide, 0, TOP, point)).toEqual(plain)
    expect(Math.abs(placeTag(at, box(80), wide, 0, TOP, disc).elbow.y - plain.elbow.y)).toBeGreaterThan(20)
  })

  it('ignores what sits on the pod itself, such as its own vector', () => {
    const at = { x: 100, y: 200 }
    const plain = placeTag(at, box(80), wide, 0, TOP)
    const own = [{ x: 98, y: 190, weight: 100 }]
    expect(placeTag(at, box(80), wide, 0, TOP, own)).toEqual(plain)
  })

  it('keeps clear of a label that was placed before it', () => {
    const first = placeTag({ x: 100, y: 200 }, box(80), wide, 0, TOP)
    const taken = footprint(first, box(80))
    const plain = placeTag({ x: 110, y: 205 }, box(80), wide, 0, TOP)
    const moved = placeTag({ x: 110, y: 205 }, box(80), wide, 0, TOP, taken)
    expect(Math.abs(plain.elbow.y - first.elbow.y)).toBeLessThan(10)
    expect(Math.abs(moved.elbow.y - first.elbow.y)).toBeGreaterThan(20)
  })
})

describe('footprint', () => {
  const placement: Placement = { side: -1, elbow: { x: 200, y: 100 }, end: 120, choice: { side: -1, lift: -1, far: false } }

  it('covers the label from its elbow to its far end', () => {
    const points = footprint(placement, box(80))
    const xs = points.map((point) => point.x)
    expect(Math.min(...xs)).toBeCloseTo(120, 9)
    expect(Math.max(...xs)).toBeCloseTo(200, 9)
  })

  it('stays within the height of the label, above its baseline', () => {
    for (const point of footprint(placement, box(80))) {
      expect(point.y).toBeLessThan(100)
      expect(point.y).toBeGreaterThan(100 - 28)
    }
  })

  it('weighs every point the same, and more than a line sample', () => {
    const weights = new Set(footprint(placement, box(80)).map((point) => point.weight))
    expect(weights.size).toBe(1)
    expect([...weights][0]).toBeGreaterThan(1)
  })

  it('leaves no gap wider than the sampling step along the label', () => {
    const xs = [...new Set(footprint(placement, box(80)).map((point) => point.x))].sort((a, b) => a - b)
    for (let index = 1; index < xs.length; index += 1) {
      expect((xs[index] ?? 0) - (xs[index - 1] ?? 0)).toBeLessThanOrEqual(14 + 1e-9)
    }
  })
})
