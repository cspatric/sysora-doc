import type { Camera } from '../lib/camera.ts'
import { planFlight } from '../lib/flight.ts'
import type { Flow } from '../lib/flow.ts'
import type { Margins } from '../lib/view.ts'
import type { Labels } from './actors.ts'
import { drawCallouts3d, drawRings3d, drawSpiders3d, drawTrails3d } from './actors3d.ts'
import type { Renderer } from './drive.ts'
import { createContours, drawAxes, drawFloor, drawLegend, drawMesh, drawOriginVectors } from './blueprint.ts'
import { drawProbe3d } from './probe3d.ts'
import type { Scene } from './scene.ts'

interface Plan {
  at: (seconds: number) => Camera
  width: number
  height: number
  compact: boolean
}

const COMPACT_WIDTH = 480
const MARGINS: Margins = { left: 12, right: 12, top: 28, bottom: 22 }
const COMPACT_MARGINS: Margins = { left: 8, right: 8, top: 24, bottom: 20 }

export function createSpaceRenderer(canvas: HTMLCanvasElement, flow: Flow, labels: Labels): Renderer | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const drawContours = createContours()
  let plan: Plan | null = null

  return {
    resize(width, height, ratio) {
      const compact = width < COMPACT_WIDTH
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const margins = compact ? COMPACT_MARGINS : MARGINS
      plan = { at: planFlight({ width, height, rotated: height > width * 1.15, margins }), width, height, compact }
    },

    paint({ time, presence, sample, pointer, palette }) {
      if (!plan) return
      const camera = plan.at(time)
      const scene: Scene = { camera, field: sample.field, palette, compact: plan.compact }
      ctx.clearRect(0, 0, plan.width, plan.height)
      drawFloor(ctx, scene)
      drawMesh(ctx, scene)
      drawContours(ctx, scene)
      drawAxes(ctx, scene)
      drawOriginVectors(ctx, scene, sample)
      if (presence > 0) {
        ctx.globalAlpha = presence
        drawTrails3d(ctx, scene, flow, sample)
        drawRings3d(ctx, scene, sample, time)
        drawSpiders3d(ctx, scene, sample, time)
        drawCallouts3d(ctx, scene, sample, labels, time)
        ctx.globalAlpha = 1
      }
      if (pointer) drawProbe3d(ctx, scene, pointer, sample)
      drawLegend(ctx, scene, sample, labels)
    },

    invalidate() {},

    dispose() {},
  }
}
