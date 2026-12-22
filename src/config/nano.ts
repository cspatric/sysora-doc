export type NanoId = 'nano-memory' | 'nano-cpu' | 'nano-io'
export type NanoDomain = 'memory' | 'cpu' | 'storage'

export interface NanoModel {
  id: NanoId
  domain: NanoDomain
  windowRounds: number
  sizeKB: number
  parameters: number
  runs: number
  found: number
  rulesFound: number
  delaySeconds: number
  rulesDelaySeconds: number | null
}

export const nanoModels: readonly NanoModel[] = [
  {
    id: 'nano-memory',
    domain: 'memory',
    windowRounds: 12,
    sizeKB: 40,
    parameters: 9985,
    runs: 5,
    found: 5,
    rulesFound: 0,
    delaySeconds: 80,
    rulesDelaySeconds: null,
  },
  {
    id: 'nano-cpu',
    domain: 'cpu',
    windowRounds: 30,
    sizeKB: 22,
    parameters: 5377,
    runs: 5,
    found: 5,
    rulesFound: 5,
    delaySeconds: 20,
    rulesDelaySeconds: 60,
  },
  {
    id: 'nano-io',
    domain: 'storage',
    windowRounds: 12,
    sizeKB: 9,
    parameters: 2113,
    runs: 5,
    found: 5,
    rulesFound: 5,
    delaySeconds: 20,
    rulesDelaySeconds: 30,
  },
]
