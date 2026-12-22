import GithubSlugger from 'github-slugger'

export interface Heading {
  level: number
  text: string
  id: string
}

export interface Section {
  level: number
  heading: string
  anchor: string
  text: string
}

type Line =
  | { kind: 'heading'; level: number; text: string; id: string | null }
  | { kind: 'prose'; text: string }
  | { kind: 'code'; text: string }

interface ParsedHeading {
  level: number
  text: string
  id: string | null
}

const FENCE_OPEN = /^\s*(`{3,}|~{3,})\s*([\w-]*)/
const HEADING = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/
const EXPLICIT_ID = /\s*\{#([A-Za-z0-9_-]+)\}\s*$/

function parseHeading(raw: string): ParsedHeading | null {
  const match = raw.match(HEADING)
  if (!match) return null
  const body = match[2] ?? ''
  const explicit = EXPLICIT_ID.exec(body)
  return {
    level: (match[1] ?? '#').length,
    text: plainInline(explicit ? body.slice(0, explicit.index) : body),
    id: explicit?.[1] ?? null,
  }
}

export function plainInline(markdown: string): string {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*+/g, '')
    .trim()
}

function plainLine(line: string): string {
  return plainInline(
    line
      .replace(/\|/g, ' ')
      .replace(/^\s*(?:>|[*+-]|\d+\.)\s+/, '')
      .replace(/^[\s:-]+$/, ''),
  )
    .replace(/\s+/g, ' ')
    .trim()
}

function closesFence(raw: string, fence: string): boolean {
  const trimmed = raw.trim()
  return trimmed.startsWith(fence) && trimmed.replace(/[`~]/g, '') === ''
}

export function slugOf(text: string): string {
  return new GithubSlugger().slug(plainInline(text))
}

export function sliceSection(markdown: string, anchor: string): string | null {
  const slugger = new GithubSlugger()
  const lines = markdown.split('\n')
  let fence: string | null = null
  let start = -1
  let level = 0

  for (const [at, raw] of lines.entries()) {
    if (fence !== null) {
      if (closesFence(raw, fence)) fence = null
      continue
    }
    const open = raw.match(FENCE_OPEN)
    if (open) {
      fence = open[1] ?? '```'
      continue
    }
    const heading = parseHeading(raw)
    if (!heading) continue

    const id = heading.id ?? slugger.slug(heading.text)
    if (start === -1) {
      if (id === anchor) {
        start = at
        level = heading.level
      }
    } else if (heading.level <= level) {
      return lines.slice(start, at).join('\n').trimEnd()
    }
  }

  return start === -1 ? null : lines.slice(start).join('\n').trimEnd()
}

export function leadingQuote(markdown: string): string | null {
  const quote: string[] = []
  let fence: string | null = null

  for (const raw of markdown.split('\n')) {
    if (fence !== null) {
      if (closesFence(raw, fence)) fence = null
      continue
    }
    const open = raw.match(FENCE_OPEN)
    if (open) {
      if (quote.length > 0) break
      fence = open[1] ?? '```'
      continue
    }
    if (raw.startsWith('>')) quote.push(raw.replace(/^>\s?/, ''))
    else if (quote.length > 0) break
  }

  return quote.length > 0 ? quote.join('\n').trim() : null
}

const STRUCTURE = /^(?:#{1,6}\s|>|\||[-*+]\s|\d+[.)]\s|<|-{3,}$|\*{3,}$|_{3,}$|!\[|\[[^\]]+\]:\s)/
const INDENTED = /^(?: {2,}|\t)/

export function paragraphs(markdown: string): string[] {
  const found: string[] = []
  let current: string[] = []
  let fence: string | null = null
  let continuing = false

  const flush = () => {
    if (current.length > 0) found.push(current.join(' '))
    current = []
  }

  for (const raw of markdown.split('\n')) {
    if (fence !== null) {
      if (closesFence(raw, fence)) fence = null
      continue
    }
    const open = raw.match(FENCE_OPEN)
    if (open) {
      flush()
      fence = open[1] ?? '```'
      continue
    }

    const line = raw.trim()
    if (line === '') {
      flush()
      continuing = false
      continue
    }
    if (STRUCTURE.test(line) || (INDENTED.test(raw) && (continuing || current.length === 0))) {
      flush()
      continuing = true
      continue
    }
    current.push(line)
  }
  flush()

  return found
}

function classify(markdown: string): Line[] {
  const lines: Line[] = []
  let fence: string | null = null
  let diagram = false

  for (const raw of markdown.split('\n')) {
    const open = raw.match(FENCE_OPEN)
    if (fence === null) {
      if (open) {
        fence = open[1] ?? '```'
        diagram = open[2] === 'mermaid'
        continue
      }
      const heading = parseHeading(raw)
      if (heading) {
        lines.push({ kind: 'heading', ...heading })
      } else {
        lines.push({ kind: 'prose', text: raw })
      }
      continue
    }

    if (closesFence(raw, fence)) {
      fence = null
      diagram = false
      continue
    }
    if (!diagram) lines.push({ kind: 'code', text: raw })
  }

  return lines
}

export function extractHeadings(markdown: string, minLevel = 1, maxLevel = 6): Heading[] {
  const slugger = new GithubSlugger()
  const headings: Heading[] = []
  for (const line of classify(markdown)) {
    if (line.kind !== 'heading') continue
    const id = line.id ?? slugger.slug(line.text)
    if (line.level >= minLevel && line.level <= maxLevel) headings.push({ level: line.level, text: line.text, id })
  }
  return headings
}

export function sectionize(markdown: string, maxLevel = 3): Section[] {
  const slugger = new GithubSlugger()
  const sections: Section[] = []
  let current: { level: number; heading: string; anchor: string; parts: string[] } | null = null

  const flush = () => {
    if (!current) return
    sections.push({
      level: current.level,
      heading: current.heading,
      anchor: current.anchor,
      text: current.parts.join(' ').replace(/\s+/g, ' ').trim(),
    })
  }

  for (const line of classify(markdown)) {
    if (line.kind === 'heading') {
      const anchor = line.id ?? slugger.slug(line.text)
      if (line.level <= maxLevel) {
        flush()
        current = { level: line.level, heading: line.text, anchor, parts: [] }
      } else if (current) {
        current.parts.push(line.text)
      }
      continue
    }
    if (!current) current = { level: 0, heading: '', anchor: '', parts: [] }
    const text = line.kind === 'code' ? line.text.trim() : plainLine(line.text)
    if (text) current.parts.push(text)
  }
  flush()

  return sections.filter((section) => section.heading !== '' || section.text !== '')
}
