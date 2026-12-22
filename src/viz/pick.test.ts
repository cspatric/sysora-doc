import { describe, expect, it } from 'vitest'
import { nearest, type Candidate } from './pick.ts'

const candidates: Candidate[] = [
  { index: 0, at: { x: 100, y: 100 }, reach: 20 },
  { index: 1, at: { x: 130, y: 100 }, reach: 20 },
  { index: 2, at: { x: 300, y: 200 }, reach: 30 },
]

describe('nearest', () => {
  it('picks nothing without a pointer or with no candidates', () => {
    expect(nearest(candidates, null)).toBeNull()
    expect(nearest([], { x: 1, y: 1 })).toBeNull()
  })

  it('picks the candidate under the pointer', () => {
    expect(nearest(candidates, { x: 102, y: 98 })).toBe(0)
    expect(nearest(candidates, { x: 310, y: 215 })).toBe(2)
  })

  it('picks the closer of two candidates that both reach the pointer', () => {
    expect(nearest(candidates, { x: 112, y: 100 })).toBe(0)
    expect(nearest(candidates, { x: 118, y: 100 })).toBe(1)
  })

  it('ignores candidates that are out of reach', () => {
    expect(nearest(candidates, { x: 200, y: 100 })).toBeNull()
    expect(nearest(candidates, { x: 100, y: 125 })).toBeNull()
  })

  it('uses the reach of each candidate, not a shared one', () => {
    expect(nearest(candidates, { x: 300, y: 228 })).toBe(2)
    expect(nearest(candidates, { x: 100, y: 128 })).toBeNull()
  })

  it('keeps the first candidate on a tie', () => {
    expect(nearest(candidates, { x: 115, y: 100 })).toBe(0)
  })
})
