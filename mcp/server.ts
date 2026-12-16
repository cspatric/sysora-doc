#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createServer } from './createServer.ts'
import { DocumentStore } from './documents.ts'

const store = new DocumentStore()
const server = createServer(store)

await server.connect(new StdioServerTransport())
console.error(`sysora-docs MCP server ready: ${store.pages.length} pages, Sysora ${store.manifest.version} at ${store.manifest.commit}`)
