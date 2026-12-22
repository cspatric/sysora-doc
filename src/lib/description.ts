import { DESCRIPTION_LIMIT } from '../config/seo.ts'
import { paragraphs, plainInline } from './markdown.ts'

const WANTED = 110
const SENTENCE_FLOOR = 90
const SENTENCE_END = /(?<!\b(?:e\.g|i\.e|vs|etc))[.!?](?=\s|$)/g

function plain(block: string): string {
  return plainInline(block)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function lastSentenceEnd(text: string, limit: number): number {
  let end = -1
  for (const match of text.slice(0, limit + 1).matchAll(SENTENCE_END)) {
    const at = match.index + 1
    if (at <= limit) end = at
  }
  return end
}

function fit(text: string, limit: number): string {
  const open = text.endsWith(':')
  if (text.length <= limit && !open) return text

  const end = lastSentenceEnd(text, Math.min(text.length, limit))
  if (end >= SENTENCE_FLOOR) return text.slice(0, end)
  if (text.length <= limit) return text.replace(/[:,;\s]+$/, '')

  const space = text.lastIndexOf(' ', limit - 1)
  const body = text.slice(0, space >= SENTENCE_FLOOR ? space : limit - 1).replace(/[\s,;:.\-–—(]+$/, '')
  return `${body}…`
}

function introduction(block: string): string {
  if (!block.endsWith(':')) return block
  const end = lastSentenceEnd(block, block.length)
  return end === -1 ? '' : block.slice(0, end)
}

export function describePage(markdown: string, limit: number = DESCRIPTION_LIMIT): string {
  const blocks = paragraphs(markdown)
    .map(plain)
    .map(introduction)
    .filter((block) => block !== '')

  let text = ''
  for (const block of blocks) {
    text = text === '' ? block : `${text} ${block}`
    if (text.length >= WANTED) break
  }
  return fit(text, limit)
}
