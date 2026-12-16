import type { Plugin } from 'vite'
import { ENDPOINT } from './endpoint.ts'
import type { RequestHandler } from './http.ts'

export function mcpDevEndpoint(contentRoot: string): Plugin {
  return {
    name: 'sysora-docs:mcp-endpoint',
    apply: 'serve',
    configureServer(server) {
      if (server.config.mode === 'test') return

      const allowed = server.config.server.allowedHosts
      const allowedHosts = allowed === true ? ['*'] : allowed
      let pending: Promise<RequestHandler> | null = null

      const load = async (): Promise<RequestHandler> => {
        const [{ DocumentStore }, { createMcpHandler }] = await Promise.all([import('./documents.ts'), import('./http.ts')])
        return createMcpHandler({ store: new DocumentStore(contentRoot), allowedHosts })
      }

      server.watcher.on('all', (_event, file) => {
        if (file.startsWith(contentRoot)) pending = null
      })

      server.middlewares.use(ENDPOINT, (request, response, next) => {
        const ready = (pending ??= load())
        ready
          .then((handle) => handle(request, response))
          .catch((error: unknown) => {
            pending = null
            next(error)
          })
      })
    },
  }
}
