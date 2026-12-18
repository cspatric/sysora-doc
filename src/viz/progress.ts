import { clamp01 } from '../lib/landscape.ts'

export function trackProgress(track: HTMLElement, pin: HTMLElement): number {
  const rect = track.getBoundingClientRect()
  const travel = rect.height - pin.offsetHeight
  if (travel < 1) return 1
  return clamp01(-rect.top / travel)
}
