import { parseArgs } from 'node:util'

export interface HttpMode {
  kind: 'http'
  host: string
  port: number
  allowedHosts: string[]
  allowedOrigins: string[]
}

export type Mode = { kind: 'stdio' } | { kind: 'help' } | HttpMode

export const DEFAULT_HOST = '127.0.0.1'
export const DEFAULT_PORT = 8787

export const USAGE = [
  'Usage: node mcp/server.ts [options]',
  '',
  'Serves the Sysora documentation to AI agents over the Model Context Protocol.',
  'Without options it talks over stdio, which is what a client that launches the command expects.',
  '',
  'Options:',
  '  --http                  Serve streamable HTTP at /mcp instead of stdio',
  `  --host <address>        Address to bind, default ${DEFAULT_HOST} (MCP_HOST)`,
  `  --port <number>         Port to listen on, default ${DEFAULT_PORT} (MCP_PORT or PORT)`,
  '  --allowed-host <name>   Name the server may be reached by, repeatable (MCP_ALLOWED_HOSTS)',
  '  --allowed-origin <url>  Browser origin that may call the server, repeatable (MCP_ALLOWED_ORIGINS)',
  '  -h, --help              Show this help',
  '',
  'MCP_TRANSPORT=http is the same as --http. Pass "*" to --allowed-host or --allowed-origin to turn that check off.',
].join('\n')

function list(value: string | undefined): string[] {
  return (value ?? '').split(/[\s,]+/).filter((entry) => entry !== '')
}

function portOf(value: string): number {
  const port = Number(value)
  if (!/^\d+$/.test(value) || port > 65535) throw new Error(`The port must be an integer from 0 to 65535, got "${value}".`)
  return port
}

export function parseOptions(args: readonly string[], env: Readonly<Record<string, string | undefined>>): Mode {
  const { values } = parseArgs({
    args: [...args],
    allowPositionals: false,
    strict: true,
    options: {
      http: { type: 'boolean' },
      host: { type: 'string' },
      port: { type: 'string' },
      'allowed-host': { type: 'string', multiple: true },
      'allowed-origin': { type: 'string', multiple: true },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help) return { kind: 'help' }

  const http = values.http === true || env['MCP_TRANSPORT'] === 'http'
  if (!http) {
    const stray = values.host ?? values.port ?? values['allowed-host'] ?? values['allowed-origin']
    if (stray !== undefined) throw new Error('--host, --port, --allowed-host and --allowed-origin need --http.')
    return { kind: 'stdio' }
  }

  return {
    kind: 'http',
    host: values.host ?? env['MCP_HOST'] ?? DEFAULT_HOST,
    port: portOf(values.port ?? env['MCP_PORT'] ?? env['PORT'] ?? String(DEFAULT_PORT)),
    allowedHosts: [...(values['allowed-host'] ?? []), ...list(env['MCP_ALLOWED_HOSTS'])],
    allowedOrigins: [...(values['allowed-origin'] ?? []), ...list(env['MCP_ALLOWED_ORIGINS'])],
  }
}
