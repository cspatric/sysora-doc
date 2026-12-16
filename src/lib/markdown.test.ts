import { describe, expect, it } from 'vitest'
import { extractHeadings, leadingQuote, plainInline, sectionize, slugOf, sliceSection } from './markdown'

const sample = [
  '# Title',
  '',
  'Intro with `code` and [a link](x.md).',
  '',
  '## First part',
  '',
  '```console',
  '$ sysora run',
  '# not a heading',
  '```',
  '',
  '```mermaid',
  'flowchart TD',
  '  A --> B',
  '```',
  '',
  '### Detail',
  '',
  '| Name | Role |',
  '|---|---|',
  '| `agent` | Runs the loop |',
  '',
  '## First part',
  '',
  'Repeated heading.',
].join('\n')

describe('plainInline', () => {
  it('drops inline markup', () => {
    expect(plainInline('**Bold** `code` [text](url)')).toBe('Bold code text')
  })
})

describe('extractHeadings', () => {
  it('ignores fenced code and slugs duplicates like GitHub', () => {
    const headings = extractHeadings(sample, 2, 3)
    expect(headings.map((heading) => heading.id)).toEqual(['first-part', 'detail', 'first-part-1'])
  })
})

describe('sliceSection', () => {
  it('returns a heading with its subsections up to the next sibling', () => {
    const section = sliceSection(sample, 'first-part')
    expect(section?.startsWith('## First part')).toBe(true)
    expect(section).toContain('### Detail')
    expect(section).toContain('# not a heading')
    expect(section).not.toContain('Repeated heading.')
  })

  it('reaches the duplicate heading by its suffixed anchor', () => {
    expect(sliceSection(sample, 'first-part-1')).toBe('## First part\n\nRepeated heading.')
  })

  it('returns null for an unknown anchor', () => {
    expect(sliceSection(sample, 'missing')).toBeNull()
  })
})

describe('slugOf', () => {
  it('slugs a heading the way the site does', () => {
    expect(slugOf('Quick start')).toBe('quick-start')
    expect(slugOf('`collectors.filesystem`')).toBe('collectorsfilesystem')
  })
})

describe('leadingQuote', () => {
  it('returns the first blockquote of a document', () => {
    expect(leadingQuote('# T\n\n> **Status:** draft.\n> More.\n\nBody\n\n> Later')).toBe('**Status:** draft.\nMore.')
  })

  it('returns null without one', () => {
    expect(leadingQuote('# T\n\nBody')).toBeNull()
  })
})

describe('sectionize', () => {
  const sections = sectionize(sample)

  it('splits on headings up to level three', () => {
    expect(sections.map((section) => section.heading)).toEqual(['Title', 'First part', 'Detail', 'First part'])
    expect(sections.map((section) => section.anchor)).toEqual(['title', 'first-part', 'detail', 'first-part-1'])
  })

  it('keeps code text but drops diagrams', () => {
    const first = sections[1]
    expect(first?.text).toContain('$ sysora run')
    expect(sections.some((section) => section.text.includes('flowchart'))).toBe(false)
  })

  it('flattens tables into words', () => {
    expect(sections[2]?.text).toBe('Name Role agent Runs the loop')
  })
})
