import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { stripStatusCallout } from './statusCallout.ts'

const ROOT = join(import.meta.dirname, '..', '..')

describe('stripStatusCallout', () => {
  it('drops the callout that follows the title and the lead line', () => {
    const page = '# Title\n\n**Lead line.**\n\n> **Status.** One line.\n\nFirst paragraph.\n\n## Section\n'
    expect(stripStatusCallout(page)).toBe('# Title\n\n**Lead line.**\n\nFirst paragraph.\n\n## Section\n')
  })

  it('drops a callout that spans several lines', () => {
    const page = '# Title\n\n**Lead line.**\n\n> First line\n> second line\n\nFirst paragraph.\n'
    expect(stripStatusCallout(page)).toBe('# Title\n\n**Lead line.**\n\nFirst paragraph.\n')
  })

  it('keeps the title and the lead line when there is no callout', () => {
    const page = '# Title\n\n**Lead line.**\n\nFirst paragraph.\n'
    expect(stripStatusCallout(page)).toBe(page)
  })

  it('keeps a quote that comes after the first paragraph', () => {
    const page = '# Title\n\n**Lead line.**\n\nFirst paragraph.\n\n> A later note.\n'
    expect(stripStatusCallout(page)).toBe(page)
  })

  it('leaves a page that has no lead line unchanged', () => {
    const page = '# Title\n\n> A quote.\n\nFirst paragraph.\n'
    expect(stripStatusCallout(page)).toBe(page)
  })

  it.each([
    ['English', 'content/README.md'],
    ['Portuguese', 'translations/pt/README.md'],
    ['Spanish', 'translations/es/README.md'],
  ])('keeps the %s title and lead line and starts the body at its first paragraph', (_language, file) => {
    const lines = stripStatusCallout(readFileSync(join(ROOT, file), 'utf8'))
      .split('\n')
      .filter((line) => line !== '')
    expect(lines[0]).toMatch(/^# Sysora/)
    expect(lines[1]).toMatch(/^\*\*.+\*\*$/)
    expect(lines[2]).toMatch(/^(O )?Sysora /)
  })
})
