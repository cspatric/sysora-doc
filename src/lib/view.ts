import { BOUNDS, type Point } from './landscape.ts'

export interface Margins {
  left: number
  right: number
  top: number
  bottom: number
}

export interface View {
  width: number
  height: number
  scale: number
  originX: number
  originY: number
  turn: number
  cos: number
  sin: number
}

export function fitView(width: number, height: number, margins: Margins, rotated: boolean): View {
  const spanX = 2 * (rotated ? BOUNDS.halfDepth : BOUNDS.halfWidth)
  const spanY = 2 * (rotated ? BOUNDS.halfWidth : BOUNDS.halfDepth)
  const availableWidth = Math.max(1, width - margins.left - margins.right)
  const availableHeight = Math.max(1, height - margins.top - margins.bottom)
  return {
    width,
    height,
    scale: Math.min(availableWidth / spanX, availableHeight / spanY),
    originX: margins.left + availableWidth / 2,
    originY: margins.top + availableHeight / 2,
    turn: rotated ? Math.PI / 2 : 0,
    cos: rotated ? 0 : 1,
    sin: rotated ? 1 : 0,
  }
}

export function toScreen(view: View, x: number, y: number): Point {
  return {
    x: view.originX + view.scale * (view.cos * x - view.sin * y),
    y: view.originY + view.scale * (view.sin * x + view.cos * y),
  }
}

export function toWorld(view: View, screenX: number, screenY: number): Point {
  const dx = (screenX - view.originX) / view.scale
  const dy = (screenY - view.originY) / view.scale
  return { x: view.cos * dx + view.sin * dy, y: view.cos * dy - view.sin * dx }
}

export function turnVector(view: View, x: number, y: number): Point {
  return { x: view.cos * x - view.sin * y, y: view.sin * x + view.cos * y }
}

export function onScreenHeading(view: View, heading: number): number {
  return heading + view.turn
}
