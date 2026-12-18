export interface ScrollRestore {
  restoreScroll: number
}

export function scrollRestore(top: number): ScrollRestore {
  return { restoreScroll: Math.max(0, Math.round(top)) }
}

export function restoredScroll(state: unknown): number | null {
  if (typeof state !== 'object' || state === null || !('restoreScroll' in state)) return null
  const { restoreScroll } = state
  return typeof restoreScroll === 'number' && Number.isFinite(restoreScroll) && restoreScroll >= 0 ? restoreScroll : null
}
