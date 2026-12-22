import { describe, expect, it } from 'vitest'
import {
  BASELINE,
  HIGHEST,
  INCIDENTS,
  LOWEST,
  PERIOD,
  PODS,
  SLOTS,
  SPREAD,
  START_AT,
  STILL_AT,
  TIMELINE,
  WARN_Z,
  beatAt,
  sampleFleet,
  trailOf,
  triple,
} from './fleet.ts'

const RISE = TIMELINE.quiet
const HOLD = RISE + TIMELINE.rise
const EXIT = HOLD + TIMELINE.hold
const FLIP = EXIT + TIMELINE.exit / 2
const REST = EXIT + TIMELINE.exit
const sweep = Array.from({ length: Math.round((PERIOD * 7) / 0.05) }, (_, index) => index * 0.05)

function at(cycle: number, local: number): number {
  return cycle * PERIOD + local
}

function incident(cycle: number) {
  return INCIDENTS[cycle % INCIDENTS.length] ?? INCIDENTS[0]
}

describe('beatAt', () => {
  it('repeats every period and moves on to the next incident', () => {
    expect(beatAt(2).incident).toBe(INCIDENTS[0])
    expect(beatAt(2 + PERIOD).incident).toBe(INCIDENTS[1])
    expect(beatAt(2 + 2 * PERIOD).incident).toBe(INCIDENTS[2])
    expect(beatAt(2 + 3 * PERIOD).incident).toBe(INCIDENTS[0])
    expect(beatAt(2 + 3 * PERIOD).local).toBeCloseTo(2, 9)
    expect(beatAt(2 + 3 * PERIOD).cycle).toBe(3)
  })

  it('stays quiet, rises, holds and lets go', () => {
    expect(beatAt(at(1, 1)).lift).toBe(0)
    expect(beatAt(at(1, HOLD + 1)).lift).toBe(1)
    expect(beatAt(at(1, RISE + TIMELINE.rise / 2)).lift).toBeCloseTo(0.5 ** (incident(1)?.shape ?? 1), 9)
    expect(beatAt(at(1, REST + 0.1)).lift).toBe(0)
  })

  it('rises monotonically and settles back without a jump', () => {
    for (const cycle of [0, 1, 2]) {
      let last = 0
      for (let local = 0; local < HOLD; local += 0.05) {
        const lift = beatAt(at(cycle, local)).lift
        expect(lift).toBeGreaterThanOrEqual(last - 1e-12)
        last = lift
      }
    }
    let previous = beatAt(at(1, EXIT)).lift
    for (let local = EXIT; local <= REST; local += 0.02) {
      const lift = beatAt(at(1, local)).lift
      expect(Math.abs(lift - previous)).toBeLessThan(0.1)
      previous = lift
    }
  })

  it('fades out, restarts and spawns a new pod for the incident that ends in a kill', () => {
    const killed = beatAt(at(0, EXIT + 0.3))
    expect(killed.status).toBe(INCIDENTS[0]?.kill)
    expect(killed.presence).toBeGreaterThan(0)
    expect(killed.presence).toBeLessThan(1)
    expect(killed.restarted).toBe(false)

    const gone = beatAt(at(0, FLIP))
    expect(gone.presence).toBeCloseTo(0, 9)
    expect(gone.restarted).toBe(true)
    expect(gone.lift).toBe(0)

    const creating = beatAt(at(0, FLIP + 0.3))
    expect(creating.status).toBe('ContainerCreating')
    expect(creating.presence).toBeGreaterThan(0)
    expect(creating.presence).toBeLessThan(1)
    expect(creating.spawn).toBeGreaterThan(0)
    expect(creating.spawn).toBeLessThan(1)

    const back = beatAt(at(0, REST + 0.1))
    expect(back.presence).toBe(1)
    expect(back.status).toBe('Running')
    expect(back.spawn).toBeLessThan(1)
    expect(beatAt(at(0, REST + 0.5)).spawn).toBe(1)
  })

  it('leaves the pods that are not killed in place', () => {
    for (let local = 0; local < PERIOD; local += 0.1) {
      const beat = beatAt(at(1, local))
      expect(beat.presence).toBe(1)
      expect(beat.status).toBe('Running')
      expect(beat.restarted).toBe(false)
    }
  })

  it('treats a time before the start as the start', () => {
    expect(beatAt(-5)).toEqual(beatAt(0))
  })
})

describe('sampleFleet', () => {
  it('has one frame for each pod with its own name', () => {
    for (const time of [0, 4, 9.5, 20, 77.3]) {
      const frame = sampleFleet(time)
      expect(frame.pods).toHaveLength(PODS.length)
      expect(new Set(frame.pods.map((pod) => pod.name)).size).toBe(PODS.length)
    }
  })

  it('keeps every reading inside the plotted range', () => {
    for (const time of sweep) {
      for (const pod of sampleFleet(time).pods) {
        for (const slot of SLOTS) {
          expect(pod.reading[slot]).toBeGreaterThanOrEqual(LOWEST)
          expect(pod.reading[slot]).toBeLessThanOrEqual(HIGHEST)
        }
      }
    }
  })

  it('reports the score as the distance from the baseline in robust deviations', () => {
    for (const time of [0.7, 6.1, 9.4, 12.2, 30]) {
      for (const pod of sampleFleet(time).pods) {
        for (const slot of SLOTS) {
          expect(pod.z[slot]).toBeCloseTo((pod.reading[slot] - BASELINE[slot]) / SPREAD[slot], 9)
        }
      }
    }
  })

  it('keeps a pod without an incident well inside the band', () => {
    for (const time of sweep) {
      const beat = beatAt(time)
      sampleFleet(time).pods.forEach((pod, index) => {
        if (index === beat.incident.pod) return
        for (const slot of SLOTS) expect(Math.abs(pod.z[slot])).toBeLessThan(WARN_Z - 1)
        expect(pod.flagged).toBe(false)
      })
    }
  })

  it('flags nobody while it is quiet', () => {
    for (const cycle of [0, 1, 2, 3]) expect(sampleFleet(at(cycle, 1)).flagged).toBe(0)
  })

  it('flags the pod of the incident on its own axis once it has left the band', () => {
    for (const cycle of [0, 1, 2]) {
      const chosen = incident(cycle)
      const frame = sampleFleet(at(cycle, HOLD + 1))
      expect(frame.flagged).toBe(1)
      const pod = frame.pods[chosen?.pod ?? 0]
      expect(pod?.flagged).toBe(true)
      expect(pod?.axis).toBe(chosen?.axis)
      expect(pod?.z[chosen?.axis ?? 0] ?? 0).toBeGreaterThanOrEqual(WARN_Z)
    }
  })

  it('raises the flag after the pod crosses the band and only once while it rises', () => {
    for (const cycle of [0, 1, 2]) {
      const chosen = incident(cycle)
      const states: boolean[] = []
      for (let local = RISE - 0.5; local <= HOLD; local += 0.02) {
        states.push(sampleFleet(at(cycle, local)).pods[chosen?.pod ?? 0]?.flagged ?? false)
      }
      expect(states[0]).toBe(false)
      expect(states.at(-1)).toBe(true)
      const changes = states.filter((state, index) => index > 0 && state !== states[index - 1])
      expect(changes).toHaveLength(1)
    }
  })

  it('brings a pod that is not killed back inside the band', () => {
    for (const cycle of [1, 2]) {
      const chosen = incident(cycle)
      const pod = sampleFleet(at(cycle, REST + 0.1)).pods[chosen?.pod ?? 0]
      expect(pod?.flagged).toBe(false)
      expect(Math.abs(pod?.z[chosen?.axis ?? 0] ?? 99)).toBeLessThan(WARN_Z - 1)
    }
  })

  it('stops flagging a killed pod while it is gone and while its replacement starts', () => {
    expect(sampleFleet(at(0, FLIP)).flagged).toBe(0)
    expect(sampleFleet(at(0, FLIP + 0.3)).flagged).toBe(0)
    expect(sampleFleet(at(0, REST + 0.1)).flagged).toBe(0)
  })

  it('names a replacement pod differently and keeps the names of the stateful ones', () => {
    const killed = INCIDENTS[0]?.pod ?? 0
    for (const cycle of [0, 3, 6]) {
      const before = sampleFleet(at(cycle, EXIT + 0.1)).pods
      const after = sampleFleet(at(cycle, FLIP + 0.1)).pods
      expect(after[killed]?.name).not.toBe(before[killed]?.name)
      before.forEach((pod, index) => {
        if (index !== killed) expect(after[index]?.name).toBe(pod.name)
      })
    }
    const stateful = PODS.map((spec, index) => (spec.ordinal === null ? null : index)).filter((index) => index !== null)
    expect(stateful.length).toBeGreaterThan(0)
    for (const index of stateful) {
      const names = new Set(sweep.filter((_, step) => step % 40 === 0).map((time) => sampleFleet(time).pods[index]?.name))
      expect(names.size).toBe(1)
    }
  })

  it('writes names like the ones of a cluster', () => {
    for (const pod of sampleFleet(5).pods) expect(pod.name).toMatch(/^[a-z]+-([0-9a-f]{4}|\d)$/)
  })

  it('gives the same names to the same moment', () => {
    expect(sampleFleet(41.2).pods.map((pod) => pod.name)).toEqual(sampleFleet(41.2).pods.map((pod) => pod.name))
  })

  it('counts the rounds with the clock', () => {
    expect(sampleFleet(0.4).round).toBe(0)
    expect(sampleFleet(12.9).round).toBe(12)
    expect(sampleFleet(-3).round).toBe(0)
  })

  it('starts calm and rests on a flagged pod for the still frame', () => {
    expect(sampleFleet(START_AT).flagged).toBe(0)
    expect(sampleFleet(STILL_AT).flagged).toBe(1)
  })
})

describe('trailOf', () => {
  it('ends where the pod is', () => {
    const pod = INCIDENTS[0]?.pod ?? 0
    const time = at(0, HOLD + 0.5)
    const trail = trailOf(pod, time, 2.4, 9)
    expect(trail).toHaveLength(9)
    expect(trail.at(-1)).toEqual(sampleFleet(time).pods[pod]?.reading)
  })

  it('climbs along the axis of the incident while the pod rises', () => {
    const chosen = INCIDENTS[0]
    const trail = trailOf(chosen?.pod ?? 0, at(0, HOLD - 0.1), 2.4, 9)
    const heights = trail.map((point) => point[chosen?.axis ?? 0])
    for (let index = 1; index < heights.length; index += 1) {
      expect(heights[index] ?? 0).toBeGreaterThan(heights[index - 1] ?? 0)
    }
  })

  it('stays inside the life of the pod', () => {
    const killed = INCIDENTS[0]?.pod ?? 0
    const time = at(0, FLIP + 0.5)
    const trail = trailOf(killed, time, 2.4, 9)
    expect(trail.length).toBeLessThan(9)
    expect(trail.length).toBeGreaterThan(0)
    const slot = INCIDENTS[0]?.axis ?? 0
    for (const point of trail) expect((point[slot] - BASELINE[slot]) / SPREAD[slot]).toBeLessThan(WARN_Z)
  })

  it('has nothing to draw before the clock starts or for a pod that does not exist', () => {
    expect(trailOf(0, 0, 2.4, 9)).toHaveLength(1)
    expect(trailOf(99, 5, 2.4, 9)).toEqual([])
    expect(trailOf(0, 5, 2.4, 1)).toEqual([])
  })
})

describe('triple', () => {
  it('builds one value for each slot, in order', () => {
    expect(triple((slot) => slot * 10)).toEqual([0, 10, 20])
  })
})
