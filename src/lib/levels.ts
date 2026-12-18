export const LEVEL_START = 0.35
export const LEVEL_STEP = 0.5
export const LEVEL_COUNT = 14
export const INDEX_EVERY = 4
export const LEVELS: readonly number[] = Array.from(
  { length: LEVEL_COUNT },
  (_, index) => LEVEL_START + index * LEVEL_STEP,
)
