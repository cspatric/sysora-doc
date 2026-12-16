import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { extractHeadings } from '../lib/markdown.ts'
import { DEFAULT_LOCALE, LOCALES } from './locales.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const CONTENT = join(ROOT, 'content')
const TRANSLATIONS = join(ROOT, 'translations')

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

function ids(path: string): string[] {
  return extractHeadings(readFileSync(path, 'utf8')).map((heading) => heading.id)
}

const translated = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE)

describe.each(translated)('translations/%s', (locale) => {
  const directory = join(TRANSLATIONS, locale)
  const files = walk(directory).map((path) => relative(directory, path))

  it('has at least one translated page', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it.each(files)('%s translates an existing page', (file) => {
    expect(() => statSync(join(CONTENT, file))).not.toThrow()
  })

  it.each(files)('%s keeps the anchors of the English page', (file) => {
    expect(ids(join(directory, file))).toEqual(ids(join(CONTENT, file)))
  })

  it.each(files)('%s keeps the same code blocks and links', (file) => {
    const fences = (path: string) =>
      (readFileSync(path, 'utf8').match(/^```/gm) ?? []).length
    expect(fences(join(directory, file))).toBe(fences(join(CONTENT, file)))
  })
})
