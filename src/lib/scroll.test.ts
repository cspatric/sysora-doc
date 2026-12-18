import { describe, expect, it } from 'vitest'
import { restoredScroll, scrollRestore } from './scroll.ts'

describe('scrollRestore', () => {
  it('keeps a whole offset as it is', () => {
    expect(scrollRestore(900)).toEqual({ restoreScroll: 900 })
  })

  it('rounds a fractional offset', () => {
    expect(scrollRestore(412.6)).toEqual({ restoreScroll: 413 })
  })

  it('never stores a negative offset', () => {
    expect(scrollRestore(-30)).toEqual({ restoreScroll: 0 })
  })
})

describe('restoredScroll', () => {
  it('reads back what scrollRestore wrote', () => {
    expect(restoredScroll(scrollRestore(1280))).toBe(1280)
  })

  it('accepts the top of the page', () => {
    expect(restoredScroll({ restoreScroll: 0 })).toBe(0)
  })

  it.each([
    ['no state', null],
    ['an undefined state', undefined],
    ['a string', 'restoreScroll'],
    ['a number', 120],
    ['an array', [120]],
    ['an object without the key', { other: 120 }],
    ['a string offset', { restoreScroll: '120' }],
    ['a negative offset', { restoreScroll: -1 }],
    ['not a number', { restoreScroll: Number.NaN }],
    ['an infinite offset', { restoreScroll: Number.POSITIVE_INFINITY }],
  ])('ignores %s', (_name, state) => {
    expect(restoredScroll(state)).toBeNull()
  })
})
