import { describe, expect, it } from 'vitest'
import {
  STARS_RETRY_MS,
  STARS_TTL_MS,
  createStarCounter,
  formatCount,
  parseRepository,
  type StarFetcher,
  type StarStore,
} from './stars.ts'

const repository = { owner: 'cspatric', name: 'sysora' }

function memoryStore(initial: Record<string, string> = {}): StarStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  }
}

function setup(responses: Array<{ ok?: boolean; body?: unknown } | 'reject'>, store: StarStore | null = memoryStore()) {
  let clock = 1_000_000
  const calls: string[] = []
  const fetcher: StarFetcher = (url) => {
    calls.push(url)
    const next = responses.shift() ?? { ok: false }
    if (next === 'reject') return Promise.reject(new Error('offline'))
    return Promise.resolve({ ok: next.ok ?? true, json: () => Promise.resolve(next.body) })
  }
  const counter = createStarCounter({ fetcher, store, now: () => clock })
  return { counter, calls, store, advance: (ms: number) => void (clock += ms) }
}

describe('parseRepository', () => {
  it.each([
    ['https://github.com/cspatric/sysora', 'cspatric', 'sysora'],
    ['https://github.com/cspatric/sysora/', 'cspatric', 'sysora'],
    ['https://github.com/cspatric/sysora.git', 'cspatric', 'sysora'],
    ['  https://github.com/a-b/c_d.e  ', 'a-b', 'c_d.e'],
  ])('reads %s', (url, owner, name) => {
    expect(parseRepository(url)).toEqual({ owner, name })
  })

  it.each([
    'https://example.com/cspatric/sysora',
    'http://github.com/cspatric/sysora',
    'https://github.com/cspatric',
    'https://github.com/cspatric/sysora/issues',
    'https://github.com/cspatric/sysora?tab=readme',
    'github.com/cspatric/sysora',
    '',
  ])('rejects %s', (url) => {
    expect(parseRepository(url)).toBeNull()
  })
})

describe('formatCount', () => {
  it.each([
    [0, '0'],
    [58, '58'],
    [999, '999'],
    [1000, '1k'],
    [1234, '1.2k'],
    [1999, '1.9k'],
    [9999, '9.9k'],
    [10_000, '10k'],
    [54_321, '54k'],
    [999_999, '999k'],
    [1_000_000, '1M'],
    [1_250_000, '1.2M'],
  ])('writes %i as %s', (count, text) => {
    expect(formatCount(count)).toBe(text)
  })
})

describe('createStarCounter', () => {
  it('reads the star count from the GitHub API and remembers it', async () => {
    const store = memoryStore()
    const { counter, calls } = setup([{ body: { stargazers_count: 58 } }], store)
    expect(counter.cached(repository)).toBeNull()
    expect(await counter.refresh(repository)).toBe(58)
    expect(calls).toEqual(['https://api.github.com/repos/cspatric/sysora'])
    expect(counter.cached(repository)).toBe(58)
    expect(JSON.parse(store.data.get('sysora-docs-stars-v2:cspatric/sysora') ?? 'null')).toMatchObject({ count: 58, ok: true })
  })

  it('does not ask again while the stored answer is fresh', async () => {
    const { counter, calls, advance } = setup([{ body: { stargazers_count: 58 } }, { body: { stargazers_count: 60 } }])
    await counter.refresh(repository)
    advance(STARS_TTL_MS - 1)
    expect(await counter.refresh(repository)).toBe(58)
    expect(calls).toHaveLength(1)
    advance(2)
    expect(await counter.refresh(repository)).toBe(60)
    expect(calls).toHaveLength(2)
  })

  it('shares one request between callers that ask at the same time', async () => {
    const { counter, calls } = setup([{ body: { stargazers_count: 7 } }])
    const answers = await Promise.all([counter.refresh(repository), counter.refresh(repository)])
    expect(answers).toEqual([7, 7])
    expect(calls).toHaveLength(1)
  })

  it('keeps the last known count when the request fails and retries sooner', async () => {
    const { counter, calls, advance } = setup([
      { body: { stargazers_count: 58 } },
      { ok: false },
      { ok: false },
      { body: { stargazers_count: 61 } },
    ])
    await counter.refresh(repository)
    advance(STARS_TTL_MS + 1)
    expect(await counter.refresh(repository)).toBe(58)
    expect(counter.cached(repository)).toBe(58)
    advance(STARS_RETRY_MS - 1)
    expect(await counter.refresh(repository)).toBe(58)
    expect(calls).toHaveLength(3)
    advance(2)
    expect(await counter.refresh(repository)).toBe(61)
  })

  it('falls back to the search endpoint when the repository endpoint is rate limited', async () => {
    const { counter, calls } = setup([
      { ok: false },
      { body: { items: [{ full_name: 'CSPatric/Sysora', stargazers_count: 3 }] } },
    ])
    expect(await counter.refresh(repository)).toBe(3)
    expect(calls).toEqual([
      'https://api.github.com/repos/cspatric/sysora',
      'https://api.github.com/search/repositories?q=repo:cspatric/sysora&per_page=1',
    ])
    expect(counter.cached(repository)).toBe(3)
  })

  it.each([
    ['another repository', { items: [{ full_name: 'cspatric/other', stargazers_count: 9 }] }],
    ['no match', { items: [] }],
    ['a body without items', {}],
    ['a text count', { items: [{ full_name: 'cspatric/sysora', stargazers_count: '3' }] }],
  ])('ignores a search answer with %s', async (_name, body) => {
    const { counter } = setup([{ ok: false }, { body }])
    expect(await counter.refresh(repository)).toBeNull()
  })

  it('does not search when the repository endpoint answers', async () => {
    const { counter, calls } = setup([{ body: { stargazers_count: 3 } }])
    await counter.refresh(repository)
    expect(calls).toHaveLength(1)
  })

  it('answers null when nothing is known and the network is down', async () => {
    const { counter } = setup(['reject'])
    expect(await counter.refresh(repository)).toBeNull()
    expect(counter.cached(repository)).toBeNull()
  })

  it.each([
    ['a missing field', {}],
    ['a text count', { stargazers_count: '58' }],
    ['a negative count', { stargazers_count: -1 }],
    ['a fractional count', { stargazers_count: 1.5 }],
    ['a body that is not an object', 58],
    ['a null body', null],
  ])('ignores %s', async (_name, body) => {
    const { counter } = setup([{ body }])
    expect(await counter.refresh(repository)).toBeNull()
  })

  it('works without a store', async () => {
    const { counter, calls } = setup([{ body: { stargazers_count: 3 } }, { body: { stargazers_count: 4 } }], null)
    expect(counter.cached(repository)).toBeNull()
    expect(await counter.refresh(repository)).toBe(3)
    expect(await counter.refresh(repository)).toBe(4)
    expect(calls).toHaveLength(2)
  })

  it('survives a store that throws', async () => {
    const broken: StarStore = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    const { counter } = setup([{ body: { stargazers_count: 9 } }], broken)
    expect(counter.cached(repository)).toBeNull()
    expect(await counter.refresh(repository)).toBe(9)
  })

  it.each(['not json', '{"count":5}', '{"count":"5","checkedAt":1,"ok":true}', '[]', 'null', '{"count":-3,"checkedAt":1,"ok":true}'])(
    'ignores a stored value that is %s',
    async (raw) => {
      const store = memoryStore({ 'sysora-docs-stars-v2:cspatric/sysora': raw })
      const { counter, calls } = setup([{ body: { stargazers_count: 2 } }], store)
      expect(counter.cached(repository)).toBeNull()
      expect(await counter.refresh(repository)).toBe(2)
      expect(calls).toHaveLength(1)
    },
  )

  it('keeps repositories apart, ignoring the case of the name', async () => {
    const { counter, calls } = setup([{ body: { stargazers_count: 1 } }, { body: { stargazers_count: 2 } }])
    expect(await counter.refresh(repository)).toBe(1)
    expect(await counter.refresh({ owner: 'CSPatric', name: 'Sysora' })).toBe(1)
    expect(await counter.refresh({ owner: 'cspatric', name: 'other' })).toBe(2)
    expect(calls).toHaveLength(2)
  })
})
