import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const contentRoot = join(projectRoot, 'content')

const DOCUMENT_PATTERNS = [
  /^README\.md$/,
  /^CHANGELOG\.md$/,
  /^CONTRIBUTING\.md$/,
  /^SECURITY\.md$/,
  /^docs\/.+\.md$/,
  /^crates\/[^/]+\/README\.md$/,
  /^ml\/README\.md$/,
  /^models\/[^/]+\/README\.md$/,
  /^packages\/npm\/README\.md$/,
  /^packages\/npm\/sysora\/README\.md$/,
]

function usage() {
  console.error('Usage: npm run sync -- <path to a Sysora checkout> [ref]')
  console.error('The path can also come from SYSORA_REPO. The ref defaults to HEAD, and SYSORA_REF sets it, for example origin/main.')
  process.exit(2)
}

function git(source, args, options = {}) {
  return execFileSync('git', ['-C', source, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  })
}

function firstHeading(markdown) {
  let fence = null
  for (const line of markdown.split('\n')) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)
    if (marker) {
      if (fence === null) fence = marker[1]
      else if (line.trim().startsWith(fence)) fence = null
      continue
    }
    if (fence === null) {
      const heading = line.match(/^#\s+(.+?)\s*#*\s*$/)
      if (heading) return heading[1].replace(/`/g, '')
    }
  }
  return null
}

function workspaceMetadata(cargoToml) {
  const section = cargoToml.split(/^\[workspace\.package\]\s*$/m)[1]?.split(/^\[/m)[0] ?? ''
  const read = (key) => section.match(new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'm'))?.[1] ?? null
  return {
    version: read('version'),
    license: read('license'),
    repository: read('repository'),
  }
}

const argument = process.argv[2] ?? process.env.SYSORA_REPO
if (!argument) usage()
const source = resolve(argument)
const ref = process.argv[3] ?? process.env.SYSORA_REF ?? 'HEAD'

const head = git(source, ['rev-parse', '--verify', `${ref}^{commit}`]).trim()
const tracked = git(source, ['ls-tree', '-r', '--name-only', head])
  .split('\n')
  .filter((path) => DOCUMENT_PATTERNS.some((pattern) => pattern.test(path)))
  .sort()

rmSync(contentRoot, { recursive: true, force: true })

const pages = tracked.map((path) => {
  const markdown = git(source, ['show', `${head}:${path}`])
  const target = join(contentRoot, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, markdown)
  return { source: path, title: firstHeading(markdown) ?? path }
})

const metadata = workspaceMetadata(git(source, ['show', `${head}:Cargo.toml`]))
const manifest = {
  ...metadata,
  commit: head.slice(0, 7),
  branch: ref === 'HEAD' ? 'main' : ref.replace(/^origin\//, ''),
  pages,
}

writeFileSync(join(contentRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Synced ${pages.length} documents from ${source} at ${manifest.commit}`)
