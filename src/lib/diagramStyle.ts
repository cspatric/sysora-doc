import { parseColor, prefersDark } from './contrast.ts'

export interface Inks {
  dark: string
  light: string
}

const OUTLINED = '.cluster rect, .node rect, .node polygon'
const SHAPE = 'rect, polygon, circle, ellipse, path'

function paintLabels(node: Element, ink: string): void {
  node.querySelectorAll<HTMLElement>('.nodeLabel, .nodeLabel p').forEach((label) => label.style.setProperty('color', ink, 'important'))
  node.querySelectorAll<SVGElement>('text, tspan').forEach((label) => label.style.setProperty('fill', ink, 'important'))
}

export function flattenDiagram(root: ParentNode, inks: Inks): void {
  root.querySelectorAll<SVGElement>(OUTLINED).forEach((shape) => shape.style.setProperty('stroke', 'none', 'important'))

  const dark = parseColor(inks.dark)
  const light = parseColor(inks.light)
  if (!dark || !light) return

  root.querySelectorAll('.node').forEach((node) => {
    const shape = node.querySelector(SHAPE)
    const fill = shape ? parseColor(getComputedStyle(shape).fill) : null
    if (fill) paintLabels(node, prefersDark(fill, dark, light) ? inks.dark : inks.light)
  })
}
