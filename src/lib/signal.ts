export interface SignalChart {
  length: number
  horizon: number
  values: number[]
  median: number[]
  upper: number[]
  lower: number[]
  flagged: number[]
  trend: { from: number; slope: number; intercept: number }
  threshold: number
  crossing: number | null
}

export const SIGNAL_LENGTH = 96
export const SIGNAL_THRESHOLD = 0.72

const BAND_WINDOW = 24
const BAND_WIDTH = 4
const MAD_SCALE = 1.4826
const MAD_FLOOR = 0.006
const TREND_WINDOW = 48
const LEAK_START = 40
const LEAK_RATE = 0.0042
const BASELINE = 0.36
const NOISE = 0.014
const SPIKES: readonly number[] = [31, 67]
const SPIKE_SIZE = 0.11

function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-12)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random())
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  const low = sorted[middle - 1] ?? 0
  const high = sorted[middle] ?? 0
  return sorted.length % 2 === 0 ? (low + high) / 2 : high
}

export function leastSquares(values: readonly number[], from: number): { slope: number; intercept: number } {
  const count = values.length
  let sumX = 0
  let sumY = 0
  let sumXY = 0
  let sumXX = 0
  values.forEach((y, offset) => {
    const x = from + offset
    sumX += x
    sumY += y
    sumXY += x * y
    sumXX += x * x
  })
  const denominator = count * sumXX - sumX * sumX
  const slope = denominator === 0 ? 0 : (count * sumXY - sumX * sumY) / denominator
  return { slope, intercept: (sumY - slope * sumX) / count }
}

export function buildSignal(seed = 7): SignalChart {
  const random = seeded(seed)
  const values: number[] = []
  for (let index = 0; index < SIGNAL_LENGTH; index += 1) {
    const leak = index > LEAK_START ? (index - LEAK_START) * LEAK_RATE : 0
    const spike = SPIKES.includes(index) ? SPIKE_SIZE : 0
    values.push(BASELINE + leak + spike + gaussian(random) * NOISE)
  }

  const medians: number[] = []
  const upper: number[] = []
  const lower: number[] = []
  const flagged: number[] = []
  for (let index = 0; index < SIGNAL_LENGTH; index += 1) {
    const window = values.slice(Math.max(0, index - BAND_WINDOW), index)
    if (window.length < BAND_WINDOW / 2) {
      medians.push(values[index] ?? BASELINE)
      upper.push(values[index] ?? BASELINE)
      lower.push(values[index] ?? BASELINE)
      continue
    }
    const centre = median(window)
    const spread = Math.max(median(window.map((value) => Math.abs(value - centre))) * MAD_SCALE, MAD_FLOOR)
    medians.push(centre)
    upper.push(centre + BAND_WIDTH * spread)
    lower.push(centre - BAND_WIDTH * spread)
    const value = values[index] ?? centre
    if (value > centre + BAND_WIDTH * spread || value < centre - BAND_WIDTH * spread) flagged.push(index)
  }

  const from = SIGNAL_LENGTH - TREND_WINDOW
  const fit = leastSquares(values.slice(from), from)
  const crossing = fit.slope > 0 ? (SIGNAL_THRESHOLD - fit.intercept) / fit.slope : null
  const horizon = crossing === null ? SIGNAL_LENGTH : Math.max(SIGNAL_LENGTH, Math.ceil(crossing) + 6)

  return {
    length: SIGNAL_LENGTH,
    horizon,
    values,
    median: medians,
    upper,
    lower,
    flagged,
    trend: { from, slope: fit.slope, intercept: fit.intercept },
    threshold: SIGNAL_THRESHOLD,
    crossing,
  }
}
