import { describe, expect, it } from 'vitest'
import { UP, add, along, cross, dot, length, mix, normalize, scale, sub, vec } from './vec3.ts'

describe('vec3', () => {
  it('adds, subtracts and scales componentwise', () => {
    expect(add(vec(1, 2, 3), vec(4, 5, 6))).toEqual(vec(5, 7, 9))
    expect(sub(vec(4, 5, 6), vec(1, 2, 3))).toEqual(vec(3, 3, 3))
    expect(scale(vec(1, -2, 3), 2)).toEqual(vec(2, -4, 6))
  })

  it('gives a right handed cross product that is orthogonal to both inputs', () => {
    expect(cross(vec(1, 0, 0), vec(0, 1, 0))).toEqual(vec(0, 0, 1))
    const a = vec(0.3, -1.2, 2)
    const b = vec(1.1, 0.4, -0.6)
    const product = cross(a, b)
    expect(dot(product, a)).toBeCloseTo(0, 12)
    expect(dot(product, b)).toBeCloseTo(0, 12)
    expect(cross(UP, vec(1, 0, 0))).toEqual(vec(0, 1, 0))
  })

  it('normalizes to unit length and leaves the zero vector alone', () => {
    expect(length(normalize(vec(3, -4, 12)))).toBeCloseTo(1, 12)
    expect(normalize(vec(0, 0, 0))).toEqual(vec(0, 0, 0))
  })

  it('mixes and walks along a direction', () => {
    expect(mix(vec(0, 0, 0), vec(2, 4, 6), 0.5)).toEqual(vec(1, 2, 3))
    expect(along(vec(1, 1, 1), vec(0, 0, 1), 2.5)).toEqual(vec(1, 1, 3.5))
  })
})
