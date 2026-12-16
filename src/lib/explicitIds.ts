import type { Element, Root } from 'hast'

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const MARKER = /\s*\{#([A-Za-z0-9_-]+)\}\s*$/

function claimId(heading: Element): void {
  const last = heading.children[heading.children.length - 1]
  if (last?.type !== 'text') return
  const match = MARKER.exec(last.value)
  if (!match) return
  heading.properties.id = match[1] ?? ''
  last.value = last.value.slice(0, match.index)
}

function walk(parent: Root | Element): void {
  for (const child of parent.children) {
    if (child.type !== 'element') continue
    if (HEADINGS.has(child.tagName)) claimId(child)
    walk(child)
  }
}

export function rehypeExplicitIds() {
  return (tree: Root): void => walk(tree)
}
