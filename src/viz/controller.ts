import { START_AT, STILL_AT } from '../lib/fleet.ts'
import { drive, type Summary } from './drive.ts'
import { createSpaceRenderer } from './space.ts'

export interface SpaceParts {
  canvas: HTMLCanvasElement
  stage: HTMLElement
  readout: HTMLElement
  format: (summary: Summary) => string
}

export function mountSpace(parts: SpaceParts): () => void {
  const { canvas, stage, readout, format } = parts
  const renderer = createSpaceRenderer(canvas)
  if (!renderer) return () => undefined
  return drive({ stage, readout, format }, renderer, { start: START_AT, still: STILL_AT })
}
