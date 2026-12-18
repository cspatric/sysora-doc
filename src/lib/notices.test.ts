import type { Element, Root } from 'hast'
import { describe, expect, it } from 'vitest'
import { NOTICE_MIN_LENGTH, blocksOf, isCollapsible, rehypeIntroNotices } from './notices'

function element(tagName: string, ...children: Element['children']): Element {
  return { type: 'element', tagName, properties: {}, children }
}

function paragraph(text: string): Element {
  return element('p', { type: 'text', value: text })
}

describe('rehypeIntroNotices', () => {
  it('marks the quotes that come before the first section', () => {
    const intro = element('blockquote', paragraph('Status. Text.'))
    const later = element('blockquote', paragraph('A later note.'))
    const tree: Root = {
      type: 'root',
      children: [element('h1'), intro, paragraph('First.'), element('h2'), later],
    }
    rehypeIntroNotices()(tree)
    expect(intro.properties.dataNotice).toBe('intro')
    expect(later.properties.dataNotice).toBeUndefined()
  })

  it('marks nothing when a section opens the page', () => {
    const later = element('blockquote', paragraph('Note.'))
    rehypeIntroNotices()({ type: 'root', children: [element('h2'), later] })
    expect(later.properties.dataNotice).toBeUndefined()
  })

  it('leaves a quote nested in a list alone', () => {
    const nested = element('blockquote', paragraph('Nested.'))
    const list = element('ul', element('li', nested))
    rehypeIntroNotices()({ type: 'root', children: [list] })
    expect(nested.properties.dataNotice).toBeUndefined()
  })
})

describe('isCollapsible', () => {
  it('keeps a short single paragraph as it is', () => {
    expect(isCollapsible(element('blockquote', paragraph('Proposal. Short.')))).toBe(false)
  })

  it('collapses a long paragraph', () => {
    expect(isCollapsible(element('blockquote', paragraph('x'.repeat(NOTICE_MIN_LENGTH + 1))))).toBe(true)
  })

  it('collapses a quote with several blocks', () => {
    expect(isCollapsible(element('blockquote', paragraph('One.'), paragraph('Two.')))).toBe(true)
  })

  it('counts the text of nested elements', () => {
    const long = element('p', element('strong', { type: 'text', value: 'y'.repeat(NOTICE_MIN_LENGTH + 1) }))
    expect(isCollapsible(element('blockquote', long))).toBe(true)
  })
})

describe('blocksOf', () => {
  it('skips the line breaks between blocks', () => {
    const quote = element('blockquote', { type: 'text', value: '\n' }, paragraph('One.'), { type: 'text', value: '\n' }, paragraph('Two.'))
    expect(blocksOf(quote)).toHaveLength(2)
  })
})
