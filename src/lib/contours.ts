export interface Grid {
  columns: number
  rows: number
  values: Float32Array
}

export interface Path {
  closed: boolean
  points: number[]
}

export interface Isoline {
  level: number
  paths: Path[]
}

export type Tracer = (values: Float32Array, levels: readonly number[]) => Isoline[]

type Pair = readonly [number, number]

const NONE = -1
const TOP = 0
const RIGHT = 1
const BOTTOM = 2
const LEFT = 3

const PLAIN: readonly (readonly Pair[])[] = [
  [],
  [[LEFT, TOP]],
  [[TOP, RIGHT]],
  [[LEFT, RIGHT]],
  [[RIGHT, BOTTOM]],
  [],
  [[TOP, BOTTOM]],
  [[LEFT, BOTTOM]],
  [[LEFT, BOTTOM]],
  [[TOP, BOTTOM]],
  [],
  [[RIGHT, BOTTOM]],
  [[LEFT, RIGHT]],
  [[TOP, RIGHT]],
  [[LEFT, TOP]],
  [],
]

const SADDLE_FIVE_JOINED: readonly Pair[] = [
  [TOP, RIGHT],
  [BOTTOM, LEFT],
]
const SADDLE_FIVE_SPLIT: readonly Pair[] = [
  [LEFT, TOP],
  [RIGHT, BOTTOM],
]
const SADDLE_TEN_JOINED: readonly Pair[] = [
  [LEFT, TOP],
  [RIGHT, BOTTOM],
]
const SADDLE_TEN_SPLIT: readonly Pair[] = [
  [TOP, RIGHT],
  [LEFT, BOTTOM],
]

function pairsFor(index: number, centre: number, level: number): readonly Pair[] {
  if (index === 5) return centre >= level ? SADDLE_FIVE_JOINED : SADDLE_FIVE_SPLIT
  if (index === 10) return centre >= level ? SADDLE_TEN_JOINED : SADDLE_TEN_SPLIT
  return PLAIN[index] ?? []
}

export function createTracer(columns: number, rows: number): Tracer {
  const cellColumns = Math.max(0, columns - 1)
  const cellRows = Math.max(0, rows - 1)
  const cells = cellColumns * cellRows
  const horizontal = cellColumns * rows
  const edges = horizontal + columns * cellRows
  const capacity = Math.max(2, cells * 2)

  const lows = new Float32Array(cells)
  const highs = new Float32Array(cells)
  const first = new Int32Array(edges).fill(NONE)
  const second = new Int32Array(edges).fill(NONE)
  const fromEdge = new Int32Array(capacity)
  const toEdge = new Int32Array(capacity)
  const fromX = new Float32Array(capacity)
  const fromY = new Float32Array(capacity)
  const toX = new Float32Array(capacity)
  const toY = new Float32Array(capacity)
  const used = new Uint8Array(capacity)

  const edgeId = (code: number, i: number, j: number): number => {
    if (code === TOP) return j * cellColumns + i
    if (code === BOTTOM) return (j + 1) * cellColumns + i
    if (code === LEFT) return horizontal + j * columns + i
    return horizontal + j * columns + i + 1
  }

  const at = (values: Float32Array, i: number, j: number): number => values[j * columns + i] ?? 0

  return (values, levels) => {
    for (let j = 0; j < cellRows; j += 1) {
      for (let i = 0; i < cellColumns; i += 1) {
        const a = at(values, i, j)
        const b = at(values, i + 1, j)
        const c = at(values, i + 1, j + 1)
        const d = at(values, i, j + 1)
        lows[j * cellColumns + i] = Math.min(a, b, c, d)
        highs[j * cellColumns + i] = Math.max(a, b, c, d)
      }
    }

    return levels.map((level): Isoline => {
      let count = 0

      const crossing = (code: number, i: number, j: number, v0: number, v1: number, v2: number, v3: number) => {
        if (code === TOP) return { x: i + (level - v0) / (v1 - v0), y: j }
        if (code === RIGHT) return { x: i + 1, y: j + (level - v1) / (v2 - v1) }
        if (code === BOTTOM) return { x: i + (level - v3) / (v2 - v3), y: j + 1 }
        return { x: i, y: j + (level - v0) / (v3 - v0) }
      }

      for (let j = 0; j < cellRows; j += 1) {
        for (let i = 0; i < cellColumns; i += 1) {
          const cell = j * cellColumns + i
          if (!((lows[cell] ?? 0) < level && level <= (highs[cell] ?? 0))) continue
          const v0 = at(values, i, j)
          const v1 = at(values, i + 1, j)
          const v2 = at(values, i + 1, j + 1)
          const v3 = at(values, i, j + 1)
          const index = (v0 >= level ? 1 : 0) | (v1 >= level ? 2 : 0) | (v2 >= level ? 4 : 0) | (v3 >= level ? 8 : 0)
          for (const [from, to] of pairsFor(index, (v0 + v1 + v2 + v3) / 4, level)) {
            const start = crossing(from, i, j, v0, v1, v2, v3)
            const end = crossing(to, i, j, v0, v1, v2, v3)
            fromEdge[count] = edgeId(from, i, j)
            toEdge[count] = edgeId(to, i, j)
            fromX[count] = start.x
            fromY[count] = start.y
            toX[count] = end.x
            toY[count] = end.y
            count += 1
          }
        }
      }

      for (let segment = 0; segment < count; segment += 1) {
        for (const edge of [fromEdge[segment] ?? 0, toEdge[segment] ?? 0]) {
          if ((first[edge] ?? NONE) === NONE) first[edge] = segment
          else second[edge] = segment
        }
        used[segment] = 0
      }

      const neighbour = (edge: number, segment: number): number => {
        const head = first[edge] ?? NONE
        return head === segment ? (second[edge] ?? NONE) : head
      }

      const paths: Path[] = []
      for (let seed = 0; seed < count; seed += 1) {
        if (used[seed] === 1) continue
        used[seed] = 1
        const points = [fromX[seed] ?? 0, fromY[seed] ?? 0, toX[seed] ?? 0, toY[seed] ?? 0]
        let closed = false

        let edge = toEdge[seed] ?? 0
        let previous = seed
        for (;;) {
          const next = neighbour(edge, previous)
          if (next === NONE) break
          if (next === seed) {
            closed = true
            break
          }
          if (used[next] === 1) break
          used[next] = 1
          if ((fromEdge[next] ?? NONE) === edge) {
            points.push(toX[next] ?? 0, toY[next] ?? 0)
            edge = toEdge[next] ?? 0
          } else {
            points.push(fromX[next] ?? 0, fromY[next] ?? 0)
            edge = fromEdge[next] ?? 0
          }
          previous = next
        }

        if (closed) {
          points.length -= 2
          paths.push({ closed, points })
          continue
        }

        const behind: number[] = []
        edge = fromEdge[seed] ?? 0
        previous = seed
        for (;;) {
          const next = neighbour(edge, previous)
          if (next === NONE || used[next] === 1) break
          used[next] = 1
          if ((toEdge[next] ?? NONE) === edge) {
            behind.push(fromX[next] ?? 0, fromY[next] ?? 0)
            edge = fromEdge[next] ?? 0
          } else {
            behind.push(toX[next] ?? 0, toY[next] ?? 0)
            edge = toEdge[next] ?? 0
          }
          previous = next
        }
        const prefix: number[] = []
        for (let index = behind.length - 2; index >= 0; index -= 2) prefix.push(behind[index] ?? 0, behind[index + 1] ?? 0)
        paths.push({ closed: false, points: [...prefix, ...points] })
      }

      for (let segment = 0; segment < count; segment += 1) {
        for (const edge of [fromEdge[segment] ?? 0, toEdge[segment] ?? 0]) {
          first[edge] = NONE
          second[edge] = NONE
        }
      }

      return { level, paths }
    })
  }
}

export function traceContours(grid: Grid, levels: readonly number[]): Isoline[] {
  return createTracer(grid.columns, grid.rows)(grid.values, levels)
}
