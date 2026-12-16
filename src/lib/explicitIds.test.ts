import type { Element, Root } from 'hast'
import { describe, expect, it } from 'vitest'
import { rehypeExplicitIds } from './explicitIds'
import { extractHeadings, sectionize, sliceSection } from './markdown'

function heading(tagName: string, ...children: Element['children']): Element {
  return { type: 'element', tagName, properties: {}, children }
}

describe('rehypeExplicitIds', () => {
  it('moves a trailing {#id} marker into the heading id', () => {
    const h2 = heading('h2', { type: 'text', value: 'Início rápido {#quick-start}' })
    const tree: Root = { type: 'root', children: [h2] }
    rehypeExplicitIds()(tree)
    expect(h2.properties.id).toBe('quick-start')
    expect(h2.children[0]).toMatchObject({ value: 'Início rápido' })
  })

  it('works when the heading ends with inline code', () => {
    const code: Element = { type: 'element', tagName: 'code', properties: {}, children: [{ type: 'text', value: 'agent' }] }
    const h2 = heading('h2', code, { type: 'text', value: ' {#agent}' })
    rehypeExplicitIds()({ type: 'root', children: [h2] })
    expect(h2.properties.id).toBe('agent')
  })

  it('leaves headings without a marker alone', () => {
    const h3 = heading('h3', { type: 'text', value: 'Plain' })
    rehypeExplicitIds()({ type: 'root', children: [h3] })
    expect(h3.properties.id).toBeUndefined()
  })
})

const translated = ['# Título {#title}', '', '## Início rápido {#quick-start}', '', 'Texto com busca.', '', '### Detalhe {#detail}', '', '## Outro', '', 'Fim.'].join('\n')

describe('explicit ids in markdown scanning', () => {
  it('uses the explicit id and strips the marker from the text', () => {
    expect(extractHeadings(translated)).toEqual([
      { level: 1, text: 'Título', id: 'title' },
      { level: 2, text: 'Início rápido', id: 'quick-start' },
      { level: 3, text: 'Detalhe', id: 'detail' },
      { level: 2, text: 'Outro', id: 'outro' },
    ])
  })

  it('slices a section by its explicit id', () => {
    expect(sliceSection(translated, 'quick-start')).toContain('### Detalhe')
    expect(sliceSection(translated, 'inicio-rapido')).toBeNull()
  })

  it('anchors search sections on explicit ids', () => {
    expect(sectionize(translated).map((section) => section.anchor)).toEqual(['title', 'quick-start', 'detail', 'outro'])
  })
})
