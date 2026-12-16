import { describe, expect, it } from 'vitest'
import { contrast, luminance, parseColor, prefersDark, type Rgb } from './contrast.ts'

const DARK: Rgb = [23, 23, 23]
const LIGHT: Rgb = [250, 250, 250]

describe('parseColor', () => {
  it('reads the computed form of a color', () => {
    expect(parseColor('rgb(253, 236, 234)')).toEqual([253, 236, 234])
  })

  it('reads a color with an alpha channel and the space separated syntax', () => {
    expect(parseColor('rgba(1, 2, 3, 0.5)')).toEqual([1, 2, 3])
    expect(parseColor('rgb(1 2 3 / 50%)')).toEqual([1, 2, 3])
  })

  it('reads fractional channels and ignores surrounding space', () => {
    expect(parseColor('  rgb(10.5, 20, 30)  ')).toEqual([10.5, 20, 30])
  })

  it('reads the long and the short hexadecimal forms', () => {
    expect(parseColor('#fdecea')).toEqual([253, 236, 234])
    expect(parseColor('#FDECEA')).toEqual([253, 236, 234])
    expect(parseColor('#fa0')).toEqual([255, 170, 0])
  })

  it('refuses what is not a plain color', () => {
    expect(parseColor('none')).toBeNull()
    expect(parseColor('')).toBeNull()
    expect(parseColor('#fdec')).toBeNull()
    expect(parseColor('#gggggg')).toBeNull()
    expect(parseColor('oklch(0.9 0.02 20)')).toBeNull()
  })
})

describe('luminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(luminance([0, 0, 0])).toBe(0)
    expect(luminance([255, 255, 255])).toBeCloseTo(1, 12)
  })

  it('weighs green above red above blue', () => {
    expect(luminance([0, 255, 0])).toBeGreaterThan(luminance([255, 0, 0]))
    expect(luminance([255, 0, 0])).toBeGreaterThan(luminance([0, 0, 255]))
  })

  it('matches the reference value of a middle gray', () => {
    expect(luminance([128, 128, 128])).toBeCloseTo(0.2159, 4)
  })
})

describe('contrast', () => {
  it('is 21 between black and white and 1 between equal colors', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 10)
    expect(contrast([90, 120, 30], [90, 120, 30])).toBe(1)
  })

  it('does not depend on the order of the colors', () => {
    expect(contrast([10, 20, 30], [200, 210, 220])).toBe(contrast([200, 210, 220], [10, 20, 30]))
  })
})

describe('prefersDark', () => {
  it('picks the dark ink on a pastel fill and the light ink on a dark fill', () => {
    expect(prefersDark([253, 236, 234], DARK, LIGHT)).toBe(true)
    expect(prefersDark([230, 244, 234], DARK, LIGHT)).toBe(true)
    expect(prefersDark([230, 230, 230], DARK, LIGHT)).toBe(true)
    expect(prefersDark([48, 48, 48], DARK, LIGHT)).toBe(false)
    expect(prefersDark([35, 35, 35], DARK, LIGHT)).toBe(false)
  })

  it('flips at the gray where both inks read the same, which depends on the inks', () => {
    expect(prefersDark([118, 118, 118], [0, 0, 0], [255, 255, 255])).toBe(true)
    expect(prefersDark([117, 117, 117], [0, 0, 0], [255, 255, 255])).toBe(false)
    expect(prefersDark([118, 118, 118], DARK, LIGHT)).toBe(false)
    expect(prefersDark([124, 124, 124], DARK, LIGHT)).toBe(true)
  })

  it('always chooses the ink with the higher contrast', () => {
    for (let red = 0; red <= 255; red += 15) {
      for (let green = 0; green <= 255; green += 15) {
        for (let blue = 0; blue <= 255; blue += 15) {
          const fill: Rgb = [red, green, blue]
          const chosen = prefersDark(fill, DARK, LIGHT) ? DARK : LIGHT
          const other = chosen === DARK ? LIGHT : DARK
          expect(contrast(fill, chosen)).toBeGreaterThanOrEqual(contrast(fill, other))
        }
      }
    }
  })

  it('reaches the AA contrast on the fills the site uses', () => {
    const fills: Rgb[] = [
      [253, 236, 234],
      [230, 244, 234],
      [230, 230, 230],
      [48, 48, 48],
      [35, 35, 35],
    ]
    for (const fill of fills) {
      const ink = prefersDark(fill, DARK, LIGHT) ? DARK : LIGHT
      expect(contrast(fill, ink)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
