import type { Camera } from '../lib/camera.ts'
import { AXES, sampleFleet, trailOf, type Slot } from '../lib/fleet.ts'
import { planSway } from '../lib/sway.ts'
import type { Margins } from '../lib/view.ts'
import { bandFace } from '../lib/world.ts'
import { drawBand, drawBaseline } from './band.ts'
import type { Renderer, Summary } from './drive.ts'
import { drawAxes, drawFloor } from './grid.ts'
import { obstaclesOf } from './obstacles.ts'
import { nearest, type Candidate } from './pick.ts'
import {
  CUBE_HALF,
  drawCubes,
  drawProjection,
  drawRings,
  drawTrail,
  drawVectors,
  place,
  type Placed,
} from './pods.ts'
import { drawTag, type Choice, type Extent, type Obstacle, type Tag } from './tag.ts'
import { pixelSize, type Viewpoint } from './viewpoint.ts'

interface Plan {
  at: (seconds: number) => Camera
  extent: Extent
}

interface Remembered {
  choice: Choice
  at: number
}

const COMPACT_WIDTH = 480
const MARGINS: Margins = { left: 30, right: 36, top: 30, bottom: 52 }
const COMPACT_MARGINS: Margins = { left: 20, right: 26, top: 26, bottom: 40 }
const TRAIL_SPAN = 2.4
const TRAIL_POINTS = 10
const HOVER_REACH = 16
const SPOT_SPAN = 2.2
const SPOT_FADE = 0.3
const MEMORY_SPAN = 0.3
const EMPTY: Summary = { round: 0, pods: 0, flagged: 0 }

function signed(value: number): string {
  return `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(1)}`
}

function tagOf(entry: Placed): Tag {
  const { frame } = entry
  const percent = (slot: Slot) => Math.round(frame.reading[slot] * 100)
  if (frame.status !== 'Running') return { title: frame.name, subtitle: frame.status, flagged: frame.flagged }
  if (frame.flagged) {
    return { title: frame.name, subtitle: `${AXES[frame.axis]} z ${signed(frame.z[frame.axis])}`, flagged: true }
  }
  return { title: frame.name, subtitle: `cpu ${percent(0)}%  mem ${percent(1)}%  io ${percent(2)}%`, flagged: false }
}

export function createSpaceRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  let plan: Plan | null = null
  const remembered = new Map<number, Remembered>()

  return {
    resize(width, height, ratio) {
      const compact = width < COMPACT_WIDTH
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const margins = compact ? COMPACT_MARGINS : MARGINS
      plan = { at: planSway({ width, height, margins }), extent: { width, height, compact } }
    },

    paint({ time, pointer, palette }) {
      if (!plan) return EMPTY
      const { extent } = plan
      const view: Viewpoint = { camera: plan.at(time), palette, compact: extent.compact }
      const fleet = sampleFleet(time)
      const placed = place(view, fleet.pods)

      const candidates: Candidate[] = placed.map((entry) => ({
        index: entry.index,
        at: entry.at,
        reach: Math.max(HOVER_REACH, pixelSize(view, CUBE_HALF * 2, entry.at.depth)),
      }))
      const hovered = nearest(candidates, pointer)
      const flagged = placed.filter((entry) => entry.frame.flagged)
      const focus = new Set<number>(flagged.map((entry) => entry.index))
      if (hovered !== null) focus.add(hovered)
      const focused = placed.filter((entry) => focus.has(entry.index))

      const lit = flagged.map((entry) => bandFace(entry.frame.axis, entry.frame.z[entry.frame.axis] > 0))
      const pulse = 0.5 + 0.5 * Math.sin(time * 4)

      ctx.clearRect(0, 0, extent.width, extent.height)
      drawFloor(ctx, view)
      drawAxes(
        ctx,
        view,
        focused.map((entry) => entry.frame.reading),
      )
      drawBand(ctx, view, lit, pulse)
      drawBaseline(ctx, view)
      for (const entry of focused) drawProjection(ctx, view, entry.frame.reading, entry.frame.flagged)
      drawVectors(ctx, view, placed)
      for (const entry of flagged) drawTrail(ctx, view, trailOf(entry.index, time, TRAIL_SPAN, TRAIL_POINTS))
      drawCubes(ctx, view, placed, focus)
      drawRings(ctx, view, placed, time)
      const taken: Obstacle[] = obstaclesOf(view, placed, lit)
      const label = (entry: Placed, slot: number): void => {
        const memory = remembered.get(entry.index)
        const previous = memory && time >= memory.at && time - memory.at <= MEMORY_SPAN ? memory.choice : undefined
        const drawn = drawTag(ctx, palette, tagOf(entry), entry.at, extent, slot, taken, previous)
        taken.push(...drawn.footprint)
        remembered.set(entry.index, { choice: drawn.choice, at: time })
      }
      focused.forEach(label)

      const spot = placed.find((entry) => entry.index === Math.floor(time / SPOT_SPAN) % fleet.pods.length)
      if (spot && !focus.has(spot.index)) {
        const into = time % SPOT_SPAN
        ctx.globalAlpha = Math.min(1, into / SPOT_FADE, (SPOT_SPAN - into) / SPOT_FADE) * spot.frame.presence
        label(spot, focused.length)
        ctx.globalAlpha = 1
      }

      return { round: fleet.round, pods: fleet.pods.length, flagged: fleet.flagged }
    },

    invalidate() {},

    dispose() {},
  }
}
