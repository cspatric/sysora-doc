export interface LinkContext {
  routes: ReadonlyMap<string, string>
  repository: string
  branch: string
}

export type ResolvedLink =
  | { kind: 'anchor'; hash: string }
  | { kind: 'internal'; to: string }
  | { kind: 'external'; href: string }

const SCHEME = /^([a-z][a-z0-9+.-]*:|\/\/)/i
const HAS_EXTENSION = /\.[a-z0-9]+$/i
const EXTENSIONLESS_FILES = new Set(['LICENSE', 'NOTICE', 'Makefile', 'Dockerfile', 'CODEOWNERS'])

function normalize(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      parts.pop()
      continue
    }
    parts.push(part)
  }
  return parts.join('/')
}

function directoryOf(source: string): string {
  const slash = source.lastIndexOf('/')
  return slash === -1 ? '' : source.slice(0, slash)
}

export function resolveLink(href: string, from: string, context: LinkContext): ResolvedLink {
  if (href.startsWith('#')) return { kind: 'anchor', hash: href }
  if (SCHEME.test(href)) return { kind: 'external', href }

  const hashAt = href.indexOf('#')
  const rawPath = hashAt === -1 ? href : href.slice(0, hashAt)
  const hash = hashAt === -1 ? '' : href.slice(hashAt)
  const target = normalize(rawPath.startsWith('/') ? rawPath : `${directoryOf(from)}/${rawPath}`)

  const route = context.routes.get(target) ?? context.routes.get(`${target}/README.md`)
  if (route !== undefined) return { kind: 'internal', to: `${route}${hash}` }

  const name = target.slice(target.lastIndexOf('/') + 1)
  const isDirectory = rawPath.endsWith('/') || !(HAS_EXTENSION.test(name) || EXTENSIONLESS_FILES.has(name))
  const mode = isDirectory ? 'tree' : 'blob'
  return { kind: 'external', href: `${context.repository}/${mode}/${context.branch}/${target}${hash}` }
}
