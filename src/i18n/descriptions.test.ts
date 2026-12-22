import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DESCRIPTION_LIMIT } from '../config/seo.ts'
import { createNavigation, type PageEntry } from '../content/navigation.ts'
import { DESCRIPTIONS } from './descriptions.ts'
import { LOCALES } from './locales.ts'
import { MESSAGES } from './messages.ts'

const MINIMUM = 90

const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'content', 'manifest.json'), 'utf8')) as {
  pages: PageEntry[]
}
const routes = new Set(createNavigation(manifest.pages).pages.map((page) => page.path))

describe('written descriptions', () => {
  it('cover the same routes in every language', () => {
    const [first, ...others] = LOCALES.map((locale) => Object.keys(DESCRIPTIONS[locale]).sort())
    for (const other of others) expect(other).toEqual(first)
  })

  describe.each(LOCALES)('%s', (locale) => {
    const entries = Object.entries(DESCRIPTIONS[locale])

    it('has some', () => {
      expect(entries.length).toBeGreaterThan(0)
    })

    it.each(entries)('%s is the route of a page', (route) => {
      expect(routes.has(route)).toBe(true)
    })

    it.each(entries)('%s fits a search result', (_route, text) => {
      expect(text.length).toBeGreaterThanOrEqual(MINIMUM)
      expect(text.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT)
    })

    it.each(entries)('%s is one clean line of prose', (_route, text) => {
      expect(text).toBe(text.trim())
      expect(text).not.toMatch(/[`*_<>[\]]|\n|\s{2,}/)
      expect(text).toMatch(/[.]$/)
    })

    it('does not repeat itself or the lead of the site', () => {
      const texts = entries.map(([, text]) => text)
      expect(new Set(texts).size).toBe(texts.length)
      expect(texts).not.toContain(MESSAGES[locale].heroLead)
    })
  })
})
