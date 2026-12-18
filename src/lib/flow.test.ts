import { describe, expect, it } from 'vitest'
import { ANCHOR_COUNT, ITERATIONS, SCOUT_COUNT, SEED, START_LOSS, buildFlow, sampleFlow, trailOf } from './flow.ts'
import { BOUNDS, loss, lossSlope } from './landscape.ts'

const flow = buildFlow()

describe('buildFlow', () => {
  it('repeats for a seed and differs for another one', () => {
    const again = buildFlow(SEED)
    expect(again.scouts.map((track) => Array.from(track.slice(0, 600)))).toEqual(
      flow.scouts.map((track) => Array.from(track.slice(0, 600))),
    )
    const other = buildFlow(SEED + 1)
    expect(Array.from(other.scouts[0]?.slice(0, 6) ?? [])).not.toEqual(Array.from(flow.scouts[0]?.slice(0, 6) ?? []))
  })

  it('lays out one track per agent and per scout over the whole duration', () => {
    expect(flow.anchors).toHaveLength(ANCHOR_COUNT)
    expect(flow.scouts).toHaveLength(SCOUT_COUNT)
    expect(flow.steps).toBe(Math.round(flow.duration / flow.tick) + 1)
    for (const track of [...flow.anchors, ...flow.scouts]) expect(track.length).toBe(flow.steps * 6)
  })

  it('starts the scouts on the slopes, apart from each other', () => {
    const start = sampleFlow(flow, 0)
    for (const scout of start.scouts) {
      const height = loss(start.field, scout.x, scout.y)
      expect(height).toBeGreaterThanOrEqual(START_LOSS.min - 1e-3)
      expect(height).toBeLessThanOrEqual(START_LOSS.max + 1e-3)
    }
    let closest = Infinity
    start.scouts.forEach((a, i) =>
      start.scouts.slice(i + 1).forEach((b) => {
        closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y))
      }),
    )
    expect(closest).toBeGreaterThan(0.18)
  })
})

describe('sampleFlow', () => {
  it('lowers the mean loss of the scouts as the progress advances', () => {
    const before = sampleFlow(flow, 0).loss
    const middle = sampleFlow(flow, 0.5).loss
    const after = sampleFlow(flow, 1).loss
    expect(before).toBeGreaterThan(START_LOSS.min)
    expect(middle).toBeLessThan(before)
    expect(after).toBeLessThan(middle)
    expect(after).toBeLessThan(0.4 * before)
  })

  it('keeps the descent going through the whole run instead of finishing early', () => {
    const meanAt = (progress: number) => sampleFlow(flow, progress).loss
    expect(meanAt(0.15)).toBeLessThan(meanAt(0) - 0.3)
    expect(meanAt(0.6) - meanAt(0.9)).toBeGreaterThan(0.15)
  })

  it('sends the scouts off one after another', () => {
    const start = sampleFlow(flow, 0)
    const early = sampleFlow(flow, 0.1)
    const moved = early.scouts.filter((scout, index) => {
      const home = start.scouts[index]
      return home !== undefined && Math.hypot(scout.x - home.x, scout.y - home.y) > 0.04
    })
    expect(moved.length).toBeGreaterThanOrEqual(2)
    expect(moved.length).toBeLessThan(SCOUT_COUNT)
  })

  it('keeps every spider on the plate for the whole run', () => {
    for (let progress = 0; progress <= 1.0001; progress += 0.05) {
      const frame = sampleFlow(flow, progress)
      for (const walker of [...frame.anchors, ...frame.scouts]) {
        expect(Math.abs(walker.x)).toBeLessThanOrEqual(BOUNDS.halfWidth + 1e-6)
        expect(Math.abs(walker.y)).toBeLessThanOrEqual(BOUNDS.halfDepth + 1e-6)
      }
    }
  })

  it('keeps the agents on the bottom of their basins while the field drifts', () => {
    for (const progress of [0, 0.3, 0.6, 1]) {
      const frame = sampleFlow(flow, progress)
      for (const anchor of frame.anchors) {
        const gradient = lossSlope(frame.field, anchor.x, anchor.y)
        expect(Math.hypot(gradient.x, gradient.y)).toBeLessThan(0.6)
      }
    }
  })

  it('moves smoothly: a tiny change of progress is a tiny change of pose', () => {
    for (const progress of [0.05, 0.2, 0.45, 0.8]) {
      const a = sampleFlow(flow, progress)
      const b = sampleFlow(flow, progress + 1e-4)
      a.scouts.forEach((scout, index) => {
        const other = b.scouts[index]
        expect(Math.hypot((other?.x ?? 0) - scout.x, (other?.y ?? 0) - scout.y)).toBeLessThan(0.01)
      })
    }
  })

  it('clamps the progress to the run', () => {
    expect(sampleFlow(flow, -2).progress).toBe(0)
    expect(sampleFlow(flow, 9).progress).toBe(1)
    expect(sampleFlow(flow, 9).time).toBe(flow.duration)
  })

  it('lets the landscape follow its own tide while the spiders keep their place', () => {
    const together = sampleFlow(flow, 0.4)
    expect(together.tide).toBe(0.4)
    expect(sampleFlow(flow, 0.4, 0.4).field).toEqual(together.field)

    const rewound = sampleFlow(flow, 0.4, 0)
    expect(rewound.progress).toBe(0.4)
    expect(rewound.tide).toBe(0)
    expect(rewound.scouts).toEqual(together.scouts)
    expect(rewound.anchors).toEqual(together.anchors)
    expect(rewound.field).toEqual(sampleFlow(flow, 0).field)
    expect(rewound.field).not.toEqual(together.field)
    expect(sampleFlow(flow, 0, 9).tide).toBe(1)
  })

  it('turns the scouts toward where they are going while they walk', () => {
    let aligned = 0
    let moving = 0
    for (const progress of [0.1, 0.15, 0.2, 0.25, 0.3, 0.4]) {
      for (const scout of sampleFlow(flow, progress).scouts) {
        const speed = Math.hypot(scout.vx, scout.vy)
        if (speed < 0.25) continue
        moving += 1
        aligned += Math.cos(scout.heading - Math.atan2(scout.vy, scout.vx))
      }
    }
    expect(moving).toBeGreaterThan(10)
    expect(aligned / moving).toBeGreaterThan(0.7)
  })

  it('keeps the iteration count a round number of steps', () => {
    expect(ITERATIONS % 10).toBe(0)
  })
})

describe('trailOf', () => {
  it('starts at the spider and walks back along its path', () => {
    const frame = sampleFlow(flow, 0.4)
    const trail = trailOf(flow, 3, frame.index, 12, 4)
    const scout = frame.scouts[3]
    expect(trail).toHaveLength(12)
    expect(trail[0]?.x).toBeCloseTo(scout?.x ?? NaN, 9)
    expect(trail[0]?.y).toBeCloseTo(scout?.y ?? NaN, 9)
    const earlier = trailOf(flow, 3, frame.index - 4, 1, 1)
    expect(trail[1]?.x).toBeCloseTo(earlier[0]?.x ?? NaN, 9)
  })

  it('stops at the beginning of the run and ignores a missing scout', () => {
    expect(trailOf(flow, 0, 0, 10, 4)).toHaveLength(1)
    expect(trailOf(flow, 0, 6, 10, 4)).toHaveLength(2)
    expect(trailOf(flow, 999, 10, 5, 1)).toEqual([])
  })
})
