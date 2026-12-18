import type { Flow } from '../lib/flow.ts'
import { fitView, type Margins } from '../lib/view.ts'
import { drawAgents, drawScouts, drawTrails, type Labels, type Stage } from './actors.ts'
import type { Renderer } from './drive.ts'
import { createFieldPainter, type FieldPainter } from './field.ts'
import { drawProbe } from './probe.ts'

interface Layout extends Stage {
  width: number
  height: number
  painter: FieldPainter
}

const REBUILD = 0.002
const COMPACT_WIDTH = 480
const MARGINS: Margins = { left: 24, right: 24, top: 36, bottom: 34 }
const COMPACT_MARGINS: Margins = { left: 14, right: 14, top: 30, bottom: 30 }

export function createFlatRenderer(canvas: HTMLCanvasElement, flow: Flow, labels: Labels): Renderer | null {
  const context = canvas.getContext('2d')
  const layer = document.createElement('canvas')
  const layerContext = layer.getContext('2d')
  if (!context || !layerContext) return null
  const ctx = context
  const layerCtx = layerContext

  let layout: Layout | null = null
  let builtAt = Number.NaN
  let dirty = true

  return {
    resize(width, height, ratio) {
      const compact = width < COMPACT_WIDTH
      const rotated = height > width * 1.15
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      layer.width = canvas.width
      layer.height = canvas.height
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      layerCtx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const view = fitView(width, height, compact ? COMPACT_MARGINS : MARGINS, rotated)
      layout = {
        width,
        height,
        compact,
        view,
        painter: createFieldPainter({ view, cell: compact ? 7 : 6, spacing: compact ? 34 : 38 }),
      }
      dirty = true
    },

    paint({ time, presence, sample, pointer, palette }) {
      if (!layout) return
      const { width, height, painter } = layout
      if (dirty || Math.abs(sample.tide - builtAt) > REBUILD) {
        painter.paint(layerCtx, sample.modes, sample.field, palette)
        builtAt = sample.tide
        dirty = false
      }
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(layer, 0, 0, width, height)
      if (presence > 0) {
        ctx.globalAlpha = presence
        drawTrails(ctx, flow, sample, layout, palette)
        drawScouts(ctx, sample, layout, palette, time)
        drawAgents(ctx, sample, layout, palette, labels, time)
        ctx.globalAlpha = 1
      }
      if (pointer) drawProbe(ctx, pointer, sample, layout, palette)
    },

    invalidate() {
      dirty = true
    },

    dispose() {},
  }
}
