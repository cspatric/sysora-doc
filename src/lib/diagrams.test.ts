import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MESSAGES } from '../i18n/messages'
import { LOCALES, type Locale } from '../i18n/locales'
import { redesignDiagram, type DiagramTitles } from './diagrams'

function blocksOf(locale: Locale): string[] {
  const path = locale === 'en' ? 'content/docs/architecture.md' : `translations/${locale}/docs/architecture.md`
  const markdown = readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  return [...markdown.matchAll(/```mermaid\n([\s\S]*?)```/g)].map((match) => match[1] ?? '')
}

function titlesOf(locale: Locale): DiagramTitles {
  const { diagramPlanes, diagramRound } = MESSAGES[locale]
  return { planes: diagramPlanes, round: diagramRound }
}

const OVERVIEW = 0
const ROUND = 1
const DEPLOYMENT = 2
const INSIDE_AGENT = 3
const SEQUENCE = 4
const FAILURE = 5

describe.each(LOCALES)('architecture diagrams in %s', (locale) => {
  const blocks = blocksOf(locale)
  const titles = titlesOf(locale)
  const redesign = (index: number, theme: 'light' | 'dark' = 'dark') => redesignDiagram(blocks[index] ?? '', titles, theme)

  it('finds the six diagrams of the page', () => {
    expect(blocks).toHaveLength(6)
  })

  it('lays the overview out as three horizontal planes joined by their handoffs', () => {
    const chart = redesign(OVERVIEW)
    expect(chart).not.toBeNull()
    expect(chart).toContain('flowchart TB')
    expect(chart?.match(/direction LR/g)).toHaveLength(3)
    for (const title of titles.planes) expect(chart).toContain(`["${title}"]`)
    expect(chart).toMatch(/HOST -->\|"[^"]+"\| MIND/)
    expect(chart).toMatch(/MIND -->\|"[^"]+"\| ACT/)
    for (const id of ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M']) expect(chart).toContain(`${id}("`)
  })

  it('keeps every label of the overview', () => {
    const source = blocks[OVERVIEW] ?? ''
    const chart = redesign(OVERVIEW) ?? ''
    for (const match of source.matchAll(/\b[A-M]\[([^\]]+)\]/g)) expect(chart).toContain(match[1])
  })

  it('lays the agent round out as four bands that loop back to the first', () => {
    const chart = redesign(ROUND)
    expect(chart).not.toBeNull()
    expect(chart?.match(/direction LR/g)).toHaveLength(4)
    expect(chart).toContain('S1 --> S2')
    expect(chart).toMatch(/S4 -\.->\|"[^"]+"\| S1/)
    expect(chart).toContain('NEXT{"')
    for (const id of ['WAKE', 'COLLECT', 'VITALS', 'INGEST', 'TH', 'FO', 'AN', 'SH', 'MO', 'CU', 'OUTS', 'INC', 'REC', 'PUB', 'EVICT', 'STAT', 'NEXT', 'STOP']) {
      expect(chart).toMatch(new RegExp(`\\b${id}[({]"`))
    }
  })

  it('keeps the labels of the round without their line breaks', () => {
    const chart = redesign(ROUND) ?? ''
    expect(chart).not.toMatch(/<br/i)
    expect(chart).toContain(titles.round[0])
  })

  it('turns the failure behavior sideways without touching its content', () => {
    const chart = redesign(FAILURE) ?? ''
    expect(chart).toContain('flowchart LR')
    expect(chart).not.toContain('flowchart TD')
    expect(chart).toContain((blocks[FAILURE] ?? '').split('\n').slice(1).join('\n').trim().slice(0, 40))
  })

  it('leaves the other diagrams as they are', () => {
    for (const index of [DEPLOYMENT, INSIDE_AGENT, SEQUENCE]) expect(redesign(index)).toBeNull()
  })

  it('tints the host plane for each theme', () => {
    expect(redesign(OVERVIEW, 'dark')).toContain('fill:#17452b')
    expect(redesign(OVERVIEW, 'light')).toContain('fill:#c4ebd1')
  })
})

describe('translated labels', () => {
  it('come from the page that is shown, not from the english source', () => {
    const english = redesignDiagram(blocksOf('en')[OVERVIEW] ?? '', titlesOf('en'), 'dark') ?? ''
    const portuguese = redesignDiagram(blocksOf('pt')[OVERVIEW] ?? '', titlesOf('pt'), 'dark') ?? ''
    expect(english).toContain('Structured incident')
    expect(portuguese).not.toContain('Structured incident')
    expect(portuguese).not.toBe(english)
  })
})

describe('diagrams that change upstream', () => {
  const titles = titlesOf('en')
  const overview = blocksOf('en')[OVERVIEW] ?? ''

  it('fall back to the original when a node is added', () => {
    expect(redesignDiagram(`${overview}  M --> N[Something new]\n`, titles, 'dark')).toBeNull()
  })

  it('fall back to the original when an arrow is removed', () => {
    const trimmed = overview
      .split('\n')
      .filter((line) => !line.includes('C[Normalization'))
      .join('\n')
    expect(redesignDiagram(trimmed, titles, 'dark')).toBeNull()
  })

  it('ignore charts that are not known', () => {
    expect(redesignDiagram('flowchart TD\n  A --> B\n', titles, 'dark')).toBeNull()
    expect(redesignDiagram('', titles, 'dark')).toBeNull()
  })
})
