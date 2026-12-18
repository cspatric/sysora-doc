import { smoothstep } from './ease.ts'
import { DURATION } from './flow.ts'

export interface Beat {
  progress: number
  tide: number
  presence: number
}

export const CYCLE = { run: DURATION, hold: 2.6, reset: 1.8, enter: 0.7, leave: 0.9 } as const
export const PERIOD = CYCLE.run + CYCLE.hold + CYCLE.reset
export const SETTLED = CYCLE.run + 0.6

export function beatAt(seconds: number): Beat {
  const time = ((seconds % PERIOD) + PERIOD) % PERIOD
  if (time < CYCLE.run) {
    const progress = time / CYCLE.run
    return { progress, tide: progress, presence: smoothstep(0, CYCLE.enter, time) }
  }
  const held = time - CYCLE.run
  if (held < CYCLE.hold) {
    return { progress: 1, tide: 1, presence: 1 - smoothstep(CYCLE.hold - CYCLE.leave, CYCLE.hold, held) }
  }
  const rewound = (held - CYCLE.hold) / CYCLE.reset
  return { progress: 0, tide: 1 - smoothstep(0, 1, rewound), presence: 0 }
}
