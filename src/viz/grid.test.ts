import { describe, expect, it } from 'vitest'
import { dot, length, sub, vec } from '../lib/vec3.ts'
import { AXIS_TIPS, EXTENT, WORLD } from '../lib/world.ts'
import { project } from '../lib/camera.ts'
import { planSway } from '../lib/sway.ts'
import { axisLabels, isLabelled, ticksOf } from './grid.ts'

describe('ticksOf', () => {
  it('marks each axis at twenty, forty and sixty percent', () => {
    for (const slot of [0, 1, 2] as const) {
      expect(ticksOf(slot).map((tick) => tick.label)).toEqual(['20%', '40%', '60%'])
    }
  })

  it('puts every tick on its own axis, at the world distance of its reading', () => {
    for (const slot of [0, 1, 2] as const) {
      const tip = AXIS_TIPS[slot]
      const direction = vec(tip.x / length(tip), tip.y / length(tip), tip.z / length(tip))
      ticksOf(slot).forEach((tick, index) => {
        const reading = 0.2 * (index + 1)
        expect(dot(tick.from, direction)).toBeCloseTo(reading * WORLD, 9)
        expect(length(tick.from)).toBeCloseTo(reading * WORLD, 9)
      })
    }
  })

  it('records the fraction of the axis each mark stands for', () => {
    for (const slot of [0, 1, 2] as const) {
      expect(ticksOf(slot).map((tick) => tick.fraction)).toEqual([0.2, 0.4, 0.6])
    }
  })

  it('draws each mark across the axis, away from the figure, and well inside it', () => {
    for (const slot of [0, 1, 2] as const) {
      const tip = AXIS_TIPS[slot]
      for (const tick of ticksOf(slot)) {
        const mark = sub(tick.to, tick.from)
        expect(dot(mark, tip)).toBeCloseTo(0, 9)
        expect(length(mark)).toBeGreaterThan(0)
        expect(length(mark)).toBeLessThan(EXTENT / 10)
        expect(mark.x + mark.y).toBeLessThan(0)
      }
    }
  })
})

describe('isLabelled', () => {
  it('labels every mark while nothing is read off the axes', () => {
    for (const slot of [0, 1, 2] as const) {
      for (const tick of ticksOf(slot)) expect(isLabelled([], slot, tick.fraction)).toBe(true)
    }
  })

  it('leaves out a mark that a reading is projected next to, on that axis only', () => {
    const marked = [[0.22, 0.5, 0.9]] as const
    expect(isLabelled(marked, 0, 0.2)).toBe(false)
    expect(isLabelled(marked, 0, 0.4)).toBe(true)
    expect(isLabelled(marked, 1, 0.2)).toBe(true)
    expect(isLabelled(marked, 1, 0.4)).toBe(true)
    expect(isLabelled(marked, 2, 0.6)).toBe(true)
  })

  it('keeps a mark whose reading is a clear step away', () => {
    expect(isLabelled([[0.29, 0.1, 0.1]], 0, 0.2)).toBe(true)
    expect(isLabelled([[0.67, 0.1, 0.1]], 0, 0.6)).toBe(true)
    expect(isLabelled([[0.65, 0.1, 0.1]], 0, 0.6)).toBe(false)
  })

  it('leaves out a mark when any of several readings is next to it', () => {
    const marked = [[0.9, 0.9, 0.9], [0.41, 0.9, 0.9]] as const
    expect(isLabelled(marked, 0, 0.4)).toBe(false)
    expect(isLabelled(marked, 0, 0.2)).toBe(true)
  })
})

describe('axisLabels', () => {
  const margins = { left: 30, right: 36, top: 30, bottom: 52 }
  const moments = [1, 4.5, 9.5, 14, 22, 30]

  it('names the three axes, in order, once each', () => {
    const camera = planSway({ width: 620, height: 620, margins })(9.5)
    expect(axisLabels(camera).map((label) => label.text)).toEqual(['cpu', 'mem', 'io'])
    expect(axisLabels(camera).map((label) => label.slot)).toEqual([0, 1, 2])
  })

  it('centres the name of the vertical axis above its tip', () => {
    for (const seconds of moments) {
      const camera = planSway({ width: 620, height: 620, margins })(seconds)
      const tip = project(camera, AXIS_TIPS[1])
      const label = axisLabels(camera)[1]
      expect(label?.align).toBe('center')
      expect(label?.x).toBeCloseTo(tip?.x ?? NaN, 9)
      expect(label?.y).toBeLessThan(tip?.y ?? -Infinity)
    }
  })

  it('puts the other two names past their tip, on the side the axis runs to', () => {
    for (const seconds of moments) {
      const camera = planSway({ width: 620, height: 620, margins })(seconds)
      const origin = project(camera, vec(0, 0, 0))
      const labels = axisLabels(camera)
      for (const [index, slot] of [[0, 0], [2, 2]] as const) {
        const tip = project(camera, AXIS_TIPS[slot])
        const label = labels[index]
        const runsRight = (tip?.x ?? 0) >= (origin?.x ?? 0)
        expect(label?.align).toBe(runsRight ? 'left' : 'right')
        expect(Math.sign((label?.x ?? 0) - (tip?.x ?? 0))).toBe(runsRight ? 1 : -1)
      }
    }
  })
})
