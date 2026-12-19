import { describe, expect, it } from 'vitest'
import { createTracer, traceContours, type Grid, type Path } from './contours.ts'

function sample(columns: number, rows: number, field: (x: number, y: number) => number): Grid {
  const values = new Float32Array(columns * rows)
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < columns; x += 1) values[y * columns + x] = field(x, y)
  return { columns, rows, values }
}

function pairs(path: Path): [number, number][] {
  const out: [number, number][] = []
  for (let index = 0; index < path.points.length; index += 2) {
    out.push([path.points[index] ?? 0, path.points[index + 1] ?? 0])
  }
  return out
}

function perimeter(path: Path): number {
  const points = pairs(path)
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1] ?? [0, 0]
    const to = points[index] ?? [0, 0]
    total += Math.hypot(to[0] - from[0], to[1] - from[1])
  }
  if (path.closed) {
    const first = points[0] ?? [0, 0]
    const last = points[points.length - 1] ?? [0, 0]
    total += Math.hypot(first[0] - last[0], first[1] - last[1])
  }
  return total
}

describe('traceContours', () => {
  const radial = sample(41, 41, (x, y) => Math.hypot(x - 20, y - 20))

  it('traces one closed loop around a radial bowl at the requested radius', () => {
    const [ring] = traceContours(radial, [8])
    expect(ring?.level).toBe(8)
    expect(ring?.paths).toHaveLength(1)
    const path = ring?.paths[0]
    expect(path?.closed).toBe(true)
    for (const [x, y] of pairs(path as Path)) expect(Math.abs(Math.hypot(x - 20, y - 20) - 8)).toBeLessThan(0.05)
    expect(perimeter(path as Path)).toBeCloseTo(2 * Math.PI * 8, 0)
  })

  it('keeps one entry per level and leaves the empty ones without paths', () => {
    const lines = traceContours(radial, [3, 6, 60])
    expect(lines.map((line) => line.level)).toEqual([3, 6, 60])
    expect(lines.map((line) => line.paths.length)).toEqual([1, 1, 0])
  })

  it('splits a loop that runs off the grid into open arcs', () => {
    const [arc] = traceContours(radial, [24])
    expect(arc?.paths.length).toBeGreaterThanOrEqual(4)
    for (const path of arc?.paths ?? []) expect(path.closed).toBe(false)
  })

  it('traces a straight open line across a plane', () => {
    const plane = sample(11, 9, (x) => x)
    const [line] = traceContours(plane, [4.5])
    expect(line?.paths).toHaveLength(1)
    const path = line?.paths[0] as Path
    expect(path.closed).toBe(false)
    const points = pairs(path)
    for (const [x] of points) expect(x).toBeCloseTo(4.5, 5)
    const ys = points.map(([, y]) => y)
    expect(Math.min(...ys)).toBeCloseTo(0, 5)
    expect(Math.max(...ys)).toBeCloseTo(8, 5)
  })

  it('merges two bumps into one loop above the saddle and keeps them apart below it', () => {
    const bumps = sample(81, 41, (x, y) => {
      const left = Math.exp(-((x - 34) ** 2 + (y - 20) ** 2) / 32)
      const right = Math.exp(-((x - 46) ** 2 + (y - 20) ** 2) / 32)
      return left + right
    })
    const [apart, merged] = traceContours(bumps, [0.9, 0.4]).map((line) => line.paths)
    expect(apart).toHaveLength(2)
    expect(apart?.every((path) => path.closed)).toBe(true)
    expect(merged).toHaveLength(1)
    expect(merged?.[0]?.closed).toBe(true)
  })

  it('resolves a saddle cell by the value at its center', () => {
    const checker: Grid = { columns: 2, rows: 2, values: new Float32Array([1, 0, 0, 1]) }
    const key = (path: Path) =>
      pairs(path)
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
        .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
        .join('|')
    const keys = (level: number) =>
      (traceContours(checker, [level])[0]?.paths ?? []).map(key).sort()
    expect(keys(0.4)).toEqual(['0.00,0.60|0.40,1.00', '0.60,0.00|1.00,0.40'])
    expect(keys(0.6)).toEqual(['0.00,0.40|0.40,0.00', '0.60,1.00|1.00,0.60'])
  })

  it('reuses its buffers between calls without leaking segments across levels', () => {
    const trace = createTracer(41, 41)
    const first = trace(radial.values, [8])
    const second = trace(radial.values, [12, 8])
    expect(second[1]?.paths).toHaveLength(1)
    expect(pairs(second[1]?.paths[0] as Path)).toEqual(pairs(first[0]?.paths[0] as Path))
  })

  it('handles a grid with no cells', () => {
    expect(traceContours({ columns: 1, rows: 1, values: new Float32Array([1]) }, [0.5])).toEqual([
      { level: 0.5, paths: [] },
    ])
  })
})
