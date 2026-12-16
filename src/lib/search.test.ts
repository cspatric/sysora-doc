import { describe, expect, it } from 'vitest'
import { buildRecords, createIndex, excerpt, runSearch } from './search'

const index = createIndex(
  buildRecords([
    {
      path: '/cli',
      title: 'Command line',
      markdown: '# Command line\n\n## health\n\nThe probe reads the status file and exits non-zero when it is stale.\n\n## snapshot\n\nCollects twice, one second apart.',
    },
    {
      path: '/deployment',
      title: 'Deployment',
      markdown: '# Deployment\n\n## Kubernetes\n\nA DaemonSet observes each node.',
    },
  ]),
)

describe('runSearch', () => {
  it('finds a section by a word in its body', () => {
    const hits = runSearch(index, 'stale')
    expect(hits[0]).toMatchObject({ path: '/cli', heading: 'health', anchor: 'health' })
  })

  it('matches prefixes', () => {
    expect(runSearch(index, 'daemon')[0]?.path).toBe('/deployment')
  })

  it('ignores very short queries', () => {
    expect(runSearch(index, 'a')).toEqual([])
  })
})

describe('excerpt', () => {
  it('marks matching terms', () => {
    const fragments = excerpt('The probe reads the status file', ['status'])
    expect(fragments.filter((fragment) => fragment.hit).map((fragment) => fragment.text)).toEqual(['status'])
    expect(fragments.map((fragment) => fragment.text).join('')).toBe('The probe reads the status file')
  })

  it('adds ellipses when the text is cut', () => {
    const long = `${'word '.repeat(60)}needle ${'tail '.repeat(60)}`
    const fragments = excerpt(long, ['needle'])
    expect(fragments[0]?.text).toBe('…')
    expect(fragments.at(-1)?.text).toBe('…')
  })
})
