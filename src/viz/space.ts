import type { Camera } from '../lib/camera.ts'
import { planFlight } from '../lib/flight.ts'
import type { Flow } from '../lib/flow.ts'
import type { Margins } from '../lib/view.ts'
import type { Labels } from './actors.ts'
import { drawCallouts3d, drawRings3d, drawSpiders3d, drawTrails3d } from './actors3d.ts'
import type { Renderer } from './drive.ts'
import { drawProbe3d } from './probe3d.ts'
import type { Scene } from './scene.ts'
import { createTerrainView } from './terrainView.ts'
import { drawVectors } from './vectors3d.ts'

interface Plan {
  at: (seconds: number) => Camera
  width: number
  height: number
  compact: boolean
}

const COMPACT_WIDTH = 480
const MARGINS: Margins = { left: 24, right: 24, top: 36, bottom: 34 }
const COMPACT_MARGINS: Margins = { left: 14, right: 14, top: 30, bottom: 30 }

export function createSpaceRenderer(
  surface: HTMLCanvasElement,
  canvas: HTMLCanvasElement,
  flow: Flow,
  labels: Labels,
): Renderer | null {
  const terrain = createTerrainView(surface)
  const context = canvas.getContext('2d')
  if (!terrain || !context) {
    terrain?.dispose()
    return null
  }
  const ctx = context

  let plan: Plan | null = null

  return {
    resize(width, height, ratio) {
      const compact = width < COMPACT_WIDTH
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      terrain.resize(width, height, ratio)
      const margins = compact ? COMPACT_MARGINS : MARGINS
      plan = { at: planFlight({ width, height, rotated: height > width * 1.15, margins }), width, height, compact }
    },

    paint({ time, presence, sample, pointer, palette }) {
      if (!plan) return
      const camera = plan.at(time)
      terrain.draw({ camera, field: sample.field, palette })
      const scene: Scene = { camera, field: sample.field, palette, compact: plan.compact }
      ctx.clearRect(0, 0, plan.width, plan.height)
      drawVectors(ctx, scene)
      if (presence > 0) {
        ctx.globalAlpha = presence
        drawTrails3d(ctx, scene, flow, sample)
        drawRings3d(ctx, scene, sample, time)
        drawSpiders3d(ctx, scene, sample, time)
        drawCallouts3d(ctx, scene, sample, labels, time)
        ctx.globalAlpha = 1
      }
      if (pointer) drawProbe3d(ctx, scene, pointer, sample)
    },

    invalidate() {},

    dispose() {
      terrain.dispose()
    },
  }
}
