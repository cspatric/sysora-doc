import { describe, expect, it } from 'vitest'
import { resolveLink, type LinkContext } from './links'

const context: LinkContext = {
  repository: 'https://github.com/cspatric/sysora',
  branch: 'main',
  routes: new Map([
    ['README.md', '/'],
    ['docs/cli.md', '/cli'],
    ['docs/adr/README.md', '/adr'],
    ['docs/adr/0004-host-model-memory-budget.md', '/adr/0004-host-model-memory-budget'],
    ['crates/models/README.md', '/crates/models'],
  ]),
}

describe('resolveLink', () => {
  it('keeps in-page anchors', () => {
    expect(resolveLink('#quick-start', 'README.md', context)).toEqual({ kind: 'anchor', hash: '#quick-start' })
  })

  it('leaves absolute urls alone', () => {
    expect(resolveLink('https://keepachangelog.com/en/1.1.0/', 'CHANGELOG.md', context)).toEqual({
      kind: 'external',
      href: 'https://keepachangelog.com/en/1.1.0/',
    })
  })

  it('resolves a sibling document with a fragment', () => {
    expect(resolveLink('docs/cli.md#health', 'README.md', context)).toEqual({ kind: 'internal', to: '/cli#health' })
  })

  it('resolves parent directory references', () => {
    expect(resolveLink('../0004-host-model-memory-budget.md', 'docs/adr/template.md', context)).toEqual({
      kind: 'external',
      href: 'https://github.com/cspatric/sysora/blob/main/docs/0004-host-model-memory-budget.md',
    })
    expect(resolveLink('0004-host-model-memory-budget.md', 'docs/adr/README.md', context)).toEqual({
      kind: 'internal',
      to: '/adr/0004-host-model-memory-budget',
    })
    expect(resolveLink('../cli.md', 'docs/adr/README.md', context)).toEqual({ kind: 'internal', to: '/cli' })
  })

  it('maps a directory to its readme when the readme is a page', () => {
    expect(resolveLink('crates/models', 'README.md', context)).toEqual({ kind: 'internal', to: '/crates/models' })
    expect(resolveLink('adr/', 'docs/README.md', context)).toEqual({ kind: 'internal', to: '/adr' })
  })

  it('sends files outside the site to the repository', () => {
    expect(resolveLink('../LICENSE', 'docs/README.md', context)).toEqual({
      kind: 'external',
      href: 'https://github.com/cspatric/sysora/blob/main/LICENSE',
    })
    expect(resolveLink('Sysora.md', 'README.md', context)).toEqual({
      kind: 'external',
      href: 'https://github.com/cspatric/sysora/blob/main/Sysora.md',
    })
  })

  it('sends directories without a readme page to the repository tree', () => {
    expect(resolveLink('deploy/kubernetes/', 'README.md', context)).toEqual({
      kind: 'external',
      href: 'https://github.com/cspatric/sysora/tree/main/deploy/kubernetes',
    })
  })
})
