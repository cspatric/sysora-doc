import { describe, expect, it } from 'vitest'
import { CORNER_COUNT, EDGES, FACES, cornerOf, cubeCorners, tone, visibleFaces } from './cube.ts'
import { dot, length, sub, vec } from './vec3.ts'

const centre = vec(1, -2, 3)

describe('cubeCorners', () => {
  it('gives eight distinct corners, all at the same distance from the centre', () => {
    const corners = cubeCorners(centre, 0.5)
    expect(corners).toHaveLength(CORNER_COUNT)
    expect(new Set(corners.map((corner) => `${corner.x},${corner.y},${corner.z}`)).size).toBe(CORNER_COUNT)
    for (const corner of corners) expect(length(sub(corner, centre))).toBeCloseTo(Math.sqrt(3) * 0.5, 9)
  })

  it('reads the index as one bit for each axis', () => {
    expect(cornerOf(centre, 1, 0)).toEqual(vec(0, -3, 2))
    expect(cornerOf(centre, 1, 1)).toEqual(vec(2, -3, 2))
    expect(cornerOf(centre, 1, 2)).toEqual(vec(0, -1, 2))
    expect(cornerOf(centre, 1, 4)).toEqual(vec(0, -3, 4))
    expect(cornerOf(centre, 1, 7)).toEqual(vec(2, -1, 4))
  })
})

describe('EDGES', () => {
  it('joins corners that differ along exactly one axis, and uses each corner three times', () => {
    expect(EDGES).toHaveLength(12)
    const corners = cubeCorners(centre, 1)
    const uses = new Array<number>(CORNER_COUNT).fill(0)
    for (const [from, to] of EDGES) {
      const a = corners[from]
      const b = corners[to]
      if (!a || !b) throw new Error('edge outside the cube')
      expect(length(sub(a, b))).toBeCloseTo(2, 9)
      uses[from] = (uses[from] ?? 0) + 1
      uses[to] = (uses[to] ?? 0) + 1
    }
    expect(uses.every((count) => count === 3)).toBe(true)
  })
})

describe('FACES', () => {
  it('has six outward unit normals along the axes, one for each direction', () => {
    expect(FACES).toHaveLength(6)
    const keys = FACES.map((face) => `${face.normal.x},${face.normal.y},${face.normal.z}`)
    expect(new Set(keys).size).toBe(6)
    for (const face of FACES) expect(length(face.normal)).toBe(1)
  })

  it('puts the four corners of each face on the plane its normal points away from', () => {
    const corners = cubeCorners(centre, 0.7)
    for (const face of FACES) {
      for (const index of face.corners) {
        const corner = corners[index]
        if (!corner) throw new Error('face outside the cube')
        expect(dot(face.normal, sub(corner, centre))).toBeCloseTo(0.7, 9)
      }
    }
  })

  it('walks each face along its edges, never across a diagonal', () => {
    const joined = new Set(EDGES.map(([from, to]) => `${Math.min(from, to)}-${Math.max(from, to)}`))
    for (const face of FACES) {
      face.corners.forEach((corner, at) => {
        const next = face.corners[(at + 1) % 4] ?? corner
        expect(joined.has(`${Math.min(corner, next)}-${Math.max(corner, next)}`)).toBe(true)
      })
    }
  })
})

describe('visibleFaces', () => {
  it('shows three faces from a corner of the view', () => {
    expect(visibleFaces(centre, 0.5, vec(10, -12, 9))).toHaveLength(3)
  })

  it('shows one face from straight on and none from inside', () => {
    expect(visibleFaces(centre, 0.5, vec(1, -2, 30))).toHaveLength(1)
    expect(visibleFaces(centre, 0.5, centre)).toHaveLength(0)
  })

  it('only keeps the faces that look toward the eye', () => {
    const eye = vec(-8, 5, 7)
    for (const face of visibleFaces(centre, 0.5, eye)) expect(dot(face.normal, sub(eye, centre))).toBeGreaterThan(0.5)
  })
})

describe('tone', () => {
  it('stays between a dark and a full face and lights the top most', () => {
    const tones = FACES.map((face) => tone(face.normal))
    for (const value of tones) {
      expect(value).toBeGreaterThanOrEqual(0.4)
      expect(value).toBeLessThanOrEqual(1)
    }
    expect(Math.max(...tones)).toBe(tone(vec(0, 0, 1)))
  })

  it('gives the sides that face the light a different tone than the ones that turn away', () => {
    expect(tone(vec(-1, 0, 0))).toBeGreaterThan(tone(vec(1, 0, 0)))
    expect(tone(vec(0, -1, 0))).toBeGreaterThan(tone(vec(0, 1, 0)))
  })
})
