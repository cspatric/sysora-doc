import { project, type Camera, type Projected } from '../lib/camera.ts'
import { AXES, type Slot, type Triple } from '../lib/fleet.ts'
import { vec, type Vec3 } from '../lib/vec3.ts'
import { AXIS_TIPS, EXTENT, WORLD } from '../lib/world.ts'
import { arrowHead, lineBetween, setLetterSpacing } from './draw.ts'
import { withAlpha } from './palette.ts'
import type { Viewpoint } from './viewpoint.ts'

export interface AxisLabel {
  text: string
  slot: Slot
  x: number
  y: number
  align: 'left' | 'right' | 'center'
}

export interface Tick {
  from: Vec3
  to: Vec3
  label: string
  fraction: number
}

const CELLS = 8
const MARK = 0.12
const TICKS = [0.2, 0.4, 0.6] as const
const LABEL_CLEARANCE = 0.06
const ORIGIN = vec(0, 0, 0)

export function ticksOf(slot: Slot): Tick[] {
  return TICKS.map((fraction) => {
    const along = fraction * WORLD
    const label = `${Math.round(fraction * 100)}%`
    if (slot === 0) return { from: vec(along, 0, 0), to: vec(along, -MARK, 0), label, fraction }
    if (slot === 1) return { from: vec(0, 0, along), to: vec(-MARK, 0, along), label, fraction }
    return { from: vec(0, along, 0), to: vec(-MARK, along, 0), label, fraction }
  })
}

export function axisLabels(camera: Camera): AxisLabel[] {
  const start = project(camera, ORIGIN)
  const labels: AxisLabel[] = []
  AXIS_TIPS.forEach((tip, index) => {
    const text = AXES[index]
    const at = project(camera, tip)
    if (!text || !at) return
    if (index === 1) {
      labels.push({ text, slot: 1, x: at.x, y: at.y - 12, align: 'center' })
      return
    }
    const dx = start ? at.x - start.x : 1
    const dy = start ? at.y - start.y : 0
    const run = Math.hypot(dx, dy) || 1
    labels.push({ text, slot: index === 0 ? 0 : 2, x: at.x + (dx / run) * 12, y: at.y + (dy / run) * 10, align: dx >= 0 ? 'left' : 'right' })
  })
  return labels
}

export function isLabelled(marked: readonly Triple[], slot: Slot, fraction: number): boolean {
  return marked.every((reading) => Math.abs(reading[slot] - fraction) >= LABEL_CLEARANCE)
}

export function drawFloor(ctx: CanvasRenderingContext2D, view: Viewpoint): void {
  const { camera, palette } = view
  ctx.lineWidth = 1
  ctx.lineCap = 'butt'
  ctx.setLineDash([])
  for (let line = 1; line < CELLS; line += 1) {
    const at = (line / CELLS) * EXTENT
    const fade = Math.abs(line - CELLS / 2) / (CELLS / 2)
    ctx.strokeStyle = withAlpha(palette.dim, 0.3 - 0.2 * fade)
    ctx.beginPath()
    lineBetween(ctx, camera, vec(at, 0, 0), vec(at, EXTENT, 0))
    lineBetween(ctx, camera, vec(0, at, 0), vec(EXTENT, at, 0))
    ctx.stroke()
  }
  ctx.strokeStyle = withAlpha(palette.dim, 0.34)
  ctx.beginPath()
  lineBetween(ctx, camera, vec(EXTENT, 0, 0), vec(EXTENT, EXTENT, 0))
  lineBetween(ctx, camera, vec(0, EXTENT, 0), vec(EXTENT, EXTENT, 0))
  ctx.stroke()
}

export function drawAxes(ctx: CanvasRenderingContext2D, view: Viewpoint, marked: readonly Triple[] = []): void {
  const { camera, palette, compact } = view
  ctx.lineWidth = 1.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([])
  ctx.strokeStyle = withAlpha(palette.text, 0.74)
  ctx.fillStyle = withAlpha(palette.text, 0.86)
  ctx.font = `500 ${compact ? 10 : 12}px ${palette.mono}`
  setLetterSpacing(ctx, '0.04em')
  ctx.textBaseline = 'middle'

  const heads: Array<[Projected, Projected]> = []
  ctx.beginPath()
  for (const tip of AXIS_TIPS) {
    const ends = lineBetween(ctx, camera, ORIGIN, tip)
    if (ends) heads.push(ends)
  }
  ctx.stroke()
  ctx.beginPath()
  for (const [from, to] of heads) arrowHead(ctx, from, to, compact ? 6 : 8)
  ctx.stroke()

  for (const label of axisLabels(camera)) {
    ctx.textAlign = label.align
    ctx.fillText(label.text, label.x, label.y)
  }

  if (compact) return
  ctx.lineWidth = 1
  ctx.strokeStyle = withAlpha(palette.text, 0.5)
  ctx.fillStyle = withAlpha(palette.dim, 0.95)
  ctx.font = `400 9px ${palette.mono}`
  setLetterSpacing(ctx, '0.02em')
  for (const slot of [0, 1, 2] as const) {
    ctx.textAlign = slot === 0 ? 'center' : 'right'
    ctx.textBaseline = slot === 0 ? 'top' : 'middle'
    for (const tick of ticksOf(slot)) {
      const a = project(camera, tick.from)
      const b = project(camera, tick.to)
      if (!a || !b) continue
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
      if (!isLabelled(marked, slot, tick.fraction)) continue
      ctx.fillText(tick.label, slot === 0 ? b.x : b.x - 3, slot === 0 ? b.y + 3 : b.y)
    }
  }
  setLetterSpacing(ctx, '0px')
}
