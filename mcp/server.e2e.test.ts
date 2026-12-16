import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const client = new Client({ name: 'sysora-docs-test', version: '0.0.0' })
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL('./server.ts', import.meta.url))],
  stderr: 'ignore',
})

function textOf(result: unknown): string {
  const content = (result as { content?: { type: string; text?: string }[] }).content ?? []
  return content.map((part) => part.text ?? '').join('\n')
}

beforeAll(async () => {
  await client.connect(transport)
}, 30_000)

afterAll(async () => {
  await client.close()
})

describe('sysora-docs MCP server over stdio', () => {
  it('announces its instructions and tools', async () => {
    expect(client.getInstructions()).toContain('call get_install_guide first')
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name).sort()).toEqual(['get_install_guide', 'list_docs', 'read_doc', 'search_docs'])
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true)
  })

  it('explains how to install the library', async () => {
    const result = await client.callTool({ name: 'get_install_guide', arguments: { method: 'rust-library' } })
    expect(result.isError).toBeFalsy()
    expect(textOf(result)).toContain('sysora-agent = { git = "https://github.com/cspatric/sysora"')
  })

  it('defaults to the overview', async () => {
    const result = await client.callTool({ name: 'get_install_guide', arguments: {} })
    expect(textOf(result)).toContain('## Pick a method')
  })

  it('reads one section of a page', async () => {
    const result = await client.callTool({ name: 'read_doc', arguments: { page: 'cli', section: 'health' } })
    expect(textOf(result)).toMatch(/^\*Source: .*docs\/cli\.md\*/)
    expect(textOf(result)).toContain('## `health`')
    expect(textOf(result)).not.toContain('## `doctor`')
  })

  it('reports a missing page with the valid sources', async () => {
    const result = await client.callTool({ name: 'read_doc', arguments: { page: 'does-not-exist' } })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain('docs/configuration.md')
  })

  it('searches the documentation', async () => {
    const result = await client.callTool({ name: 'search_docs', arguments: { query: 'memory budget' } })
    expect(textOf(result)).toContain('read_doc page=')
  })

  it('serves every page as a resource and offers a prompt', async () => {
    const { resources } = await client.listResources()
    expect(resources.length).toBeGreaterThan(30)
    const read = await client.readResource({ uri: 'sysora://docs/docs/cli.md' })
    expect(JSON.stringify(read.contents[0])).toContain('Command line')

    const prompt = await client.getPrompt({ name: 'install-sysora', arguments: { method: 'docker' } })
    expect(JSON.stringify(prompt.messages)).toContain('get_install_guide')
  })
})
