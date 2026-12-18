import { leadingQuote } from '../src/lib/markdown.ts'
import type { DocumentStore } from './documents.ts'

export const INSTALL_METHODS = [
  'overview',
  'npm',
  'release-binary',
  'binary',
  'rust-library',
  'docker',
  'kubernetes',
  'systemd',
] as const

export type InstallMethod = (typeof INSTALL_METHODS)[number]

interface Excerpt {
  source: string
  section: string
}

const TITLES: Record<InstallMethod, string> = {
  overview: 'ways to install and use it',
  npm: 'install the sysora command from npm',
  'release-binary': 'download the static binary of the pre-release',
  binary: 'build the sysora binary from source',
  'rust-library': 'depend on the crates from another Rust project',
  docker: 'run it in a container',
  kubernetes: 'run it as a DaemonSet',
  systemd: 'run it as a systemd service',
}

const NPM_EXCERPTS: Excerpt[] = [
  { source: 'packages/npm/sysora/README.md', section: 'install' },
  { source: 'packages/npm/sysora/README.md', section: 'running-as-a-service' },
]

const EXCERPTS: Record<Exclude<InstallMethod, 'overview' | 'npm' | 'rust-library' | 'release-binary'>, Excerpt[]> = {
  binary: [
    { source: 'README.md', section: 'quick-start' },
    { source: 'docs/cli.md', section: 'conventions' },
  ],
  docker: [
    { source: 'docs/deployment.md', section: 'containers-with-docker' },
    { source: 'docs/deployment.md', section: 'health-probes' },
  ],
  kubernetes: [
    { source: 'docs/deployment.md', section: 'kubernetes' },
    { source: 'docs/deployment.md', section: 'security-trade-offs-of-host-mounts' },
  ],
  systemd: [
    { source: 'docs/deployment.md', section: 'bare-metal-or-vm-with-systemd' },
    { source: 'docs/deployment.md', section: 'health-probes' },
  ],
}

const LIBRARY_EXCERPTS: Excerpt[] = [
  { source: 'README.md', section: 'crate-map' },
  { source: 'crates/agent/README.md', section: 'extending-the-agent' },
  { source: 'crates/agent/README.md', section: 'embedding' },
]

function include(store: DocumentStore, excerpt: Excerpt): string {
  const body = store.section(excerpt.source, excerpt.section)
  if (body === null) {
    throw new Error(`The documentation no longer has the section "${excerpt.section}" in ${excerpt.source}`)
  }
  return `*Source: ${excerpt.source}#${excerpt.section}*\n\n${body}`
}

function header(store: DocumentStore, method: InstallMethod): string {
  const { manifest } = store
  const status = leadingQuote(store.read('README.md'))
  const lines = [
    `# Sysora: ${TITLES[method]}`,
    '',
    `Documentation snapshot: Sysora ${manifest.version}, commit ${manifest.commit} of ${manifest.repository} (branch ${manifest.branch}).`,
  ]
  if (status) lines.push('', 'Project status, quoted from README.md:', '', ...status.split('\n').map((line) => `> ${line}`))
  return lines.join('\n')
}

function overview(store: DocumentStore): string {
  const tool = 'get_install_guide'
  const { version } = store.manifest
  return [
    '## Pick a method',
    '',
    `Sysora ${version} is a pre-release of the host agent. It is on GitHub as static binaries, on ghcr.io as a container image and on npm under the dist-tag \`next\`. It is not on crates.io, and nothing is signed: the published checksums detect a damaged download, not a tampered one. Call \`${tool}\` again with the method name for exact steps.`,
    '',
    '| `method` | Use it when | Where it stands |',
    '|---|---|---|',
    `| \`npm\` | you want the \`sysora\` command on a Linux x86_64 or aarch64 machine that has Node 20 or newer | \`npm install -g sysora@next\`, for interactive use and CI, not for services; the tag can be older than this snapshot |`,
    '| `release-binary` | you want the native binary with no Node and no toolchain | tarball and `.sha256` file on the GitHub release, x86_64 and aarch64, static musl |',
    '| `binary` | you want to build from the git checkout | cargo, Rust 1.88 or newer |',
    '| `rust-library` | your Rust program embeds the agent, an observer or a sink | git dependency, because the crates are not on crates.io |',
    `| \`docker\` | you run the agent in a container | \`ghcr.io/cspatric/sysora:${version}\`, amd64 and arm64 |`,
    '| `kubernetes` | you want one agent per node | manifests in `deploy/kubernetes`, not yet run on a cluster |',
    '| `systemd` | you run it as a service on a VM or bare metal | hardened unit in `deploy/systemd`, which must start the native binary and not the npm launcher |',
    '',
    '## Check the version the tag gives you',
    '',
    `The launcher and the native packages are published one at a time, so the dist-tag \`next\` can point to a build older than this snapshot (Sysora ${version}). An older build lacks the commands that came later, and \`docs/cli.md\` lists them. Compare \`npm view sysora@next version\` with ${version} before you rely on a command from these docs, and use \`release-binary\` or \`binary\` when the tag is behind.`,
    '',
    '## After installing',
    '',
    '1. `sysora version` prints the version and the build target.',
    '2. `sysora doctor` checks the configuration, detects the environment, runs every collector once and looks at the model pack. It makes no network call.',
    '3. `sysora config check` validates a configuration file, and `sysora config show` prints the effective one. Unknown keys are errors.',
    '4. Read the configuration reference with `read_doc` on `docs/configuration.md`, and the command reference on `docs/cli.md`.',
    '5. Models are optional, and the agent runs on its statistical detectors without a pack. From 0.1.0-alpha.3 the npm packages, the release tarballs and the container image carry the pack `sysora-trained`: three small models with Lab evidence only, so read `models/sysora-trained/README.md` with `read_doc` before relying on them. `sysora doctor` and `sysora models list` show whether the agent found it. A build from source has no pack, and `sysora models install models/sysora-trained` copies the one in the repository.',
    '',
    `Use \`search_docs\` for anything else. The snapshot above is ${store.manifest.repository}.`,
  ].join('\n')
}

function npmGuide(store: DocumentStore): string {
  const { version } = store.manifest
  return [
    '## Check what the tag installs',
    '',
    `The launcher and the native packages are published one at a time, so the dist-tag \`next\` can point to a build older than this snapshot (Sysora ${version}). An older build lacks the commands that came later, and \`docs/cli.md\` lists them.`,
    '',
    '```console',
    '$ npm view sysora@next version',
    '$ npm install -g sysora@next',
    '$ sysora version',
    '```',
    '',
    `If the first command does not print ${version}, the install gives an older build. The \`release-binary\` method installs ${version} itself.`,
    '',
    ...NPM_EXCERPTS.flatMap((excerpt) => [include(store, excerpt), '']),
  ].join('\n')
}

function releaseBinary(store: DocumentStore): string {
  const { repository, version } = store.manifest
  const tag = `v${version}`
  const base = `${repository}/releases/download/${tag}`
  const name = (arch: string) => `sysora-${tag}-${arch}-unknown-linux-musl`
  return [
    '## Download and check the tarball',
    '',
    `The release \`${tag}\` has one tarball per architecture, each with a \`.sha256\` file next to it. Pick \`x86_64\` or \`aarch64\` to match \`uname -m\`. The binary is static, so it runs on glibc and musl distributions alike.`,
    '',
    '```console',
    `$ ARCH=$(uname -m)`,
    `$ curl -fLO ${base}/sysora-${tag}-$ARCH-unknown-linux-musl.tar.gz`,
    `$ curl -fLO ${base}/sysora-${tag}-$ARCH-unknown-linux-musl.tar.gz.sha256`,
    `$ sha256sum --check sysora-${tag}-$ARCH-unknown-linux-musl.tar.gz.sha256`,
    `$ tar -xzf sysora-${tag}-$ARCH-unknown-linux-musl.tar.gz`,
    `$ cd sysora-${tag}-$ARCH-unknown-linux-musl`,
    '$ ./sysora version',
    '$ ./sysora doctor',
    '```',
    '',
    `The files are named like \`${name('x86_64')}.tar.gz\` and \`${name('aarch64')}.tar.gz\`. The tarball holds the binary, \`LICENSE\`, \`README.md\`, \`sysora.service\` and \`sysora.toml\`. Nothing is signed, so the checksum shows that the download is intact and not who published it.`,
    '',
    include(store, { source: 'docs/deployment.md', section: 'bare-metal-or-vm-with-systemd' }),
  ].join('\n')
}

function rustLibrary(store: DocumentStore): string {
  const { repository, commit } = store.manifest
  return [
    '## Add the dependency',
    '',
    'The workspace sets `publish = false`, so the crates are not on crates.io. Depend on them through git and pin a revision, because the API is not stable yet. Cargo finds each crate by its package name inside the repository.',
    '',
    '```toml',
    '[dependencies]',
    `sysora-agent = { git = "${repository}", rev = "${commit}" }`,
    `sysora-observers = { git = "${repository}", rev = "${commit}" }`,
    `sysora-telemetry = { git = "${repository}", rev = "${commit}" }`,
    '```',
    '',
    'The workspace needs Rust 1.88 or newer (edition 2024). Add other crates from the table below the same way. `sysora-observers` provides the `Observer` trait and the finding types of a custom observer, and `sysora-telemetry` provides `Timestamp` and the sample types that the agent API uses.',
    '',
    ...LIBRARY_EXCERPTS.flatMap((excerpt) => [include(store, excerpt), '']),
    'Read `crates/agent/README.md` with `read_doc` for records, vitals and the model pack, and `crates/agent/examples/custom_observer.rs` in the repository for a complete program.',
  ].join('\n')
}

export function installGuide(store: DocumentStore, method: InstallMethod): string {
  const parts = [header(store, method), '']

  if (method === 'overview') parts.push(overview(store))
  else if (method === 'npm') parts.push(npmGuide(store))
  else if (method === 'release-binary') parts.push(releaseBinary(store))
  else if (method === 'rust-library') parts.push(rustLibrary(store))
  else parts.push(...EXCERPTS[method].flatMap((excerpt) => [include(store, excerpt), '']))

  return parts.join('\n').trimEnd()
}
