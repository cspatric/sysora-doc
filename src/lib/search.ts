import MiniSearch from 'minisearch'
import { sectionize } from './markdown.ts'

export interface SearchSource {
  path: string
  title: string
  markdown: string
}

export interface SearchRecord {
  id: string
  path: string
  page: string
  heading: string
  anchor: string
  text: string
}

export interface SearchHit extends SearchRecord {
  terms: string[]
}

export interface Fragment {
  text: string
  hit: boolean
}

export type SearchIndex = MiniSearch<SearchRecord>

export function buildRecords(sources: SearchSource[]): SearchRecord[] {
  const records: SearchRecord[] = []
  for (const source of sources) {
    for (const section of sectionize(source.markdown)) {
      records.push({
        id: String(records.length),
        path: source.path,
        page: source.title,
        heading: section.heading || source.title,
        anchor: section.anchor,
        text: section.text,
      })
    }
  }
  return records
}

export function createIndex(records: SearchRecord[]): SearchIndex {
  const index = new MiniSearch<SearchRecord>({
    fields: ['page', 'heading', 'text'],
    storeFields: ['path', 'page', 'heading', 'anchor', 'text'],
    idField: 'id',
    searchOptions: {
      boost: { heading: 3, page: 2 },
      prefix: true,
      fuzzy: 0.15,
    },
  })
  index.addAll(records)
  return index
}

export function runSearch(index: SearchIndex, query: string, limit = 12): SearchHit[] {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  let results = index.search(trimmed, { combineWith: 'AND' })
  if (results.length === 0) results = index.search(trimmed, { combineWith: 'OR' })

  return results.slice(0, limit).map((result) => ({
    id: String(result.id),
    path: String(result['path']),
    page: String(result['page']),
    heading: String(result['heading']),
    anchor: String(result['anchor']),
    text: String(result['text']),
    terms: result.terms,
  }))
}

function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function excerpt(text: string, terms: string[], length = 150): Fragment[] {
  const lower = text.toLowerCase()
  let first = -1
  for (const term of terms) {
    const at = lower.indexOf(term.toLowerCase())
    if (at !== -1 && (first === -1 || at < first)) first = at
  }

  const start = first === -1 ? 0 : Math.max(0, first - 40)
  const end = Math.min(text.length, start + length)
  const slice = text.slice(start, end)

  const fragments: Fragment[] = []
  if (start > 0) fragments.push({ text: '…', hit: false })

  const usable = terms.filter((term) => term.length > 0).sort((a, b) => b.length - a.length)
  if (usable.length === 0) {
    fragments.push({ text: slice, hit: false })
  } else {
    const pattern = new RegExp(`(${usable.map(escapePattern).join('|')})`, 'gi')
    for (const part of slice.split(pattern)) {
      if (part === '') continue
      fragments.push({ text: part, hit: usable.some((term) => term.toLowerCase() === part.toLowerCase()) })
    }
  }

  if (end < text.length) fragments.push({ text: '…', hit: false })
  return fragments
}
