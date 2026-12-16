import { CLIENTS, CLIENT_NAMES, snippetFor, type ClientId } from '../src/lib/mcpClients.ts'

const STYLE = `
:root { color-scheme: light dark; --fg: #111; --muted: #666; --bg: #fff; --panel: #f4f4f4; --brand: #00873a; }
@media (prefers-color-scheme: dark) { :root { --fg: #f2f2f2; --muted: #9a9a9a; --bg: #0a0a0a; --panel: #161616; --brand: #00c444; } }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 system-ui, sans-serif; }
main { max-width: 46rem; margin: 0 auto; padding: 3rem 1.25rem 4rem; }
h1 { margin: 0 0 0.25rem; font-size: 1.6rem; }
h2 { margin: 2rem 0 0.25rem; font-size: 1.05rem; }
p { margin: 0.4rem 0; }
.muted { color: var(--muted); font-size: 0.9rem; }
.brand { color: var(--brand); }
pre { margin: 0.5rem 0 0; padding: 0.9rem 1rem; overflow-x: auto; border-radius: 0.6rem; background: var(--panel); font: 0.82rem/1.6 ui-monospace, monospace; }
`

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

function nameOf(client: ClientId): string {
  return client === 'other' ? 'Other clients' : CLIENT_NAMES[client]
}

export function connectPage(endpoint: string): string {
  const sections = CLIENTS.map((client) => {
    const snippet = snippetFor(client, { transport: 'remote', endpoint })
    return `<section><h2>${escapeHtml(nameOf(client))}</h2><p class="muted">${escapeHtml(snippet.destination)}</p><pre><code>${escapeHtml(snippet.code)}</code></pre></section>`
  })

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex">',
    '<link rel="icon" href="data:,">',
    '<title>Sysora docs MCP endpoint</title>',
    `<style>${STYLE}</style>`,
    '</head>',
    '<body>',
    '<main>',
    '<h1>Sysora docs <span class="brand">MCP endpoint</span></h1>',
    `<p>This address speaks the Model Context Protocol over streamable HTTP. Point an AI client at <code>${escapeHtml(endpoint)}</code> instead of opening it in a browser.</p>`,
    '<p class="muted">Read only, no authentication. It serves the Sysora documentation: an install guide, search, page reader and every page as a resource.</p>',
    ...sections,
    '</main>',
    '</body>',
    '</html>',
  ].join('\n')
}
