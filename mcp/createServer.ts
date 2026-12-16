import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { DocumentStore } from './documents.ts'
import { INSTALL_METHODS, installGuide } from './install.ts'

const INSTRUCTIONS = [
  'This server serves the documentation of Sysora, an observer agent for Linux servers written in Rust.',
  'To add Sysora to a project or a host, call get_install_guide first: the project has a pre-release (GitHub binaries, a ghcr.io image and the npm dist-tag next) but nothing on crates.io or PyPI, so a plain cargo add or pip install does not work.',
  'Use search_docs to find a topic, read_doc to read a page or one section of it, and list_docs to see every page.',
  'Everything comes from a snapshot of the repository documentation, and each answer names the page it came from. If a page says a feature is Conceptual or a Target, it does not exist or is not measured yet.',
].join(' ')

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false } as const

function text(value: string): CallToolResult {
  return { content: [{ type: 'text', text: value }] }
}

function failure(value: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: value }] }
}

function unknownPage(store: DocumentStore, reference: string): CallToolResult {
  const known = store.pages.map((page) => `- ${page.source}`).join('\n')
  return failure(`There is no page matching "${reference}". Pass one of these sources:\n${known}`)
}

export function createServer(store: DocumentStore = new DocumentStore()): McpServer {
  const server = new McpServer(
    { name: 'sysora-docs', title: 'Sysora documentation', version: store.manifest.version },
    { instructions: INSTRUCTIONS },
  )

  server.registerTool(
    'get_install_guide',
    {
      title: 'Get the Sysora install guide',
      description:
        'Step by step instructions to install or integrate Sysora, taken from its documentation. Start here when a project needs Sysora. ' +
        'method "overview" compares the options. "npm" installs the sysora command with npm install -g sysora@next, "release-binary" downloads the static binary of the GitHub pre-release, ' +
        '"binary" builds the CLI and agent from source, "rust-library" depends on the crates from another Rust project through git, ' +
        '"docker", "kubernetes" and "systemd" cover deployment. The crates are not on crates.io and nothing is signed.',
      inputSchema: {
        method: z
          .enum(INSTALL_METHODS)
          .default('overview')
          .describe('Which installation path to explain. Defaults to the overview.'),
      },
      annotations: READ_ONLY,
    },
    ({ method }) => {
      try {
        return text(installGuide(store, method))
      } catch (error) {
        return failure(error instanceof Error ? error.message : String(error))
      }
    },
  )

  server.registerTool(
    'search_docs',
    {
      title: 'Search the Sysora documentation',
      description:
        'Full text search over every page, split by heading. Returns the page, the section, its anchor and a snippet. Follow up with read_doc and the section anchor.',
      inputSchema: {
        query: z.string().min(2).describe('Words to look for, for example "memory budget" or "status file".'),
        limit: z.number().int().min(1).max(25).default(8).describe('Maximum number of results.'),
      },
      annotations: READ_ONLY,
    },
    ({ query, limit }) => {
      const hits = store.search(query, limit)
      if (hits.length === 0) return text(`No section matches "${query}". Try fewer or different words, or call list_docs.`)
      const lines = hits.map(
        (hit, at) =>
          `${at + 1}. ${hit.title} > ${hit.heading}\n   read_doc page="${hit.source}"${hit.anchor ? ` section="${hit.anchor}"` : ''}\n   ${hit.snippet}`,
      )
      return text(lines.join('\n\n'))
    },
  )

  server.registerTool(
    'read_doc',
    {
      title: 'Read a Sysora documentation page',
      description:
        'Returns the markdown of one page, or of one section of it when "section" is given (a heading or its anchor, subsections included). ' +
        'Relative links inside a page point to other sources of this repository and can be passed back as "page".',
      inputSchema: {
        page: z
          .string()
          .min(1)
          .describe('A source such as "docs/configuration.md", a route such as "/cli", a title, or a short name such as "deployment" or "0004".'),
        section: z.string().optional().describe('A heading or anchor inside the page, for example "quick-start".'),
      },
      annotations: READ_ONLY,
    },
    ({ page, section }) => {
      const item = store.find(page)
      if (!item) return unknownPage(store, page)

      if (section) {
        const body = store.section(item.source, section)
        if (body === null) {
          return failure(`${item.source} has no section "${section}". Call read_doc without "section" to see the headings.`)
        }
        return text(`*Source: ${store.url(item.source)}*\n\n${body}`)
      }
      return text(`*Source: ${store.url(item.source)}*\n\n${store.read(item.source)}`)
    },
  )

  server.registerTool(
    'list_docs',
    {
      title: 'List the Sysora documentation pages',
      description: 'Every page grouped like the documentation site, with the source to pass to read_doc.',
      annotations: READ_ONLY,
    },
    () => {
      const groups = store.navigation.sections.map((section) => {
        const rows = section.items.map((item) => `- ${item.source}: ${item.title}`)
        return `## ${section.title}\n${rows.join('\n')}`
      })
      const { manifest } = store
      return text([`Sysora ${manifest.version}, commit ${manifest.commit}`, ...groups].join('\n\n'))
    },
  )

  for (const page of store.pages) {
    server.registerResource(
      page.source,
      `sysora://docs/${page.source}`,
      { title: page.title, description: `Sysora documentation: ${page.title}`, mimeType: 'text/markdown' },
      (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: store.read(page.source) }] }),
    )
  }

  server.registerPrompt(
    'install-sysora',
    {
      title: 'Install Sysora in this project',
      description: 'Walks an agent through adding Sysora to the current project or host with the documented steps.',
      argsSchema: {
        method: z.enum(INSTALL_METHODS).optional().describe('Installation path. Leave empty to let the agent choose.'),
      },
    },
    ({ method }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Install Sysora in the project or host I am working on${method ? ` using the "${method}" method` : ''}.`,
              'Call get_install_guide first and follow it exactly. Do not guess a package name: the guide says which of npm install -g sysora@next, a release tarball, the ghcr.io image or a git dependency applies, and cargo add or pip install with a registry name does not.',
              'Pin the git revision the guide gives. After installing, run the verification steps from the guide and tell me what passed and what failed.',
              'If the method is not chosen, read the overview and pick the one that fits this project, and say why.',
            ].join(' '),
          },
        },
      ],
    }),
  )

  return server
}
