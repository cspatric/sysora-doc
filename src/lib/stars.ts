export interface Repository {
  owner: string
  name: string
}

export interface StarStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface StarResponse {
  ok: boolean
  json(): Promise<unknown>
}

export type StarFetcher = (url: string, init: { headers: Record<string, string>; signal?: AbortSignal }) => Promise<StarResponse>

export interface StarCounterOptions {
  fetcher: StarFetcher
  store: StarStore | null
  now: () => number
}

export interface StarCounter {
  cached(repository: Repository): number | null
  refresh(repository: Repository): Promise<number | null>
}

interface Entry {
  count: number | null
  checkedAt: number
  ok: boolean
}

export const STARS_TTL_MS = 5 * 60 * 1000
export const STARS_RETRY_MS = 2 * 60 * 1000

const KEY_PREFIX = 'sysora-docs-stars-v2:'
const REPOSITORY_URL = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/

export function parseRepository(url: string): Repository | null {
  const match = REPOSITORY_URL.exec(url.trim())
  const owner = match?.[1]
  const name = match?.[2]
  return owner && name ? { owner, name } : null
}

export function formatCount(count: number): string {
  if (count < 1_000) return String(count)
  if (count < 10_000) return `${trimTenths(Math.floor(count / 100) / 10)}k`
  if (count < 1_000_000) return `${Math.floor(count / 1_000)}k`
  return `${trimTenths(Math.floor(count / 100_000) / 10)}M`
}

function trimTenths(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function keyOf(repository: Repository): string {
  return `${KEY_PREFIX}${repository.owner}/${repository.name}`.toLowerCase()
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function field(body: unknown, key: string): unknown {
  return typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[key] : undefined
}

function fromSearch(body: unknown, slug: string): unknown {
  const items = field(body, 'items')
  if (!Array.isArray(items)) return undefined
  const match: unknown = items.find((item: unknown) => String(field(item, 'full_name')).toLowerCase() === slug.toLowerCase())
  return field(match, 'stargazers_count')
}

function parseEntry(raw: string | null): Entry | null {
  if (raw === null) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { count, checkedAt, ok } = value as Record<string, unknown>
    if (typeof checkedAt !== 'number' || !Number.isFinite(checkedAt) || typeof ok !== 'boolean') return null
    if (count !== null && !isCount(count)) return null
    return { count, checkedAt, ok }
  } catch {
    return null
  }
}

export function createStarCounter({ fetcher, store, now }: StarCounterOptions): StarCounter {
  const inflight = new Map<string, Promise<number | null>>()

  const read = (repository: Repository): Entry | null => {
    try {
      return parseEntry(store?.getItem(keyOf(repository)) ?? null)
    } catch {
      return null
    }
  }

  const write = (repository: Repository, entry: Entry): void => {
    try {
      store?.setItem(keyOf(repository), JSON.stringify(entry))
    } catch {
      return
    }
  }

  const ask = async (url: string, extract: (body: unknown) => unknown): Promise<number | null> => {
    try {
      const response = await fetcher(url, { headers: { Accept: 'application/vnd.github+json' } })
      if (!response.ok) return null
      const stars = extract(await response.json())
      return isCount(stars) ? stars : null
    } catch {
      return null
    }
  }

  const request = async (repository: Repository, previous: Entry | null): Promise<number | null> => {
    const slug = `${repository.owner}/${repository.name}`
    const count =
      (await ask(`https://api.github.com/repos/${slug}`, (body) => field(body, 'stargazers_count'))) ??
      (await ask(`https://api.github.com/search/repositories?q=repo:${slug}&per_page=1`, (body) => fromSearch(body, slug)))
    if (count !== null) {
      write(repository, { count, checkedAt: now(), ok: true })
      return count
    }
    write(repository, { count: previous?.count ?? null, checkedAt: now(), ok: false })
    return previous?.count ?? null
  }

  return {
    cached: (repository) => read(repository)?.count ?? null,
    refresh: (repository) => {
      const previous = read(repository)
      if (previous && now() - previous.checkedAt < (previous.ok ? STARS_TTL_MS : STARS_RETRY_MS)) {
        return Promise.resolve(previous.count)
      }
      const key = keyOf(repository)
      const running = inflight.get(key)
      if (running) return running
      const started = request(repository, previous).finally(() => inflight.delete(key))
      inflight.set(key, started)
      return started
    },
  }
}
