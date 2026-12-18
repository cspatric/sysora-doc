export interface PageEntry {
  source: string
  title: string
}

export interface NavItem {
  source: string
  path: string
  label: string
  title: string
}

export interface NavSection {
  title: string
  items: NavItem[]
}

export interface Navigation {
  sections: NavSection[]
  pages: NavItem[]
  pageByPath: ReadonlyMap<string, NavItem>
  pageBySource: ReadonlyMap<string, NavItem>
  routesBySource: ReadonlyMap<string, string>
  findPage: (pathname: string) => NavItem | undefined
  legacyPath: (pathname: string) => string | undefined
  neighbours: (page: NavItem) => { previous: NavItem | null; next: NavItem | null }
}

type Entry = string | readonly [source: string, label: string]

interface SectionSpec {
  title: string
  entries: Entry[]
}

const HIDDEN: readonly RegExp[] = [/^docs\/adr\//]

const CRATE_ORDER = [
  'crates/telemetry/README.md',
  'crates/event-engine/README.md',
  'crates/host/README.md',
  'crates/cloud/README.md',
  'crates/collectors/README.md',
  'crates/models/README.md',
  'crates/observers/README.md',
  'crates/agent/README.md',
  'crates/prompt/README.md',
  'crates/cli/README.md',
  'ml/README.md',
]

export const DOCS_ROOT = '/docs'

export function isDocsPath(pathname: string): boolean {
  const lowered = pathname.toLowerCase()
  return lowered === DOCS_ROOT || lowered.startsWith(`${DOCS_ROOT}/`)
}

function relativeRoute(source: string): string {
  if (source === 'README.md') return ''
  if (source === 'docs/README.md') return '/documentation'
  if (source === 'SECURITY.md') return '/security-policy'
  if (source === 'ml/README.md') return '/crates/ml'
  if (source === 'packages/npm/README.md') return '/packages/npm'
  if (source === 'packages/npm/sysora/README.md') return '/packages/sysora'

  const crate = source.match(/^crates\/([^/]+)\/README\.md$/)
  if (crate) return `/crates/${crate[1]}`

  const pack = source.match(/^models\/([^/]+)\/README\.md$/)
  if (pack) return `/models/${pack[1]}`

  const stripped = source.replace(/^docs\//, '').replace(/\.md$/, '')
  return `/${stripped.toLowerCase()}`
}

export function routeFor(source: string): string {
  return `${DOCS_ROOT}${relativeRoute(source)}`
}

const SECTIONS: readonly SectionSpec[] = [
  {
    title: 'Introduction',
    entries: [
      ['README.md', 'Overview'],
      ['docs/README.md', 'Documentation guide'],
      ['docs/vision.md', 'Vision'],
    ],
  },
  {
    title: 'Concepts',
    entries: [
      'docs/architecture.md',
      'docs/observability.md',
      'docs/observers.md',
      'docs/models.md',
      ['models/sysora-trained/README.md', 'Trained model pack'],
      ['docs/third-party-models.md', 'Third-party models'],
    ],
  },
  {
    title: 'Running the agent',
    entries: [
      'docs/configuration.md',
      ['docs/cli.md', 'Command line'],
      'docs/recording.md',
      'docs/evaluation.md',
      'docs/training.md',
      'docs/deployment.md',
    ],
  },
  {
    title: 'Security and delivery',
    entries: [
      ['docs/security.md', 'Security and remediation'],
      'docs/threat-model.md',
      ['docs/distribution.md', 'Distribution'],
      'docs/releasing.md',
      'docs/roadmap.md',
    ],
  },
  {
    title: 'Proposals',
    entries: [
      'docs/gap-analysis.md',
      ['docs/autonomy.md', 'Autonomy architecture'],
      ['docs/budgets.md', 'Budgets'],
      ['docs/agent-runtime.md', 'Agent runtime'],
      ['docs/modules.md', 'Modules'],
      'docs/research-plan.md',
      'docs/related-work.md',
      ['docs/naming.md', 'Naming'],
      ['docs/model-training-plan.md', 'Model training plan'],
    ],
  },
  { title: 'Crates', entries: CRATE_ORDER },
  {
    title: 'Packages',
    entries: [['packages/npm/sysora/README.md', 'npm launcher'], 'packages/npm/README.md'],
  },
  {
    title: 'Project',
    entries: ['CHANGELOG.md', 'CONTRIBUTING.md', ['SECURITY.md', 'Security policy']],
  },
]

export function isHidden(source: string): boolean {
  return HIDDEN.some((pattern) => pattern.test(source))
}

export function createNavigation(all: PageEntry[]): Navigation {
  const entries = all.filter((page) => !isHidden(page.source))
  const titles = new Map(entries.map((page) => [page.source, page.title]))

  const toItem = (entry: Entry): NavItem | null => {
    const [source, label] = typeof entry === 'string' ? [entry, undefined] : entry
    const title = titles.get(source)
    if (title === undefined) return null
    return { source, path: routeFor(source), label: label ?? title, title }
  }

  const sections: NavSection[] = SECTIONS.map((spec) => ({
      title: spec.title,
      items: spec.entries.map(toItem).filter((item): item is NavItem => item !== null),
    }))
    .filter((section) => section.items.length > 0)

  const placed = new Set(sections.flatMap((section) => section.items.map((item) => item.source)))
  const leftovers = entries
    .filter((page) => !placed.has(page.source))
    .map((page) => toItem(page.source))
    .filter((item): item is NavItem => item !== null)
  if (leftovers.length > 0) sections.push({ title: 'More', items: leftovers })

  const pages = sections.flatMap((section) => section.items)
  const pageByPath = new Map(pages.map((page) => [page.path, page]))
  const pageBySource = new Map(pages.map((page) => [page.source, page]))
  const routesBySource = new Map(pages.map((page) => [page.source, page.path]))

  const findPage = (pathname: string): NavItem | undefined => {
    const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
    return pageByPath.get(trimmed.toLowerCase())
  }

  const legacyPath = (pathname: string): string | undefined => {
    if (pathname === '/' || isDocsPath(pathname)) return undefined
    return findPage(`${DOCS_ROOT}${pathname}`)?.path
  }

  return {
    sections,
    pages,
    pageByPath,
    pageBySource,
    routesBySource,
    findPage,
    legacyPath,
    neighbours: (page) => {
      const at = pages.findIndex((candidate) => candidate.source === page.source)
      return { previous: pages[at - 1] ?? null, next: pages[at + 1] ?? null }
    },
  }
}
