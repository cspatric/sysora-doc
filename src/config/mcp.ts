import { MCP_PATH } from '../lib/mcpClients.ts'

export interface EndpointInput {
  origin: string
  configured: string | undefined
  development: boolean
}

export function resolveEndpoint({ origin, configured, development }: EndpointInput): string | null {
  const url = configured?.trim()
  if (url) return url
  return development ? `${origin}${MCP_PATH}` : null
}

export function mcpEndpoint(): string | null {
  return resolveEndpoint({
    origin: window.location.origin,
    configured: import.meta.env.VITE_MCP_URL,
    development: import.meta.env.DEV,
  })
}
