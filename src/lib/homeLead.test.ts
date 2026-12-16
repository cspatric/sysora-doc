import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { stripHomeLead } from './homeLead.ts'

const ROOT = join(import.meta.dirname, '..', '..')

describe('stripHomeLead', () => {
  it('drops the title, the lead line and the callout that follows them', () => {
    const page = '# Title\n\n**Lead line.**\n\n> **Status.** One line.\n\nFirst paragraph.\n\n## Section\n'
    expect(stripHomeLead(page)).toBe('First paragraph.\n\n## Section\n')
  })

  it('drops a callout that spans several lines', () => {
    const page = '# Title\n\n**Lead line.**\n\n> First line\n> second line\n\nFirst paragraph.\n'
    expect(stripHomeLead(page)).toBe('First paragraph.\n')
  })

  it('drops the title and the lead line when there is no callout', () => {
    expect(stripHomeLead('# Title\n\n**Lead line.**\n\nFirst paragraph.\n')).toBe('First paragraph.\n')
  })

  it('keeps a quote that comes after the first paragraph', () => {
    const page = '# Title\n\n**Lead line.**\n\nFirst paragraph.\n\n> A later note.\n'
    expect(stripHomeLead(page)).toBe('First paragraph.\n\n> A later note.\n')
  })

  it('leaves a page that has no lead line unchanged', () => {
    const page = '# Title\n\nFirst paragraph.\n'
    expect(stripHomeLead(page)).toBe(page)
  })

  it.each([
    ['English', 'content/README.md'],
    ['Portuguese', 'translations/pt/README.md'],
    ['Spanish', 'translations/es/README.md'],
  ])('starts the %s home page at its first paragraph', (_language, file) => {
    const text = stripHomeLead(readFileSync(join(ROOT, file), 'utf8'))
    expect(text.split('\n')[0]).toMatch(/^(O )?Sysora /)
  })
})
