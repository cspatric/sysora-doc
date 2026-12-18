export const SERVER_NAME = 'sysora-docs'
export const MCP_PATH = '/mcp'
export const DOCS_REPOSITORY = 'https://github.com/cspatric/sysora-doc'
export const SERVER_SETTINGS = 'Server settings'
export const CLONE_COMMAND = `git clone ${DOCS_REPOSITORY} && cd sysora-doc && npm ci`
export const LOCAL_HTTP_COMMAND = 'npm run mcp:http'
export const LOCAL_HTTP_ENDPOINT = 'http://127.0.0.1:8787/mcp'
export const ENTRY_PATH = '/absolute/path/to/sysora-doc/mcp/server.ts'

export const CLIENTS = ['claude-code', 'cursor', 'vscode', 'claude-desktop', 'other'] as const

export type ClientId = (typeof CLIENTS)[number]
export type SnippetLanguage = 'bash' | 'json' | 'text'
export type Target = { transport: 'remote'; endpoint: string } | { transport: 'local' }

export interface Snippet {
  destination: string
  language: SnippetLanguage
  code: string
}

export const CLIENT_NAMES: Record<Exclude<ClientId, 'other'>, string> = {
  'claude-code': 'Claude Code',
  cursor: 'Cursor',
  vscode: 'VS Code',
  'claude-desktop': 'Claude Desktop',
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const STDIO_SERVER = { command: 'node', args: [ENTRY_PATH] }

function json(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

function isPlainHttpBeyondLoopback(endpoint: string): boolean {
  try {
    const url = new URL(endpoint)
    return url.protocol === 'http:' && !LOOPBACK_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

function claudeCode(target: Target): Snippet {
  const code =
    target.transport === 'remote'
      ? `claude mcp add --scope user --transport http ${SERVER_NAME} ${target.endpoint}`
      : `claude mcp add --scope user ${SERVER_NAME} -- node "$PWD/mcp/server.ts"`
  return { destination: 'Terminal', language: 'bash', code }
}

function cursor(target: Target): Snippet {
  const server = target.transport === 'remote' ? { url: target.endpoint } : STDIO_SERVER
  return { destination: '.cursor/mcp.json', language: 'json', code: json({ mcpServers: { [SERVER_NAME]: server } }) }
}

function vscode(target: Target): Snippet {
  const server =
    target.transport === 'remote' ? { type: 'http', url: target.endpoint } : { type: 'stdio', ...STDIO_SERVER }
  return { destination: '.vscode/mcp.json', language: 'json', code: json({ servers: { [SERVER_NAME]: server } }) }
}

function claudeDesktop(target: Target): Snippet {
  const bridge =
    target.transport === 'remote'
      ? {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            target.endpoint,
            ...(isPlainHttpBeyondLoopback(target.endpoint) ? ['--allow-http'] : []),
          ],
        }
      : STDIO_SERVER
  return {
    destination: 'claude_desktop_config.json',
    language: 'json',
    code: json({ mcpServers: { [SERVER_NAME]: bridge } }),
  }
}

function other(target: Target): Snippet {
  const code =
    target.transport === 'remote'
      ? [`url        ${target.endpoint}`, 'transport  streamable HTTP', 'auth       none'].join('\n')
      : [
          'stdio',
          '  command  node',
          `  args     ${ENTRY_PATH}`,
          '',
          `http, after ${LOCAL_HTTP_COMMAND}`,
          `  url      ${LOCAL_HTTP_ENDPOINT}`,
        ].join('\n')
  return { destination: SERVER_SETTINGS, language: 'text', code }
}

export function snippetFor(client: ClientId, target: Target): Snippet {
  switch (client) {
    case 'claude-code':
      return claudeCode(target)
    case 'cursor':
      return cursor(target)
    case 'vscode':
      return vscode(target)
    case 'claude-desktop':
      return claudeDesktop(target)
    case 'other':
      return other(target)
  }
}

export function transportsFor(endpoint: string | null): Target['transport'][] {
  return endpoint === null ? ['local'] : ['remote', 'local']
}
