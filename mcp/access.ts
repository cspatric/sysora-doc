import { isIP } from 'node:net'

export interface AccessPolicy {
  hosts: readonly string[]
  origins: readonly string[]
}

const HOST_HEADER = /^(\[[0-9a-f:.]+\]|[a-z0-9._-]+)(?::\d{1,5})?$/

export function hostnameOf(host: string): string | null {
  const match = HOST_HEADER.exec(host.trim().toLowerCase())
  const name = match?.[1]
  if (!name) return null
  return name.startsWith('[') ? name.slice(1, -1) : name
}

function isLocal(hostname: string): boolean {
  return hostname === 'localhost' || hostname.endsWith('.localhost') || isIP(hostname) !== 0
}

function listed(entry: string, hostname: string): boolean {
  const name = hostnameOf(entry)
  if (name === null) return false
  if (name.startsWith('.')) return hostname === name.slice(1) || hostname.endsWith(name)
  return name === hostname
}

export function hostAllowed(host: string | undefined, allowed: readonly string[]): boolean {
  if (allowed.includes('*')) return true
  if (host === undefined) return false
  const hostname = hostnameOf(host)
  if (hostname === null) return false
  return isLocal(hostname) || allowed.some((entry) => listed(entry, hostname))
}

export function originAllowed(origin: string | undefined, policy: AccessPolicy): boolean {
  if (origin === undefined || policy.origins.includes('*') || policy.origins.includes(origin)) return true
  try {
    return hostAllowed(new URL(origin).host, policy.hosts)
  } catch {
    return false
  }
}
