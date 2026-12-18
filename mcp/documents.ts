import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createNavigation, type NavItem, type Navigation, type PageEntry } from '../src/content/navigation.ts'
import { sliceSection, slugOf } from '../src/lib/markdown.ts'
import { buildRecords, createIndex, excerpt, runSearch, type SearchIndex } from '../src/lib/search.ts'

export interface Manifest {
  version: string
  license: string
  repository: string
  commit: string
  branch: string
  pages: PageEntry[]
}

export interface DocumentHit {
  source: string
  title: string
  heading: string
  anchor: string
  snippet: string
}

export const DEFAULT_CONTENT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'content')

export class DocumentStore {
  readonly manifest: Manifest
  readonly navigation: Navigation
  private readonly contentRoot: string
  private readonly cache = new Map<string, string>()
  private index: SearchIndex | null = null
  private readonly sourceByRoute = new Map<string, string>()

  constructor(contentRoot: string = process.env['SYSORA_DOCS_CONTENT'] ?? DEFAULT_CONTENT_ROOT) {
    this.contentRoot = contentRoot
    this.manifest = JSON.parse(readFileSync(join(contentRoot, 'manifest.json'), 'utf8')) as Manifest
    this.navigation = createNavigation(this.manifest.pages)
    for (const page of this.navigation.pages) this.sourceByRoute.set(page.path, page.source)
  }

  get pages(): NavItem[] {
    return this.navigation.pages
  }

  read(source: string): string {
    if (!this.navigation.pageBySource.has(source)) throw new Error(`Unknown document: ${source}`)
    const cached = this.cache.get(source)
    if (cached !== undefined) return cached
    const text = readFileSync(join(this.contentRoot, source), 'utf8')
    this.cache.set(source, text)
    return text
  }

  find(reference: string): NavItem | undefined {
    const wanted = reference.trim().replace(/^\.\//, '')
    if (wanted === '') return undefined

    const bySource = this.navigation.pageBySource.get(wanted)
    if (bySource) return bySource

    const route = wanted.startsWith('/') ? wanted : `/${wanted.replace(/\.md$/i, '')}`
    const byRoute = this.navigation.findPage(route)
    if (byRoute) return byRoute

    const legacy = this.navigation.legacyPath(route)
    if (legacy) return this.navigation.findPage(legacy)

    const lowered = wanted.toLowerCase()
    return this.pages.find(
      (page) =>
        page.title.toLowerCase() === lowered ||
        page.label.toLowerCase() === lowered ||
        page.source.toLowerCase() === lowered ||
        page.path.toLowerCase().endsWith(`/${lowered.replace(/\.md$/, '')}`),
    )
  }

  section(source: string, name: string): string | null {
    return sliceSection(this.read(source), slugOf(name))
  }

  url(source: string, anchor?: string): string {
    const base = `${this.manifest.repository}/blob/${this.manifest.branch}/${source}`
    return anchor ? `${base}#${anchor}` : base
  }

  search(query: string, limit = 8): DocumentHit[] {
    const hits = runSearch(this.searchIndex(), query, limit)
    return hits.map((hit) => ({
      source: this.sourceByRoute.get(hit.path) ?? hit.path,
      title: hit.page,
      heading: hit.heading,
      anchor: hit.anchor,
      snippet: excerpt(hit.text, hit.terms, 240)
        .map((fragment) => fragment.text)
        .join(''),
    }))
  }

  private searchIndex(): SearchIndex {
    this.index ??= createIndex(
      buildRecords(this.pages.map((page) => ({ path: page.path, title: page.title, markdown: this.read(page.source) }))),
    )
    return this.index
  }
}
