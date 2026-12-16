#!/usr/bin/env node
import { createServer as createHttpServer } from 'node:http'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createServer } from './createServer.ts'
import { DocumentStore } from './documents.ts'
import { ENDPOINT, createRequestListener } from './http.ts'
import { USAGE, parseOptions, type HttpMode, type Mode } from './options.ts'

const SHUTDOWN_GRACE_MS = 3000
const REQUEST_TIMEOUT_MS = 30_000
const HEADERS_TIMEOUT_MS = 10_000

function describe(store: DocumentStore): string {
  return `${store.pages.length} pages, Sysora ${store.manifest.version} at ${store.manifest.commit}`
}

function serveHttp(store: DocumentStore, mode: HttpMode): void {
  const server = createHttpServer(
    createRequestListener({ store, allowedHosts: mode.allowedHosts, allowedOrigins: mode.allowedOrigins }),
  )
  server.requestTimeout = REQUEST_TIMEOUT_MS
  server.headersTimeout = HEADERS_TIMEOUT_MS

  server.on('error', (error) => {
    console.error(`sysora-docs MCP server cannot listen on ${mode.host}:${mode.port}: ${error.message}`)
    process.exit(1)
  })

  server.listen(mode.port, mode.host, () => {
    const address = server.address()
    const port = typeof address === 'object' && address !== null ? address.port : mode.port
    const host = mode.host.includes(':') ? `[${mode.host}]` : mode.host
    console.error(`sysora-docs MCP server listening on http://${host}:${port}${ENDPOINT} (${describe(store)})`)
  })

  const stop = () => {
    server.close(() => process.exit(0))
    server.closeAllConnections()
    setTimeout(() => process.exit(0), SHUTDOWN_GRACE_MS).unref()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}

let mode: Mode
try {
  mode = parseOptions(process.argv.slice(2), process.env)
} catch (error) {
  console.error(`${error instanceof Error ? error.message : String(error)}\n\n${USAGE}`)
  process.exit(2)
}

if (mode.kind === 'help') {
  console.log(USAGE)
} else {
  const store = new DocumentStore()
  if (mode.kind === 'http') {
    serveHttp(store, mode)
  } else {
    await createServer(store).connect(new StdioServerTransport())
    console.error(`sysora-docs MCP server ready over stdio: ${describe(store)}`)
  }
}
