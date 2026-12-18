import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractHeadings } from '../src/lib/markdown.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const contentRoot = join(root, 'content')
const translationsRoot = join(root, 'translations')
const stampsFile = join(translationsRoot, 'sources.json')
const LOCALES = ['pt', 'es']

const FENCE_OPEN = /^\s*(`{3,}|~{3,})\s*([\w-]*)/
const HEADING = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/
const EXPLICIT_ID = /\s*\{#[A-Za-z0-9_-]+\}\s*$/
const KEPT_HEADINGS = new Set(['Ground truth'])
const STOPWORDS = new Set(
  'the of and to is are that this with for not it be by on or from which when if can has have does will only than then into its their these those was were been but also each any more should must may also about after before between because while where who what how why there here such other another'.split(' '),
)

function fail(message) {
  console.error(message)
  process.exit(2)
}

function pagesOf() {
  const manifest = JSON.parse(readFileSync(join(contentRoot, 'manifest.json'), 'utf8'))
  return manifest.pages.map((page) => page.source)
}

function readStamps() {
  return existsSync(stampsFile) ? JSON.parse(readFileSync(stampsFile, 'utf8')) : {}
}

function digest(text) {
  return createHash('sha1').update(text).digest('hex').slice(0, 12)
}

function closesFence(raw, fence) {
  const trimmed = raw.trim()
  return trimmed.startsWith(fence) && trimmed.replace(/[`~]/g, '') === ''
}

function scan(markdown) {
  const out = { fences: [], prose: [], headings: [] }
  let fence = null
  let current = null
  for (const raw of markdown.split('\n')) {
    if (fence !== null) {
      if (closesFence(raw, fence)) {
        out.fences.push(current)
        fence = null
        current = null
      } else {
        current.lines.push(raw)
      }
      continue
    }
    const open = raw.match(FENCE_OPEN)
    if (open) {
      fence = open[1]
      current = { lang: open[2] ?? '', lines: [] }
      continue
    }
    if (HEADING.test(raw)) out.headings.push(raw)
    else out.prose.push(raw)
  }
  return out
}

function annotate(markdown) {
  const ids = extractHeadings(markdown).map((heading) => heading.id)
  let next = 0
  let fence = null
  return markdown
    .split('\n')
    .map((raw) => {
      if (fence !== null) {
        if (closesFence(raw, fence)) fence = null
        return raw
      }
      const open = raw.match(FENCE_OPEN)
      if (open) {
        fence = open[1]
        return raw
      }
      const match = raw.match(HEADING)
      if (!match) return raw
      const id = ids[next]
      next += 1
      if (EXPLICIT_ID.test(match[2])) return raw
      return `${raw.replace(/\s+$/, '')} {#${id}}`
    })
    .join('\n')
}

function normalizeDiagram(lines) {
  const sequence = lines.some((line) => /^\s*sequenceDiagram\b/.test(line))
  return lines
    .map((line) => {
      let out = line
        .replace(/"[^"]*"/g, '""')
        .replace(/\[[^\]]*\]/g, '[]')
        .replace(/\{[^}]*\}(?!%%)/g, '{}')
        .replace(/\|[^|]*\|/g, '||')
        .replace(/(--|==|-\.)\s+[^"\s][^"]*?\s+(-->|==>|\.->|---|===|\.-)/g, '$1 $2')
        .replace(/:\s.*$/, ':')
        .replace(/^(\s*(?:subgraph|title|section)\s+).*$/, '$1')
      if (sequence) {
        out = out
          .replace(/^(\s*(?:participant|actor)\s+\S+\s+as\s+).*$/, '$1')
          .replace(/^(\s*(?:loop|alt|else|opt|par|and|critical|option|break|rect)\b).*$/, '$1')
      }
      return out
        .replace(/\(\([^)]*\)\)/g, '(())')
        .replace(/\([^)]*\)/g, '()')
        .trim()
    })
    .join('\n')
}

function multiset(items) {
  const counts = new Map()
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1)
  return counts
}

function difference(left, right) {
  const missing = []
  for (const [key, count] of left) {
    const other = right.get(key) ?? 0
    if (other < count) missing.push(`${key}${count - other > 1 ? ` (x${count - other})` : ''}`)
  }
  return missing
}

function codeSpans(lines) {
  const spans = []
  for (const line of lines) {
    const runs = [...line.matchAll(/`+/g)]
    for (let at = 0; at < runs.length; at += 1) {
      const length = runs[at][0].length
      const close = runs.findIndex((run, index) => index > at && run[0].length === length)
      if (close === -1) continue
      spans.push(line.slice(runs[at].index + length, runs[close].index).trim())
      at = close
    }
  }
  return spans
}

function hrefs(lines) {
  const found = []
  for (const line of lines) {
    for (const match of line.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) found.push(match[1])
    const definition = line.match(/^\s*\[[^\]]+\]:\s*(\S+)/)
    if (definition) found.push(definition[1])
  }
  return found
}

function tables(lines) {
  const found = []
  let rows = []
  const flush = () => {
    if (rows.length > 0) found.push(rows)
    rows = []
  }
  for (const line of lines) {
    if (/^\s*\|/.test(line)) rows.push(line.replace(/\\\|/g, '').split('|').length - 2)
    else flush()
  }
  flush()
  return found
}

function englishLines(lines) {
  const flagged = []
  let counted = 0
  for (const raw of lines) {
    if (/^\s*\|?[\s:|-]+\|?\s*$/.test(raw)) continue
    const text = raw
      .replace(/^\s*(?:>\s?)+/, '')
      .replace(/^\s*(?:[*+-]|\d+\.)\s+/, '')
      .replace(/`+[^`]*`+/g, ' ')
      .replace(/\]\([^)]*\)/g, ']')
      .replace(/<[^>]+>/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/\b(?:AND|OR|WITH)\b/g, ' ')
    const words = text.toLowerCase().match(/[a-zà-ÿ']+/g) ?? []
    if (words.length < 8) continue
    counted += 1
    const hits = words.filter((word) => STOPWORDS.has(word)).length
    if (hits >= 4 && hits / words.length > 0.2) flagged.push(raw.trim().slice(0, 110))
  }
  return { flagged, counted }
}

function untranslatable(text, raw) {
  if (!/[a-z]{4,}\s+[a-z]{3,}/i.test(text)) return false
  if (/`/.test(raw) || /^Sysora\s/.test(text)) return false
  return !KEPT_HEADINGS.has(text)
}

function check(locale, source) {
  const original = join(contentRoot, source)
  const translated = join(translationsRoot, locale, source)
  const errors = []
  const warnings = []
  if (!existsSync(original)) return { errors: [`no English page ${source}`], warnings }
  if (!existsSync(translated)) return { errors: [`not translated yet: ${translated}`], warnings }

  const en = readFileSync(original, 'utf8')
  const tr = readFileSync(translated, 'utf8')
  const enScan = scan(en)
  const trScan = scan(tr)

  const enHeadings = extractHeadings(en)
  const trHeadings = extractHeadings(tr)
  if (enHeadings.length !== trHeadings.length) {
    errors.push(`headings: ${trHeadings.length} in the translation, ${enHeadings.length} in English`)
  } else {
    enHeadings.forEach((heading, index) => {
      const other = trHeadings[index]
      if (other.id !== heading.id) errors.push(`heading ${index + 1} "${other.text}": id "${other.id}", expected "${heading.id}"`)
      else if (other.level !== heading.level) errors.push(`heading "${other.text}": level ${other.level}, expected ${heading.level}`)
      else if (other.text === heading.text && untranslatable(heading.text, enScan.headings[index] ?? '')) warnings.push(`heading not translated: "${heading.text}"`)
    })
  }

  if (enScan.fences.length !== trScan.fences.length) {
    errors.push(`code fences: ${trScan.fences.length} in the translation, ${enScan.fences.length} in English`)
  } else {
    enScan.fences.forEach((fence, index) => {
      const other = trScan.fences[index]
      if (other.lang !== fence.lang) errors.push(`code block ${index + 1}: language "${other.lang}", expected "${fence.lang}"`)
      else if (fence.lang === 'mermaid') {
        if (normalizeDiagram(other.lines) !== normalizeDiagram(fence.lines)) errors.push(`diagram ${index + 1}: structure differs (only the label text may change)`)
      } else if (other.lines.join('\n') !== fence.lines.join('\n')) errors.push(`code block ${index + 1} (${fence.lang || 'plain'}) was changed; it must stay identical`)
    })
  }

  const enTables = tables(enScan.prose)
  const trTables = tables(trScan.prose)
  if (enTables.length !== trTables.length) errors.push(`tables: ${trTables.length} in the translation, ${enTables.length} in English`)
  else
    enTables.forEach((rows, index) => {
      const other = trTables[index]
      if (rows.length !== other.length) errors.push(`table ${index + 1}: ${other.length} rows, expected ${rows.length}`)
      else if (rows.some((columns, row) => columns !== other[row])) errors.push(`table ${index + 1}: a row has a different number of columns`)
    })

  const enLines = [...enScan.prose, ...enScan.headings]
  const trLines = [...trScan.prose, ...trScan.headings]
  const missingCode = difference(multiset(codeSpans(enLines)), multiset(codeSpans(trLines)))
  const extraCode = difference(multiset(codeSpans(trLines)), multiset(codeSpans(enLines)))
  if (missingCode.length > 0) errors.push(`inline code missing or changed: ${missingCode.slice(0, 8).join(' | ')}`)
  if (extraCode.length > 0) errors.push(`inline code added or changed: ${extraCode.slice(0, 8).join(' | ')}`)

  const missingLinks = difference(multiset(hrefs(enLines)), multiset(hrefs(trLines)))
  const extraLinks = difference(multiset(hrefs(trLines)), multiset(hrefs(enLines)))
  if (missingLinks.length > 0) errors.push(`link targets missing: ${missingLinks.slice(0, 8).join(' | ')}`)
  if (extraLinks.length > 0) errors.push(`link targets added or changed: ${extraLinks.slice(0, 8).join(' | ')}`)

  const proseLength = (lines) => lines.join(' ').replace(/`[^`]*`/g, '').length
  const ratio = proseLength(trScan.prose) / Math.max(1, proseLength(enScan.prose))
  if (ratio < 0.7) errors.push(`the translation is ${Math.round(ratio * 100)}% of the length of the English prose; something was left out`)
  if (ratio > 1.7) warnings.push(`the translation is ${Math.round(ratio * 100)}% of the length of the English prose`)

  const english = englishLines(trScan.prose)
  if (english.flagged.length > Math.max(3, english.counted * 0.04)) errors.push(`${english.flagged.length} of ${english.counted} prose lines look untranslated, for example: ${english.flagged.slice(0, 3).join(' || ')}`)
  else if (english.flagged.length > 0) warnings.push(`${english.flagged.length} prose lines may be English: ${english.flagged.slice(0, 2).join(' || ')}`)

  return { errors, warnings }
}

function walk(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

const [command, ...rest] = process.argv.slice(2)

if (command === 'source') {
  const source = rest[0]
  if (!source) fail('Usage: translations.mjs source <page, such as docs/cli.md>')
  process.stdout.write(annotate(readFileSync(join(contentRoot, source), 'utf8')))
} else if (command === 'check') {
  const [locale, ...pages] = rest
  if (!LOCALES.includes(locale)) fail(`Usage: translations.mjs check <${LOCALES.join('|')}> <page...|--all>`)
  const sources = pages.includes('--all') ? pagesOf() : pages
  let failed = 0
  for (const source of sources) {
    const { errors, warnings } = check(locale, source)
    if (errors.length === 0 && warnings.length === 0) {
      console.log(`ok    ${locale} ${source}`)
      continue
    }
    console.log(`${errors.length > 0 ? 'FAIL' : 'warn'}  ${locale} ${source}`)
    for (const message of errors) console.log(`      error: ${message}`)
    for (const message of warnings) console.log(`      warning: ${message}`)
    if (errors.length > 0) failed += 1
  }
  if (failed > 0) process.exit(1)
} else if (command === 'stamp') {
  const [locale, ...pages] = rest
  if (!LOCALES.includes(locale)) fail(`Usage: translations.mjs stamp <${LOCALES.join('|')}> <page...|--all>`)
  const stamps = readStamps()
  stamps[locale] ??= {}
  const sources = pages.includes('--all') ? pagesOf() : pages
  for (const source of sources) {
    if (existsSync(join(translationsRoot, locale, source))) stamps[locale][source] = digest(readFileSync(join(contentRoot, source), 'utf8'))
  }
  stamps[locale] = Object.fromEntries(Object.entries(stamps[locale]).sort(([a], [b]) => a.localeCompare(b)))
  mkdirSync(translationsRoot, { recursive: true })
  writeFileSync(stampsFile, `${JSON.stringify(stamps, null, 2)}\n`)
  console.log(`stamped ${sources.length} pages for ${locale}`)
} else if (command === 'status') {
  const stamps = readStamps()
  const sources = pagesOf()
  let behind = 0
  for (const locale of LOCALES) {
    const missing = []
    const stale = []
    for (const source of sources) {
      const file = join(translationsRoot, locale, source)
      if (!existsSync(file)) missing.push(source)
      else if (stamps[locale]?.[source] !== digest(readFileSync(join(contentRoot, source), 'utf8'))) stale.push(source)
    }
    const orphans = existsSync(join(translationsRoot, locale))
      ? walk(join(translationsRoot, locale)).map((path) => relative(join(translationsRoot, locale), path)).filter((source) => !sources.includes(source))
      : []
    console.log(`${locale}: ${sources.length - missing.length - stale.length} up to date, ${stale.length} out of date, ${missing.length} missing, ${orphans.length} without an English page`)
    for (const source of stale) console.log(`  out of date: ${source}`)
    for (const source of missing) console.log(`  missing: ${source}`)
    for (const source of orphans) console.log(`  orphan: ${source}`)
    behind += stale.length + missing.length + orphans.length
  }
  if (behind > 0 && rest.includes('--strict')) process.exit(1)
} else {
  fail('Usage: node scripts/translations.mjs <source|check|stamp|status> ...')
}
