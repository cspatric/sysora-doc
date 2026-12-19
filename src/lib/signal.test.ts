import { describe, expect, it } from 'vitest'
import { buildSignal, leastSquares, median, SIGNAL_LENGTH, SIGNAL_THRESHOLD } from './signal.ts'

describe('median', () => {
  it('takes the middle of an odd list', () => {
    expect(median([5, 1, 3])).toBe(3)
  })

  it('averages the two middle values of an even list', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5)
  })
})

describe('leastSquares', () => {
  it('recovers an exact line', () => {
    const fit = leastSquares([1, 3, 5, 7], 10)
    expect(fit.slope).toBeCloseTo(2, 10)
    expect(fit.intercept).toBeCloseTo(-19, 10)
  })

  it('has no slope for a constant series', () => {
    expect(leastSquares([4, 4, 4], 0).slope).toBe(0)
  })
})

describe('buildSignal', () => {
  const chart = buildSignal()

  it('is the same every time', () => {
    expect(buildSignal()).toEqual(chart)
  })

  it('changes with the seed', () => {
    expect(buildSignal(8).values).not.toEqual(chart.values)
  })

  it('has one value and one band entry for every sample', () => {
    for (const series of [chart.values, chart.median, chart.upper, chart.lower]) expect(series).toHaveLength(SIGNAL_LENGTH)
    expect(chart.values.every(Number.isFinite)).toBe(true)
  })

  it('keeps the median between the edges of the band', () => {
    chart.median.forEach((centre, index) => {
      expect(chart.lower[index]).toBeLessThanOrEqual(centre)
      expect(chart.upper[index]).toBeGreaterThanOrEqual(centre)
    })
  })

  it('flags the two spikes and little else', () => {
    expect(chart.flagged).toContain(31)
    expect(chart.flagged).toContain(67)
    expect(chart.flagged.length).toBeLessThanOrEqual(6)
  })

  it('reads the leak as a rising trend that meets the limit after the window', () => {
    expect(chart.trend.slope).toBeGreaterThan(0.003)
    expect(chart.trend.slope).toBeLessThan(0.0055)
    expect(chart.crossing).not.toBeNull()
    expect(chart.crossing ?? 0).toBeGreaterThan(SIGNAL_LENGTH)
    expect(chart.threshold).toBe(SIGNAL_THRESHOLD)
  })

  it('shows the whole forecast in the horizon', () => {
    expect(chart.horizon).toBeGreaterThanOrEqual(Math.ceil(chart.crossing ?? 0))
  })

  it('stays under the limit while it is observed', () => {
    expect(Math.max(...chart.values)).toBeLessThan(SIGNAL_THRESHOLD)
  })
})
