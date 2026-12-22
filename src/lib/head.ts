import type { Tag } from './seo.ts'

export const MANAGED = 'data-seo'

const TITLE = /[ \t]*<title>[\s\S]*?<\/title>[ \t]*\n?/i
const MANAGED_LINE = /^[ \t]*<(?:meta|link)\b[^>]*\bdata-seo\b[^>]*>[ \t]*\n/gim
const HTML_LANG = /(<html\b[^>]*?\blang=)(["'])[^"']*\2/i
const CLOSING_HEAD = /([ \t]*)<\/head>/i

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeAttribute(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;')
}

export function renderTags(tags: readonly Tag[], indent = '    '): string {
  return tags
    .map((tag) => {
      if (tag.tag === 'title') return `${indent}<title>${escapeText(tag.text)}</title>`
      const attributes = Object.entries(tag.attributes)
        .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
        .join('')
      return `${indent}<${tag.tag}${attributes} ${MANAGED} />`
    })
    .join('\n')
}

export function applyHead(html: string, tags: readonly Tag[], lang: string): string {
  const cleared = html.replace(TITLE, '').replace(MANAGED_LINE, '')
  const closing = CLOSING_HEAD.exec(cleared)
  if (!closing) throw new Error('The page has no closing head tag')

  const indent = closing[1] ?? ''
  const before = cleared.slice(0, closing.index)
  const separator = before === '' || before.endsWith('\n') ? '' : '\n'
  const inserted = `${separator}${renderTags(tags, `${indent}  `)}\n`

  return `${before}${inserted}${cleared.slice(closing.index)}`.replace(HTML_LANG, `$1"${lang}"`)
}

export function applyTags(doc: Document, tags: readonly Tag[]): void {
  for (const stale of Array.from(doc.head.querySelectorAll(`[${MANAGED}]`))) stale.remove()

  for (const tag of tags) {
    if (tag.tag === 'title') {
      doc.title = tag.text
      continue
    }
    const element = doc.createElement(tag.tag)
    for (const [name, value] of Object.entries(tag.attributes)) element.setAttribute(name, value)
    element.setAttribute(MANAGED, '')
    doc.head.append(element)
  }
}
