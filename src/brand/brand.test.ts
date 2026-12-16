import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { brandFiles } from './assets'
import { mark } from './mark'
import { wordmark } from './wordmark'

const publicDirectory = new URL('../../public/', import.meta.url)
const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')

describe('generated brand files', () => {
  it.each(Object.entries(brandFiles()))('public/%s matches the generator output', (name, content) => {
    expect(readFileSync(new URL(name, publicDirectory), 'utf8')).toBe(content)
  })

  it('serves every asset that index.html links to', () => {
    const hrefs = [...indexHtml.matchAll(/<link[^>]*\shref="\/([^"]+)"/g)].map((match) => match[1] ?? '')
    expect(hrefs.length).toBeGreaterThan(0)
    for (const href of hrefs) expect(() => readFileSync(new URL(href, publicDirectory))).not.toThrow()
  })
})

describe('mark geometry', () => {
  it('draws eight legs of two segments each', () => {
    expect(mark.legs.startsWith('M')).toBe(true)
    expect(mark.legs.match(/M/g)).toHaveLength(8)
    expect(mark.legs.match(/L/g)).toHaveLength(16)
  })

  it('mirrors the legs around the vertical axis', () => {
    const points = [...mark.legs.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((match) => [Number(match[1]), Number(match[2])] as const)
    expect(points).toHaveLength(24)
    for (const [x, y] of points) {
      const twin = points.some(([otherX, otherY]) => Math.abs(otherX - (mark.size - x)) < 0.02 && Math.abs(otherY - y) < 0.02)
      expect(twin).toBe(true)
    }
  })

  it('keeps the legs thicker than a hairline and the body on the axis', () => {
    expect(mark.strokeWidth).toBeGreaterThan(1)
    expect(mark.head.cx).toBe(mark.size / 2)
    expect(mark.abdomen.cx).toBe(mark.size / 2)
  })

  it('stays inside the canvas and is centred on it', () => {
    const { x, y, width, height } = mark.bounds
    expect(x).toBeGreaterThan(0)
    expect(y).toBeGreaterThan(0)
    expect(x + width).toBeLessThan(mark.size)
    expect(y + height).toBeLessThan(mark.size)
    expect(x + width / 2).toBeCloseTo(mark.size / 2, 1)
    expect(y + height / 2).toBeCloseTo(mark.size / 2, 1)
  })

  it('keeps the head dot within the bounds', () => {
    const { cx, cy, r } = mark.head
    const { x, y, width, height } = mark.bounds
    expect(cx - r).toBeGreaterThanOrEqual(x - 0.01)
    expect(cx + r).toBeLessThanOrEqual(x + width + 0.01)
    expect(cy - r).toBeGreaterThanOrEqual(y - 0.01)
    expect(cy + r).toBeLessThanOrEqual(y + height + 0.01)
  })
})

describe('wordmark', () => {
  it('has outline data and sane metrics', () => {
    expect(wordmark.path.startsWith('M')).toBe(true)
    expect(wordmark.bounds.x2).toBeGreaterThan(wordmark.bounds.x1)
    expect(wordmark.bounds.y1).toBeLessThan(0)
    expect(wordmark.xHeight).toBeGreaterThan(0)
  })
})
