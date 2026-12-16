import { describe, expect, it } from 'vitest'
import {
  CLIENTS,
  ENTRY_PATH,
  SERVER_NAME,
  snippetFor,
  transportsFor,
  type ClientId,
  type Snippet,
  type Target,
} from './mcpClients.ts'

const REMOTE: Target = { transport: 'remote', endpoint: 'https://docs.example.com/mcp' }
const LOCAL: Target = { transport: 'local' }

function all(target: Target): [ClientId, Snippet][] {
  return CLIENTS.map((client) => [client, snippetFor(client, target)])
}

describe('connection snippets', () => {
  it('builds the Claude Code command for a remote endpoint', () => {
    expect(snippetFor('claude-code', REMOTE).code).toBe(
      'claude mcp add --scope user --transport http sysora-docs https://docs.example.com/mcp',
    )
  })

  it('builds the Claude Code command for a local checkout', () => {
    expect(snippetFor('claude-code', LOCAL).code).toBe('claude mcp add --scope user sysora-docs -- node "$PWD/mcp/server.ts"')
  })

  it('writes valid JSON for every file based client', () => {
    for (const target of [REMOTE, LOCAL]) {
      for (const [client, snippet] of all(target)) {
        if (snippet.language !== 'json') continue
        expect(() => JSON.parse(snippet.code), `${client} ${target.transport}`).not.toThrow()
      }
    }
  })

  it('points the remote JSON snippets at the endpoint', () => {
    const cursor = JSON.parse(snippetFor('cursor', REMOTE).code)
    expect(cursor.mcpServers[SERVER_NAME]).toEqual({ url: 'https://docs.example.com/mcp' })

    const vscode = JSON.parse(snippetFor('vscode', REMOTE).code)
    expect(vscode.servers[SERVER_NAME]).toEqual({ type: 'http', url: 'https://docs.example.com/mcp' })
  })

  it('runs the server over stdio for a local checkout', () => {
    const cursor = JSON.parse(snippetFor('cursor', LOCAL).code)
    expect(cursor.mcpServers[SERVER_NAME]).toEqual({ command: 'node', args: [ENTRY_PATH] })

    const vscode = JSON.parse(snippetFor('vscode', LOCAL).code)
    expect(vscode.servers[SERVER_NAME]).toEqual({ type: 'stdio', command: 'node', args: [ENTRY_PATH] })

    const desktop = JSON.parse(snippetFor('claude-desktop', LOCAL).code)
    expect(desktop.mcpServers[SERVER_NAME]).toEqual({ command: 'node', args: [ENTRY_PATH] })
  })

  it('bridges a remote endpoint into Claude Desktop with mcp-remote', () => {
    const desktop = JSON.parse(snippetFor('claude-desktop', REMOTE).code)
    expect(desktop.mcpServers[SERVER_NAME]).toEqual({
      command: 'npx',
      args: ['-y', 'mcp-remote', 'https://docs.example.com/mcp'],
    })
  })

  it('allows plain http only where mcp-remote asks for it', () => {
    const args = (endpoint: string): string[] =>
      JSON.parse(snippetFor('claude-desktop', { transport: 'remote', endpoint }).code).mcpServers[SERVER_NAME].args

    expect(args('http://localhost:5173/mcp')).not.toContain('--allow-http')
    expect(args('http://127.0.0.1:8787/mcp')).not.toContain('--allow-http')
    expect(args('http://[::1]:8787/mcp')).not.toContain('--allow-http')
    expect(args('http://192.168.1.20:5173/mcp')).toContain('--allow-http')
    expect(args('https://docs.example.com/mcp')).not.toContain('--allow-http')
  })

  it('names a destination for every snippet', () => {
    for (const target of [REMOTE, LOCAL]) {
      for (const [client, snippet] of all(target)) {
        expect(snippet.destination.length, client).toBeGreaterThan(0)
        expect(snippet.code.trim().length, client).toBeGreaterThan(0)
      }
    }
  })

  it('offers the remote transport only when an endpoint exists', () => {
    expect(transportsFor('https://docs.example.com/mcp')).toEqual(['remote', 'local'])
    expect(transportsFor(null)).toEqual(['local'])
  })
})
