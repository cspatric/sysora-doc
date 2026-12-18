import { describe, expect, it } from 'vitest'
import manifest from '../../content/manifest.json'
import { createNavigation, isHidden, routeFor } from './navigation'

describe('routeFor', () => {
  it.each([
    ['README.md', '/'],
    ['docs/README.md', '/documentation'],
    ['SECURITY.md', '/security-policy'],
    ['CHANGELOG.md', '/changelog'],
    ['docs/cli.md', '/cli'],
    ['crates/prompt/README.md', '/crates/prompt'],
    ['ml/README.md', '/crates/ml'],
    ['models/sysora-trained/README.md', '/models/sysora-trained'],
    ['packages/npm/README.md', '/packages/npm'],
    ['packages/npm/sysora/README.md', '/packages/sysora'],
  ])('maps %s to %s', (source, route) => {
    expect(routeFor(source)).toBe(route)
  })
})

describe('navigation over the synced manifest', () => {
  const navigation = createNavigation(manifest.pages)
  const sources = manifest.pages.map((page) => page.source).filter((source) => !isHidden(source))

  it('lists every visible synced page exactly once', () => {
    expect(navigation.pages.map((page) => page.source).sort()).toEqual([...sources].sort())
  })

  it('leaves the decision records out of the site', () => {
    expect(manifest.pages.some((page) => page.source.startsWith('docs/adr/'))).toBe(true)
    expect(navigation.pages.some((page) => page.source.startsWith('docs/adr/'))).toBe(false)
    expect(navigation.sections.some((section) => section.title === 'Decisions')).toBe(false)
    expect(navigation.findPage('/adr')).toBeUndefined()
  })

  it('places every page in a curated section', () => {
    const unplaced = navigation.sections.find((section) => section.title === 'More')
    expect(unplaced?.items.map((item) => item.source) ?? []).toEqual([])
  })

  it('gives every page its own route', () => {
    const routes = navigation.pages.map((page) => page.path)
    expect(new Set(routes).size).toBe(routes.length)
  })

  it('resolves each route back to its page, ignoring case and a trailing slash', () => {
    for (const page of navigation.pages) {
      expect(navigation.findPage(page.path)?.source).toBe(page.source)
      expect(navigation.findPage(page.path.toUpperCase())?.source).toBe(page.source)
      if (page.path !== '/') expect(navigation.findPage(`${page.path}/`)?.source).toBe(page.source)
    }
  })

  it('has neighbours that chain through the whole reading order', () => {
    const first = navigation.pages[0]
    const last = navigation.pages[navigation.pages.length - 1]
    expect(first && navigation.neighbours(first).previous).toBeNull()
    expect(last && navigation.neighbours(last).next).toBeNull()
    const walked: string[] = []
    for (let page = first; page; page = navigation.neighbours(page).next ?? undefined) walked.push(page.source)
    expect(walked).toEqual(navigation.pages.map((page) => page.source))
  })

  it('links the trained model pack from the concepts section', () => {
    const concepts = navigation.sections.find((section) => section.title === 'Concepts')
    expect(concepts?.items.map((item) => item.source)).toContain('models/sysora-trained/README.md')
  })
})

describe('hidden pages', () => {
  it.each([
    ['docs/adr/README.md', true],
    ['docs/adr/0004-host-model-memory-budget.md', true],
    ['docs/adr/template.md', true],
    ['docs/architecture.md', false],
    ['README.md', false],
  ])('%s is hidden: %s', (source, hidden) => {
    expect(isHidden(source)).toBe(hidden)
  })

  it('keeps them out of every section, including More', () => {
    const navigation = createNavigation([
      { source: 'README.md', title: 'Sysora' },
      { source: 'docs/adr/README.md', title: 'Decision records' },
      { source: 'docs/adr/0001-record-decisions.md', title: 'Record decisions' },
    ])
    expect(navigation.sections.map((section) => section.title)).toEqual(['Introduction'])
    expect(navigation.pageBySource.has('docs/adr/0001-record-decisions.md')).toBe(false)
    expect(navigation.routesBySource.has('docs/adr/README.md')).toBe(false)
  })
})

describe('navigation with unknown pages', () => {
  it('collects pages without a curated slot under More', () => {
    const navigation = createNavigation([
      { source: 'README.md', title: 'Sysora' },
      { source: 'docs/new-topic.md', title: 'New topic' },
    ])
    const more = navigation.sections.find((section) => section.title === 'More')
    expect(more?.items.map((item) => item.path)).toEqual(['/new-topic'])
  })

  it('drops curated entries that the manifest does not contain', () => {
    const navigation = createNavigation([{ source: 'README.md', title: 'Sysora' }])
    expect(navigation.sections.map((section) => section.title)).toEqual(['Introduction'])
  })
})
