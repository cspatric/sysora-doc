import type { IncomingMessage, ServerResponse } from 'node:http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { hostAllowed, originAllowed, type AccessPolicy } from './access.ts'
import { connectPage } from './connectPage.ts'
import { createServer } from './createServer.ts'
import type { DocumentStore } from './documents.ts'
import { ENDPOINT } from './endpoint.ts'

export { ENDPOINT }

const MAX_BODY_BYTES = 1024 * 1024
const ALLOWED_HEADERS = 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id'
const SERVER_ERROR = -32000
const INTERNAL_ERROR = -32603

export interface McpHandlerOptions {
  store: DocumentStore
  allowedHosts?: readonly string[]
  allowedOrigins?: readonly string[]
}

export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void>

function headerOf(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name]
  return Array.isArray(value) ? value[0] : value
}

function failure(code: number, message: string) {
  return { jsonrpc: '2.0', error: { code, message }, id: null }
}

function sendJson(response: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
  const payload = JSON.stringify(body)
  response.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    ...headers,
  })
  response.end(payload)
}

function publicEndpoint(request: IncomingMessage): string {
  const forwarded = headerOf(request, 'x-forwarded-proto')?.split(',')[0]?.trim()
  const encrypted = (request.socket as { encrypted?: boolean }).encrypted === true
  const protocol = forwarded === 'https' || forwarded === 'http' ? forwarded : encrypted ? 'https' : 'http'
  return `${protocol}://${headerOf(request, 'host') ?? 'localhost'}${ENDPOINT}`
}

function wantsPage(request: IncomingMessage): boolean {
  const accept = headerOf(request, 'accept') ?? ''
  return accept.includes('text/html') && !accept.includes('text/event-stream')
}

function sendPage(request: IncomingMessage, response: ServerResponse): void {
  const html = connectPage(publicEndpoint(request))
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'content-length': Buffer.byteLength(html),
    'cache-control': 'no-store',
  })
  response.end(html)
}

function sendPreflight(response: ServerResponse): void {
  response.writeHead(204, {
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': ALLOWED_HEADERS,
    'access-control-max-age': '600',
  })
  response.end()
}

async function answer(request: IncomingMessage, response: ServerResponse, store: DocumentStore): Promise<void> {
  const server = createServer(store)
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: MAX_BODY_BYTES,
  })
  response.on('close', () => {
    void transport.close()
    void server.close()
  })

  try {
    await server.connect(transport)
    await transport.handleRequest(request, response)
  } catch (error) {
    console.error(`sysora-docs MCP request failed: ${error instanceof Error ? error.message : String(error)}`)
    if (response.headersSent) response.end()
    else sendJson(response, 500, failure(INTERNAL_ERROR, 'Internal server error.'))
  }
}

export function createMcpHandler(options: McpHandlerOptions): RequestHandler {
  const policy: AccessPolicy = { hosts: options.allowedHosts ?? [], origins: options.allowedOrigins ?? [] }

  return async (request, response) => {
    const origin = headerOf(request, 'origin')

    if (!hostAllowed(headerOf(request, 'host'), policy.hosts)) {
      sendJson(response, 403, failure(SERVER_ERROR, 'Host not allowed. Add it with --allowed-host or MCP_ALLOWED_HOSTS.'))
      return
    }
    if (!originAllowed(origin, policy)) {
      sendJson(response, 403, failure(SERVER_ERROR, 'Origin not allowed. Add it with --allowed-origin or MCP_ALLOWED_ORIGINS.'))
      return
    }
    if (origin !== undefined) {
      response.setHeader('access-control-allow-origin', origin)
      response.setHeader('vary', 'origin')
    }

    if (request.method === 'OPTIONS') {
      sendPreflight(response)
    } else if (request.method === 'POST') {
      await answer(request, response, options.store)
    } else if (request.method === 'GET' && wantsPage(request)) {
      sendPage(request, response)
    } else {
      sendJson(response, 405, failure(SERVER_ERROR, 'Method not allowed. Send JSON-RPC messages with POST.'), {
        allow: 'POST, OPTIONS',
      })
    }
  }
}

function health(store: DocumentStore) {
  return {
    status: 'ok',
    name: 'sysora-docs',
    pages: store.pages.length,
    sysora: store.manifest.version,
    commit: store.manifest.commit,
  }
}

export function createRequestListener(options: McpHandlerOptions): (request: IncomingMessage, response: ServerResponse) => void {
  const mcp = createMcpHandler(options)

  const route = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    let pathname: string
    try {
      pathname = new URL(request.url ?? '/', 'http://localhost').pathname
    } catch {
      sendJson(response, 400, failure(SERVER_ERROR, 'Malformed request target.'))
      return
    }

    if (pathname === ENDPOINT) {
      await mcp(request, response)
    } else if (pathname === '/health' && request.method === 'GET') {
      sendJson(response, 200, health(options.store))
    } else if (pathname === '/' && request.method === 'GET' && wantsPage(request)) {
      await mcp(request, response)
    } else {
      sendJson(response, 404, failure(SERVER_ERROR, `Not found. The MCP endpoint is ${ENDPOINT}.`))
    }
  }

  return (request, response) => {
    route(request, response).catch((error: unknown) => {
      console.error(`sysora-docs MCP server error: ${error instanceof Error ? error.message : String(error)}`)
      if (response.headersSent) response.end()
      else sendJson(response, 500, failure(INTERNAL_ERROR, 'Internal server error.'))
    })
  }
}
