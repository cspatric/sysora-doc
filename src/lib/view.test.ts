import { describe, expect, it } from 'vitest'
import { BOUNDS } from './landscape.ts'
import { fitView, onScreenHeading, toScreen, toWorld, turnVector } from './view.ts'

const margins = { left: 20, right: 30, top: 50, bottom: 40 }

describe('fitView', () => {
  it('keeps the whole plate inside the margins and touches them along one axis', () => {
    for (const [width, height, rotated] of [
      [800, 400, false],
      [400, 800, true],
      [560, 560, false],
    ] as const) {
      const view = fitView(width, height, margins, rotated)
      const corners = [-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => toScreen(view, sx * BOUNDS.halfWidth, sy * BOUNDS.halfDepth)),
      )
      const xs = corners.map((corner) => corner.x)
      const ys = corners.map((corner) => corner.y)
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(margins.left - 1e-6)
      expect(Math.max(...xs)).toBeLessThanOrEqual(width - margins.right + 1e-6)
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(margins.top - 1e-6)
      expect(Math.max(...ys)).toBeLessThanOrEqual(height - margins.bottom + 1e-6)
      const touchesX = Math.max(...xs) - Math.min(...xs) >= width - margins.left - margins.right - 1e-6
      const touchesY = Math.max(...ys) - Math.min(...ys) >= height - margins.top - margins.bottom - 1e-6
      expect(touchesX || touchesY).toBe(true)
    }
  })

  it('centers the plate in the free area', () => {
    const view = fitView(600, 500, margins, false)
    const middle = toScreen(view, 0, 0)
    expect(middle.x).toBeCloseTo(20 + (600 - 50) / 2, 9)
    expect(middle.y).toBeCloseTo(50 + (500 - 90) / 2, 9)
  })
})

describe('toWorld', () => {
  it('inverts toScreen in both orientations', () => {
    for (const rotated of [false, true]) {
      const view = fitView(500, 620, margins, rotated)
      for (const [x, y] of [
        [-1.9, -0.7],
        [0, 0],
        [2.1, 1.1],
      ] as const) {
        const screen = toScreen(view, x, y)
        const back = toWorld(view, screen.x, screen.y)
        expect(back.x).toBeCloseTo(x, 9)
        expect(back.y).toBeCloseTo(y, 9)
      }
    }
  })
})

describe('headings', () => {
  it('turns world directions onto the screen the same way positions are turned', () => {
    for (const rotated of [false, true]) {
      const view = fitView(500, 500, margins, rotated)
      for (const heading of [0, 0.7, 2.4, -1.3]) {
        const from = toScreen(view, 0.3, -0.2)
        const to = toScreen(view, 0.3 + Math.cos(heading) * 0.01, -0.2 + Math.sin(heading) * 0.01)
        const seen = Math.atan2(to.y - from.y, to.x - from.x)
        const expected = onScreenHeading(view, heading)
        expect(Math.cos(seen)).toBeCloseTo(Math.cos(expected), 9)
        expect(Math.sin(seen)).toBeCloseTo(Math.sin(expected), 9)
        const vector = turnVector(view, Math.cos(heading), Math.sin(heading))
        expect(vector.x).toBeCloseTo(Math.cos(expected), 9)
        expect(vector.y).toBeCloseTo(Math.sin(expected), 9)
      }
    }
  })
})
