import { buildFlow } from '../lib/flow.ts'
import type { Labels } from './actors.ts'
import { drive } from './drive.ts'
import { createSpaceRenderer } from './space.ts'

export interface MapParts {
  canvas: HTMLCanvasElement
  stage: HTMLElement
  readout: HTMLElement
  labels: Labels
}

export function mountMap(parts: MapParts): () => void {
  const { canvas, stage, readout, labels } = parts
  const flow = buildFlow()
  const renderer = createSpaceRenderer(canvas, flow, labels)
  if (!renderer) return () => undefined
  return drive({ stage, readout, labels }, flow, renderer)
}
