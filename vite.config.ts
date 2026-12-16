import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { mcpDevEndpoint } from './mcp/vite.ts'

const contentRoot = fileURLToPath(new URL('./content', import.meta.url))

export default defineConfig({
  base: process.env.SYSORA_DOCS_BASE ?? '/',
  plugins: [react(), mcpDevEndpoint(contentRoot)],
  build: {
    chunkSizeWarningLimit: 1600,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'mcp/**/*.test.ts'],
  },
})
