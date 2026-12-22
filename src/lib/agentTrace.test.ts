import { describe, expect, it } from 'vitest'
import { facts } from '../config/facts.ts'
import { nanoModels, type NanoModel } from '../config/nano.ts'
import { buildTrace, TRACE_ONSET, TRACE_SPAN } from './agentTrace.ts'

function modelOf(id: NanoModel['id']): NanoModel {
  const found = nanoModels.find((model) => model.id === id)
  if (!found) throw new Error(`no model ${id}`)
  return found
}

describe('buildTrace', () => {
  it('is the same trace every time', () => {
    for (const model of nanoModels) expect(buildTrace(model)).toEqual(buildTrace(model))
  })

  it('has one point per round across the whole span', () => {
    for (const model of nanoModels) {
      const { points } = buildTrace(model)
      expect(points).toHaveLength(TRACE_SPAN / facts.intervalSeconds + 1)
      expect(points[0]?.x).toBe(0)
      expect(points[points.length - 1]?.x).toBe(1)
      points.forEach((point, index) => {
        if (index > 0) expect(point.x).toBeGreaterThan(points[index - 1]?.x ?? 0)
      })
    }
  })

  it('keeps every value inside the plot', () => {
    for (const model of nanoModels) {
      for (const point of buildTrace(model).points) {
        expect(point.y).toBeGreaterThanOrEqual(0)
        expect(point.y).toBeLessThanOrEqual(1)
      }
    }
  })

  it('starts the fault at the same moment for every model', () => {
    for (const model of nanoModels) expect(buildTrace(model).onset.x).toBeCloseTo(TRACE_ONSET / TRACE_SPAN, 10)
  })

  it('puts the flag of the model at the median delay of the card after the onset', () => {
    for (const model of nanoModels) {
      const { model: flag } = buildTrace(model)
      expect(flag.seconds).toBe(model.delaySeconds)
      expect(flag.x).toBeCloseTo((TRACE_ONSET + model.delaySeconds) / TRACE_SPAN, 10)
    }
  })

  it('flags the model before the rules, and gives the rules no flag when they found nothing', () => {
    for (const model of nanoModels) {
      const { model: flag, rules } = buildTrace(model)
      if (model.rulesDelaySeconds === null) expect(rules).toBeNull()
      else {
        expect(rules?.seconds).toBe(model.rulesDelaySeconds)
        expect(rules?.x ?? 0).toBeGreaterThan(flag.x)
      }
    }
  })

  it('lets the memory leak climb slowly and stay well below the top', () => {
    const { points, model } = buildTrace(modelOf('nano-memory'))
    expect(Math.max(...points.map((point) => point.y))).toBeLessThan(0.8)
    expect(model.y).toBeLessThan(0.5)
    const early = points.slice(0, 4)
    expect(Math.max(...early.map((point) => point.y))).toBeLessThan(0.3)
    expect(points[points.length - 1]?.y ?? 0).toBeGreaterThan(early[0]?.y ?? 1)
  })

  it('lets the cpu and the disk jump to a high level right after the onset', () => {
    const cpu = buildTrace(modelOf('nano-cpu'))
    expect(Math.max(...cpu.points.map((point) => point.y))).toBeGreaterThan(0.9)
    expect(cpu.model.y).toBeGreaterThan(0.9)
    const io = buildTrace(modelOf('nano-io'))
    expect(io.model.y).toBeGreaterThan(0.55)
  })

  it('keeps the signal near its base before the onset', () => {
    for (const model of nanoModels) {
      const { points, onset } = buildTrace(model)
      const before = points.filter((point) => point.x < onset.x)
      for (const point of before) expect(Math.abs(point.y - onset.y)).toBeLessThan(0.25)
    }
  })
})
