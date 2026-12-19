import { describe, expect, it } from 'vitest'
import { project } from './camera.ts'
import { FIGURE_POINTS, SWAY, planFlight, poseAt } from './flight.ts'
import { PEAK } from './terrain.ts'

const margins = { left: 24, right: 24, top: 36, bottom: 34 }
const views = [
  { width: 760, height: 640, rotated: false, margins },
  { width: 390, height: 590, rotated: true, margins },
  { width: 560, height: 560, rotated: false, margins },
]
const moments = Array.from({ length: 160 }, (_, index) => index * 1.9)

describe('poseAt', () => {
  it('sways around the front of the plate and never leaves its range', () => {
    for (const seconds of moments) {
      const pose = poseAt(seconds)
      expect(Math.abs(pose.azimuth)).toBeLessThanOrEqual(SWAY.azimuth.swing + 1e-12)
      expect(pose.elevation).toBeGreaterThanOrEqual(SWAY.elevation.centre - SWAY.elevation.swing - 1e-12)
      expect(pose.elevation).toBeLessThanOrEqual(SWAY.elevation.centre + SWAY.elevation.swing + 1e-12)
    }
  })

  it('reaches both sides and both tilts over time', () => {
    const azimuths = moments.map((seconds) => poseAt(seconds).azimuth)
    const elevations = moments.map((seconds) => poseAt(seconds).elevation)
    expect(Math.min(...azimuths)).toBeLessThan(-SWAY.azimuth.swing * 0.95)
    expect(Math.max(...azimuths)).toBeGreaterThan(SWAY.azimuth.swing * 0.95)
    expect(Math.min(...elevations)).toBeLessThan(SWAY.elevation.centre - SWAY.elevation.swing * 0.9)
    expect(Math.max(...elevations)).toBeGreaterThan(SWAY.elevation.centre + SWAY.elevation.swing * 0.9)
  })
})

describe('planFlight', () => {
  it('keeps the whole footprint and the axes inside the margins at every moment of the sway', () => {
    for (const view of views) {
      const at = planFlight(view)
      for (const seconds of moments) {
        const camera = at(seconds)
        for (const corner of FIGURE_POINTS) {
          const seen = project(camera, corner)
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
      const at = planFlight(view)
      let touches = false
      for (const seconds of moments) {
        const seen = FIGURE_POINTS.map((corner) => project(at(seconds), corner))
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

  it('keeps one distance, so the plate does not pump while it sways', () => {
    const at = planFlight(views[0] ?? { width: 760, height: 640, rotated: false, margins })
    const first = at(0).distance
    for (const seconds of moments) expect(at(seconds).distance).toBeCloseTo(first, 9)
  })

  it('stays above the highest point of the surface', () => {
    for (const view of views) {
      const at = planFlight(view)
      for (const seconds of moments) expect(at(seconds).eye.z).toBeGreaterThan(PEAK)
    }
  })

  it('moves smoothly: neighbouring moments give neighbouring cameras', () => {
    const at = planFlight(views[0] ?? { width: 760, height: 640, rotated: false, margins })
    let last = at(0)
    for (let step = 1; step <= 600; step += 1) {
      const next = at(step / 10)
      expect(Math.hypot(next.eye.x - last.eye.x, next.eye.y - last.eye.y, next.eye.z - last.eye.z)).toBeLessThan(0.1)
      last = next
    }
  })

  it('turns the plate a quarter turn on a tall stage', () => {
    const landscape = planFlight(views[0] ?? { width: 760, height: 640, rotated: false, margins })(0)
    const portrait = planFlight(views[1] ?? { width: 390, height: 590, rotated: true, margins })(0)
    expect(Math.abs(landscape.eye.x)).toBeLessThan(Math.abs(portrait.eye.x))
    expect(portrait.eye.x).toBeGreaterThan(0)
  })
})
