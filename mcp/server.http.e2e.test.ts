import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const SERVER = fileURLToPath(new URL('./server.ts', import.meta.url))
const LISTENING = /listening on (http:\/\/\S+)/

let child: ChildProcess
let endpoint = ''
let exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>

function waitForEndpoint(server: ChildProcess): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = ''
    const timer = setTimeout(() => reject(new Error(`The server did not start. Output so far:\n${output}`)), 20_000)
    server.stderr?.on('data', (chunk: Buffer) => {
      output += chunk.toString('utf8')
      const match = LISTENING.exec(output)
      if (match?.[1]) {
        clearTimeout(timer)
        resolve(match[1])
      }
    })
    server.once('exit', () => {
      clearTimeout(timer)
      reject(new Error(`The server exited early. Output:\n${output}`))
    })
  })
}

beforeAll(async () => {
  child = spawn(process.execPath, [SERVER, '--http', '--port', '0'], { stdio: ['ignore', 'ignore', 'pipe'] })
  exited = new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal })))
  endpoint = await waitForEndpoint(child)
}, 30_000)

afterAll(async () => {
  if (child.exitCode === null) child.kill('SIGKILL')
  await exited
})

describe('sysora-docs MCP server started with --http', () => {
  it('binds the loopback address and names the endpoint', () => {
    expect(endpoint).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/)
  })

  it('serves a client that connects to the printed address', async () => {
    const client = new Client({ name: 'http-e2e', version: '0.0.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)))
    try {
      const { tools } = await client.listTools()
      expect(tools.map((tool) => tool.name).sort()).toEqual(['get_install_guide', 'list_docs', 'read_doc', 'search_docs'])
    } finally {
      await client.close()
    }
  })

  it('answers the health check', async () => {
    const response = await fetch(new URL('/health', endpoint))
    expect(response.status).toBe(200)
    expect((await response.json()).status).toBe('ok')
  })

  it('stops cleanly on SIGTERM', async () => {
    child.kill('SIGTERM')
    expect(await exited).toEqual({ code: 0, signal: null })
  })
})

describe('sysora-docs MCP server command line', () => {
  it('prints its usage for --help', () => {
    const run = spawnSync(process.execPath, [SERVER, '--help'], { encoding: 'utf8' })
    expect(run.status).toBe(0)
    expect(run.stdout).toContain('--http')
    expect(run.stdout).toContain('MCP_ALLOWED_HOSTS')
  })

  it('exits with 2 and the usage for a bad option', () => {
    const run = spawnSync(process.execPath, [SERVER, '--http', '--port', 'abc'], { encoding: 'utf8' })
    expect(run.status).toBe(2)
    expect(run.stderr).toContain('port')
    expect(run.stderr).toContain('Usage:')
  })

  it('refuses HTTP options in stdio mode', () => {
    const run = spawnSync(process.execPath, [SERVER, '--port', '9000'], { encoding: 'utf8' })
    expect(run.status).toBe(2)
    expect(run.stderr).toContain('need --http')
  })
})
