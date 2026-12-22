import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LOCALES } from '../i18n/locales.ts'
import { DEFAULT_SITE_URL, OPEN_GRAPH_LOCALES, SOCIAL_IMAGE, normalizeSiteUrl } from './seo.ts'

const PUBLIC = join(import.meta.dirname, '..', '..', 'public')
const PREVIEW_BUDGET = 300 * 1024

describe('normalizeSiteUrl', () => {
  it.each([undefined, '', '   '])('falls back to the default for %j', (value) => {
    expect(normalizeSiteUrl(value)).toBe(DEFAULT_SITE_URL)
  })

  it.each([
    ['https://sysora.lat', 'https://sysora.lat/'],
    ['https://sysora.lat/', 'https://sysora.lat/'],
    ['  https://example.com/docs  ', 'https://example.com/docs/'],
    ['http://localhost:5173', 'http://localhost:5173/'],
    ['https://example.com/a/?x=1#top', 'https://example.com/a/'],
  ])('turns %j into %j', (value, expected) => {
    expect(normalizeSiteUrl(value)).toBe(expected)
  })

  it('refuses what is not a URL', () => {
    expect(() => normalizeSiteUrl('sysora.lat')).toThrow('VITE_SITE_URL is not a URL')
  })

  it.each(['ftp://example.com', 'file:///srv/site', 'javascript:alert(1)'])('refuses %s', (value) => {
    expect(() => normalizeSiteUrl(value)).toThrow('https:// or http://')
  })
})

describe('Open Graph locales', () => {
  it('has one per language of the site', () => {
    expect(Object.keys(OPEN_GRAPH_LOCALES).sort()).toEqual([...LOCALES].sort())
    expect(new Set(Object.values(OPEN_GRAPH_LOCALES)).size).toBe(LOCALES.length)
    for (const value of Object.values(OPEN_GRAPH_LOCALES)) expect(value).toMatch(/^[a-z]{2}_[A-Z]{2}$/)
  })
})

describe('the social image', () => {
  const path = join(PUBLIC, SOCIAL_IMAGE.path)
  const header = readFileSync(path).subarray(0, 24)

  it('is a PNG of the declared size', () => {
    expect(header.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(header.subarray(12, 16).toString('ascii')).toBe('IHDR')
    expect(header.readUInt32BE(16)).toBe(SOCIAL_IMAGE.width)
    expect(header.readUInt32BE(20)).toBe(SOCIAL_IMAGE.height)
  })

  it('has the 2 to 1 ratio that large previews expect', () => {
    expect(SOCIAL_IMAGE.width / SOCIAL_IMAGE.height).toBe(2)
  })

  it('is small enough for the apps that refuse a heavy preview', () => {
    expect(statSync(path).size).toBeLessThan(PREVIEW_BUDGET)
  })
})
