import { buildFlow } from '../lib/flow.ts'
import type { Labels } from './actors.ts'
import { drive } from './drive.ts'
import { createFlatRenderer } from './flat.ts'
import { createSpaceRenderer } from './space.ts'

export interface MapParts {
  surface: HTMLCanvasElement
  canvas: HTMLCanvasElement
  stage: HTMLElement
  readout: HTMLElement
  labels: Labels
}

export function mountMap(parts: MapParts): () => void {
  const { surface, canvas, stage, readout, labels } = parts
  const flow = buildFlow()
  const space = createSpaceRenderer(surface, canvas, flow, labels)
  surface.hidden = space === null
  const renderer = space ?? createFlatRenderer(canvas, flow, labels)
  if (!renderer) return () => undefined
  return drive({ stage, readout, labels }, flow, renderer)
}
