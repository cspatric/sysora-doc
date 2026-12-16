import { describe, expect, it } from 'vitest'
import { CLIENTS, snippetFor, type Target } from './mcpClients.ts'
import { tokenize } from './snippetTokens.ts'

const TARGETS: Target[] = [{ transport: 'remote', endpoint: 'https://docs.example.com/mcp' }, { transport: 'local' }]

describe('snippet tokens', () => {
  it('keeps every character of every snippet', () => {
    for (const target of TARGETS) {
      for (const client of CLIENTS) {
        const snippet = snippetFor(client, target)
        const rebuilt = tokenize(snippet.code, snippet.language)
          .map((token) => token.text)
          .join('')
        expect(rebuilt, client).toBe(snippet.code)
      }
    }
  })

  it('tells a JSON key from a JSON string', () => {
    const tokens = tokenize('{ "url": "https://x.test/mcp" }', 'json')
    expect(tokens.filter((token) => token.kind === 'key').map((token) => token.text)).toEqual(['"url"'])
    expect(tokens.filter((token) => token.kind === 'string').map((token) => token.text)).toEqual(['"https://x.test/mcp"'])
  })

  it('marks commands, flags and urls in shell lines', () => {
    const tokens = tokenize('claude mcp add --scope user --transport http sysora-docs https://x.test/mcp', 'bash')
    const of = (kind: string) => tokens.filter((token) => token.kind === kind).map((token) => token.text)
    expect(of('command')).toEqual(['claude'])
    expect(of('flag')).toEqual(['--scope', '--transport'])
    expect(of('url')).toEqual(['https://x.test/mcp'])
  })

  it('treats the word after a double dash and after && as a command', () => {
    const tokens = tokenize('git clone repo && cd repo\nclaude mcp add x -- node "$PWD/a.ts"', 'bash')
    expect(tokens.filter((token) => token.kind === 'command').map((token) => token.text)).toEqual(['git', 'cd', 'claude', 'node'])
    expect(tokens.filter((token) => token.kind === 'string').map((token) => token.text)).toEqual(['"$PWD/a.ts"'])
  })

  it('leaves plain text alone', () => {
    expect(tokenize('url  http://x', 'text')).toEqual([{ kind: 'plain', text: 'url  http://x' }])
  })
})
