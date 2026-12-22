import { describe, expect, it } from 'vitest'
import { project } from './camera.ts'
import { FIGURE_POINTS, SWAY, planSway, poseAt } from './sway.ts'

const margins = { left: 24, right: 24, top: 36, bottom: 34 }
const views = [
  { width: 760, height: 640, margins },
  { width: 390, height: 590, margins },
  { width: 560, height: 560, margins },
]
const moments = Array.from({ length: 160 }, (_, index) => index * 1.9)
const first = views[0] ?? { width: 760, height: 640, margins }

describe('poseAt', () => {
  it('sways around the corner view and never leaves its range', () => {
    for (const seconds of moments) {
      const pose = poseAt(seconds)
      expect(Math.abs(pose.azimuth - SWAY.azimuth.centre)).toBeLessThanOrEqual(SWAY.azimuth.swing + 1e-12)
      expect(pose.elevation).toBeGreaterThanOrEqual(SWAY.elevation.centre - SWAY.elevation.swing - 1e-12)
      expect(pose.elevation).toBeLessThanOrEqual(SWAY.elevation.centre + SWAY.elevation.swing + 1e-12)
    }
  })

  it('reaches both sides and both tilts over time', () => {
    const azimuths = moments.map((seconds) => poseAt(seconds).azimuth)
    const elevations = moments.map((seconds) => poseAt(seconds).elevation)
    expect(Math.min(...azimuths)).toBeLessThan(SWAY.azimuth.centre - SWAY.azimuth.swing * 0.95)
    expect(Math.max(...azimuths)).toBeGreaterThan(SWAY.azimuth.centre + SWAY.azimuth.swing * 0.95)
    expect(Math.min(...elevations)).toBeLessThan(SWAY.elevation.centre - SWAY.elevation.swing * 0.9)
    expect(Math.max(...elevations)).toBeGreaterThan(SWAY.elevation.centre + SWAY.elevation.swing * 0.9)
  })

  it('never looks at the figure from straight on or from below the floor', () => {
    for (const seconds of moments) {
      const pose = poseAt(seconds)
      expect(pose.azimuth).toBeGreaterThan(0.1)
      expect(pose.elevation).toBeGreaterThan(0.2)
    }
  })
})

describe('planSway', () => {
  it('keeps the floor, the axes and the highest readings inside the margins at every moment', () => {
    for (const view of views) {
      const at = planSway(view)
      for (const seconds of moments) {
        const camera = at(seconds)
        for (const point of FIGURE_POINTS) {
          const seen = project(camera, point)
          expect(seen).not.toBeNull()
          expect(seen?.x ?? Number.NaN).toBeGreaterThanOrEqual(margins.left - 1e-3)
          expect(seen?.x ?? Number.NaN).toBeLessThanOrEqual(view.width - margins.right + 1e-3)
          expect(seen?.y ?? Number.NaN).toBeGreaterThanOrEqual(margins.top - 1e-3)
          expect(seen?.y ?? Number.NaN).toBeLessThanOrEqual(view.height - margins.bottom + 1e-3)
        }
      }
    }
  })

  it('touches the margins at the widest pose instead of leaving the area unused', () => {
    for (const view of views) {
      const at = planSway(view)
      let touches = false
      for (const seconds of moments) {
        const seen = FIGURE_POINTS.map((point) => project(at(seconds), point))
        const xs = seen.map((entry) => entry?.x ?? Number.NaN)
        const ys = seen.map((entry) => entry?.y ?? Number.NaN)
        touches ||=
          Math.min(...xs) < margins.left + 2 ||
          Math.max(...xs) > view.width - margins.right - 2 ||
          Math.min(...ys) < margins.top + 2 ||
          Math.max(...ys) > view.height - margins.bottom - 2
      }
      expect(touches).toBe(true)
    }
  })

  it('keeps one distance, so the figure does not pump while it sways', () => {
    const at = planSway(first)
    const start = at(0).distance
    for (const seconds of moments) expect(at(seconds).distance).toBeCloseTo(start, 9)
  })

  it('stays above the floor', () => {
    for (const view of views) {
      const at = planSway(view)
      for (const seconds of moments) expect(at(seconds).eye.z).toBeGreaterThan(0)
    }
  })

  it('moves smoothly: neighbouring moments give neighbouring cameras', () => {
    const at = planSway(first)
    let last = at(0)
    for (let step = 1; step <= 600; step += 1) {
      const next = at(step / 10)
      expect(Math.hypot(next.eye.x - last.eye.x, next.eye.y - last.eye.y, next.eye.z - last.eye.z)).toBeLessThan(0.2)
      last = next
    }
  })
})
