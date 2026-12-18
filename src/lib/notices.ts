import type { Element, ElementContent, Root } from 'hast'

export const NOTICE_MIN_LENGTH = 200

export function rehypeIntroNotices() {
  return (tree: Root): void => {
    for (const child of tree.children) {
      if (child.type !== 'element') continue
      if (child.tagName === 'h2') return
      if (child.tagName === 'blockquote') child.properties.dataNotice = 'intro'
    }
  }
}

function textOf(node: ElementContent): string {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return ''
  return node.children.map(textOf).join('')
}

export function blocksOf(blockquote: Element): Element[] {
  return blockquote.children.filter((child): child is Element => child.type === 'element')
}

export function isCollapsible(blockquote: Element): boolean {
  const blocks = blocksOf(blockquote)
  if (blocks.length > 1) return true
  return blockquote.children.map(textOf).join('').trim().length > NOTICE_MIN_LENGTH
}
