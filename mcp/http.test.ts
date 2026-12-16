import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { request, createServer, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { escapeHtml, connectPage } from './connectPage.ts'
import { DocumentStore } from './documents.ts'
import { createRequestListener, ENDPOINT, type McpHandlerOptions } from './http.ts'

const store = new DocumentStore()
const JSON_AND_STREAM = 'application/json, text/event-stream'
const INITIALIZE = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'http-test', version: '0.0.0' } },
}

interface Reply {
  status: number
  headers: IncomingHttpHeaders
  body: string
}

interface Running {
  server: Server
  port: number
  url: string
}

async function start(options: Partial<McpHandlerOptions> = {}): Promise<Running> {
  const server = createServer(createRequestListener({ store, ...options }))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return { server, port, url: `http://127.0.0.1:${port}` }
}

function stop(running: Running): Promise<void> {
  running.server.closeAllConnections()
  return new Promise((resolve) => running.server.close(() => resolve()))
}

function send(
  running: Running,
  options: { method?: string; path?: string; headers?: Record<string, string>; body?: string },
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      {
        host: '127.0.0.1',
        port: running.port,
        method: options.method ?? 'POST',
        path: options.path ?? ENDPOINT,
        headers: options.headers,
      },
      (response) => {
        const chunks: Buffer[] = []
        response.on('data', (chunk: Buffer) => chunks.push(chunk))
        response.on('end', () =>
          resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }),
        )
      },
    )
    outgoing.on('error', reject)
    outgoing.end(options.body)
  })
}

function post(running: Running, body: unknown, headers: Record<string, string> = {}): Promise<Reply> {
  return send(running, {
    headers: { 'content-type': 'application/json', accept: JSON_AND_STREAM, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function textOf(result: unknown): string {
  const content = (result as { content?: { type: string; text?: string }[] }).content ?? []
  return content.map((part) => part.text ?? '').join('\n')
}

let running: Running

beforeAll(async () => {
  running = await start()
})

afterAll(async () => {
  await stop(running)
})

describe('the MCP endpoint over HTTP', () => {
  it('serves the tools, resources and prompt to a client', async () => {
    const client = new Client({ name: 'http-test', version: '0.0.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(`${running.url}${ENDPOINT}`)))
    try {
      expect(client.getInstructions()).toContain('call get_install_guide first')

      const { tools } = await client.listTools()
      expect(tools.map((tool) => tool.name).sort()).toEqual(['get_install_guide', 'list_docs', 'read_doc', 'search_docs'])

      const guide = await client.callTool({ name: 'get_install_guide', arguments: { method: 'npm' } })
      expect(guide.isError).toBeFalsy()
      expect(textOf(guide)).toContain('npm install -g sysora@next')

      const hits = await client.callTool({ name: 'search_docs', arguments: { query: 'memory budget' } })
      expect(textOf(hits)).toContain('read_doc page=')

      const { resources } = await client.listResources()
      expect(resources.length).toBe(store.pages.length)
      const page = await client.readResource({ uri: 'sysora://docs/docs/cli.md' })
      expect(JSON.stringify(page.contents[0])).toContain('Command line')

      const prompt = await client.getPrompt({ name: 'install-sysora', arguments: { method: 'docker' } })
      expect(JSON.stringify(prompt.messages)).toContain('get_install_guide')
    } finally {
      await client.close()
    }
  })

  it('answers several clients at once', async () => {
    const clients = await Promise.all(
      [1, 2, 3, 4].map(async () => {
        const client = new Client({ name: 'http-test', version: '0.0.0' })
        await client.connect(new StreamableHTTPClientTransport(new URL(`${running.url}${ENDPOINT}`)))
        return client
      }),
    )
    try {
      const lists = await Promise.all(clients.map((client) => client.listTools()))
      for (const list of lists) expect(list.tools).toHaveLength(4)
    } finally {
      await Promise.all(clients.map((client) => client.close()))
    }
  })

  it('answers an initialize request with the server identity', async () => {
    const reply = await post(running, INITIALIZE)
    expect(reply.status).toBe(200)
    expect(reply.headers['content-type']).toContain('application/json')
    expect(reply.headers['mcp-session-id']).toBeUndefined()
    const message = JSON.parse(reply.body)
    expect(message.result.serverInfo.name).toBe('sysora-docs')
    expect(message.result.capabilities.tools).toBeDefined()
  })

  it('refuses a request that does not accept both response types', async () => {
    const reply = await post(running, INITIALIZE, { accept: 'application/json' })
    expect(reply.status).toBe(406)
  })

  it('reports a body that is not JSON as a parse error', async () => {
    const reply = await post(running, '{"jsonrpc": ')
    expect(reply.status).toBe(400)
    expect(JSON.parse(reply.body).error.code).toBe(-32700)
  })

  it('refuses a body over the size limit', async () => {
    const reply = await post(running, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'search_docs', arguments: { query: 'a'.repeat(1_200_000) } },
    })
    expect(reply.status).toBe(413)
  })

  it('does not offer a stream or a session', async () => {
    const stream = await send(running, { method: 'GET', headers: { accept: 'text/event-stream' } })
    expect(stream.status).toBe(405)
    expect(stream.headers['allow']).toBe('POST, OPTIONS')

    const close = await send(running, { method: 'DELETE', headers: { accept: JSON_AND_STREAM } })
    expect(close.status).toBe(405)
  })

  it('explains itself to a browser', async () => {
    const reply = await send(running, { method: 'GET', headers: { accept: 'text/html,application/xhtml+xml' } })
    expect(reply.status).toBe(200)
    expect(reply.headers['content-type']).toContain('text/html')
    expect(reply.body).toContain(`http://127.0.0.1:${running.port}${ENDPOINT}`)
    expect(reply.body).toContain('claude mcp add --scope user --transport http sysora-docs')
  })

  it('serves the same explanation at the root', async () => {
    const reply = await send(running, { method: 'GET', path: '/', headers: { accept: 'text/html' } })
    expect(reply.status).toBe(200)
    expect(reply.body).toContain('Sysora docs')
  })

  it('reports its health', async () => {
    const reply = await send(running, { method: 'GET', path: '/health' })
    expect(reply.status).toBe(200)
    expect(JSON.parse(reply.body)).toEqual({
      status: 'ok',
      name: 'sysora-docs',
      pages: store.pages.length,
      sysora: store.manifest.version,
      commit: store.manifest.commit,
    })
  })

  it('answers an unknown path with 404', async () => {
    const reply = await send(running, { method: 'GET', path: '/nope' })
    expect(reply.status).toBe(404)
  })
})

describe('who may call the endpoint', () => {
  it('refuses a host name that is not listed', async () => {
    const reply = await post(running, INITIALIZE, { host: 'evil.example' })
    expect(reply.status).toBe(403)
    expect(JSON.parse(reply.body).error.message).toContain('Host not allowed')
  })

  it('accepts a host name that is listed', async () => {
    const listed = await start({ allowedHosts: ['docs.example.com'] })
    try {
      expect((await post(listed, INITIALIZE, { host: 'docs.example.com' })).status).toBe(200)
      expect((await post(listed, INITIALIZE, { host: 'evil.example' })).status).toBe(403)
    } finally {
      await stop(listed)
    }
  })

  it('accepts any host when told to', async () => {
    const open = await start({ allowedHosts: ['*'] })
    try {
      expect((await post(open, INITIALIZE, { host: 'anything.example' })).status).toBe(200)
    } finally {
      await stop(open)
    }
  })

  it('refuses a browser page from another site', async () => {
    const reply = await post(running, INITIALIZE, { origin: 'https://evil.example' })
    expect(reply.status).toBe(403)
    expect(reply.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('lets a page on the same machine call it and reads the answer', async () => {
    const reply = await post(running, INITIALIZE, { origin: 'http://localhost:6274' })
    expect(reply.status).toBe(200)
    expect(reply.headers['access-control-allow-origin']).toBe('http://localhost:6274')
    expect(reply.headers['vary']).toContain('origin')
  })

  it('answers a preflight request', async () => {
    const reply = await send(running, {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:6274',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type, mcp-protocol-version',
      },
    })
    expect(reply.status).toBe(204)
    expect(reply.headers['access-control-allow-origin']).toBe('http://localhost:6274')
    expect(reply.headers['access-control-allow-methods']).toBe('POST, OPTIONS')
    expect(reply.headers['access-control-allow-headers']).toContain('mcp-protocol-version')
  })

  it('refuses a preflight request from another site', async () => {
    const reply = await send(running, { method: 'OPTIONS', headers: { origin: 'https://evil.example' } })
    expect(reply.status).toBe(403)
  })
})

describe('the explanation page', () => {
  it('escapes what it prints', () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;')
    expect(connectPage('http://x.test/"><script>alert(1)</script>')).not.toContain('<script>')
  })

  it('lists the clients', () => {
    const page = connectPage('https://docs.example.com/mcp')
    for (const name of ['Claude Code', 'Cursor', 'VS Code', 'Claude Desktop']) expect(page).toContain(name)
    expect(page).toContain('https://docs.example.com/mcp')
  })

  it('declares an icon so that a browser does not request one', () => {
    expect(connectPage('https://docs.example.com/mcp')).toContain('<link rel="icon" href="data:,">')
  })
})
