import { describe, expect, it } from 'vitest'
import { CYCLE, PERIOD, SETTLED, beatAt } from './cycle.ts'

describe('beatAt', () => {
  it('opens with the spiders arriving at their start and the landscape at rest', () => {
    const first = beatAt(0)
    expect(first.progress).toBe(0)
    expect(first.tide).toBe(0)
    expect(first.presence).toBe(0)
    expect(beatAt(CYCLE.enter).presence).toBe(1)
  })

  it('runs the descent over the whole run with the landscape drifting alongside', () => {
    let last = beatAt(0)
    for (let step = 1; step <= 120; step += 1) {
      const next = beatAt((step / 120) * CYCLE.run)
      expect(next.progress).toBeGreaterThanOrEqual(last.progress)
      expect(next.tide).toBe(next.progress)
      last = next
    }
    expect(last.progress).toBeCloseTo(1, 12)
  })

  it('holds the settled spiders, then fades them out before the cut', () => {
    const early = beatAt(CYCLE.run + 0.2)
    expect(early.progress).toBe(1)
    expect(early.tide).toBe(1)
    expect(early.presence).toBe(1)
    const late = beatAt(CYCLE.run + CYCLE.hold - 1e-6)
    expect(late.progress).toBe(1)
    expect(late.presence).toBeLessThan(1e-6)
  })

  it('rewinds the landscape while nobody is on it', () => {
    let last = beatAt(CYCLE.run + CYCLE.hold)
    expect(last.tide).toBeCloseTo(1, 12)
    for (let step = 1; step <= 60; step += 1) {
      const next = beatAt(CYCLE.run + CYCLE.hold + (step / 60) * CYCLE.reset - 1e-9)
      expect(next.presence).toBe(0)
      expect(next.progress).toBe(0)
      expect(next.tide).toBeLessThanOrEqual(last.tide + 1e-12)
      last = next
    }
    expect(last.tide).toBeCloseTo(0, 6)
  })

  it('only jumps the spiders while they are invisible', () => {
    const before = beatAt(CYCLE.run + CYCLE.hold - 1e-6)
    const after = beatAt(CYCLE.run + CYCLE.hold + 1e-6)
    expect(before.progress).not.toBe(after.progress)
    expect(before.presence).toBeLessThan(1e-6)
    expect(after.presence).toBe(0)
    const wrapped = beatAt(PERIOD - 1e-9)
    const restarted = beatAt(PERIOD + 1e-9)
    expect(wrapped.tide).toBeCloseTo(restarted.tide, 6)
    expect(restarted.presence).toBeLessThan(1e-6)
  })

  it('repeats every period and accepts any time', () => {
    for (const seconds of [0.3, 5, 12.5, 14, 15.5]) {
      const a = beatAt(seconds)
      const b = beatAt(seconds + 3 * PERIOD)
      expect(b.progress).toBeCloseTo(a.progress, 9)
      expect(b.tide).toBeCloseTo(a.tide, 9)
      expect(b.presence).toBeCloseTo(a.presence, 9)
    }
    expect(beatAt(-1).progress).toBeCloseTo(beatAt(PERIOD - 1).progress, 12)
  })

  it('keeps every value in range', () => {
    for (let step = 0; step <= 400; step += 1) {
      const beat = beatAt((step / 400) * PERIOD)
      for (const value of [beat.progress, beat.tide, beat.presence]) {
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(1)
      }
    }
  })

  it('has a still frame that shows the finished descent', () => {
    const still = beatAt(SETTLED)
    expect(still.progress).toBe(1)
    expect(still.presence).toBe(1)
  })
})
