import { describe, expect, it } from 'vitest'
import { MESSAGES } from '../src/i18n/messages.ts'
import { buildSetupPrompt } from '../src/lib/setupPrompt.ts'
import { DocumentStore } from './documents.ts'
import { INSTALL_METHODS, installGuide } from './install.ts'

const store = new DocumentStore()

describe('installGuide', () => {
  it.each(INSTALL_METHODS)('builds the %s guide from sections that exist in the docs', (method) => {
    const guide = installGuide(store, method)
    expect(guide).toContain(`commit ${store.manifest.commit}`)
    expect(guide.length).toBeGreaterThan(400)
  })

  it('tells the agent what is published and what is not', () => {
    const guide = installGuide(store, 'overview')
    expect(guide).toContain('dist-tag `next`')
    expect(guide).toContain('It is not on crates.io')
    expect(guide).toContain(`ghcr.io/cspatric/sysora:${store.manifest.version}`)
  })

  it('warns that the dist-tag can be older than the snapshot', () => {
    const { version } = store.manifest
    const overview = installGuide(store, 'overview')
    expect(overview).toContain('## Check the version the tag gives you')
    expect(overview).toContain('npm view sysora@next version')
    expect(installGuide(store, 'npm')).toContain(`If the first command does not print ${version}`)
  })

  it('treats the model pack as optional and points at the docs', () => {
    const overview = installGuide(store, 'overview')
    expect(overview).toContain('Models are optional')
    expect(overview).toContain('models/sysora-trained/README.md')
    expect(overview).toContain('sysora models install models/sysora-trained')
    expect(store.find('models/sysora-trained/README.md')).toBeDefined()
  })

  it('does not repeat that no trained model exists', () => {
    expect(installGuide(store, 'overview')).not.toContain('predates the pack')
  })

  it('names the npm command and the service caveat', () => {
    const guide = installGuide(store, 'npm')
    expect(guide).toContain('npm install -g sysora')
    expect(guide).toContain('@next')
    expect(guide).toMatch(/MemoryDenyWriteExecute/)
  })

  it('builds the download commands of the release tarball from the manifest', () => {
    const guide = installGuide(store, 'release-binary')
    const { repository, version } = store.manifest
    expect(guide).toContain(`${repository}/releases/download/v${version}/sysora-v${version}-$ARCH-unknown-linux-musl.tar.gz`)
    expect(guide).toContain('sha256sum --check')
  })

  it('downloads the same files as the setup prompt of the landing page', () => {
    const { repository, version } = store.manifest
    const guide = installGuide(store, 'release-binary')
    const prompt = buildSetupPrompt(MESSAGES.en.setup.prompt, { repository, version })
    const base = `${repository}/releases/download/v${version}`
    const archive = `sysora-v${version}-$ARCH-unknown-linux-musl.tar.gz`
    expect(guide).toContain(`${base}/${archive}`)
    expect(prompt).toContain(`BASE=${base}`)
    for (const text of [archive, `${archive}.sha256`, 'sha256sum --check']) {
      expect(guide).toContain(text)
      expect(prompt).toContain(text)
    }
  })

  it('pins the library dependency to the documented commit', () => {
    const guide = installGuide(store, 'rust-library')
    const { repository, commit } = store.manifest
    expect(guide).toContain(`sysora-agent = { git = "${repository}", rev = "${commit}" }`)
    expect(guide).toContain(`sysora-observers = { git = "${repository}", rev = "${commit}" }`)
    expect(guide).toContain('publish = false')
  })

  it('quotes the build steps of the readme for the binary', () => {
    expect(installGuide(store, 'binary')).toContain('cargo build --release -p sysora-cli')
  })

  it('quotes the manifests for kubernetes', () => {
    expect(installGuide(store, 'kubernetes')).toContain('kubectl apply -k deploy/kubernetes')
  })
})

describe('DocumentStore.find', () => {
  it.each([
    ['docs/cli.md', 'docs/cli.md'],
    ['/docs/cli', 'docs/cli.md'],
    ['/cli', 'docs/cli.md'],
    ['docs/cli', 'docs/cli.md'],
    ['cli', 'docs/cli.md'],
    ['Command line', 'docs/cli.md'],
    ['crates/agent/README.md', 'crates/agent/README.md'],
  ])('finds %s', (reference, source) => {
    expect(store.find(reference)?.source).toBe(source)
  })

  it('does not serve the decision records', () => {
    expect(store.find('0004')).toBeUndefined()
    expect(store.find('docs/adr/0004-host-model-memory-budget.md')).toBeUndefined()
    expect(() => store.read('docs/adr/0004-host-model-memory-budget.md')).toThrow()
    expect(store.pages.some((page) => page.source.startsWith('docs/adr/'))).toBe(false)
  })

  it('refuses paths that are not documents', () => {
    expect(store.find('../package.json')).toBeUndefined()
    expect(() => store.read('../package.json')).toThrow()
  })
})

describe('DocumentStore.search', () => {
  it('returns sources that read_doc accepts', () => {
    const hits = store.search('status file probe')
    expect(hits.length).toBeGreaterThan(0)
    for (const hit of hits) expect(store.find(hit.source)).toBeDefined()
  })

  it('never returns a decision record', () => {
    for (const query of ['memory budget', 'monorepo', 'observers']) {
      for (const hit of store.search(query, 20)) expect(hit.source.startsWith('docs/adr/')).toBe(false)
    }
  })
})
