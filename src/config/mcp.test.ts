import { describe, expect, it } from 'vitest'
import { resolveEndpoint } from './mcp.ts'

describe('resolveEndpoint', () => {
  it('serves the endpoint from the dev server itself', () => {
    expect(resolveEndpoint({ origin: 'http://localhost:5173', configured: undefined, development: true })).toBe(
      'http://localhost:5173/mcp',
    )
  })

  it('has no endpoint in a build that was not told where it is hosted', () => {
    expect(resolveEndpoint({ origin: 'https://docs.example.com', configured: undefined, development: false })).toBeNull()
  })

  it('uses the configured URL in a build', () => {
    expect(
      resolveEndpoint({ origin: 'https://docs.example.com', configured: 'https://mcp.example.com/mcp', development: false }),
    ).toBe('https://mcp.example.com/mcp')
  })

  it('lets the configured URL win in development', () => {
    expect(
      resolveEndpoint({ origin: 'http://localhost:5173', configured: 'https://mcp.example.com/mcp', development: true }),
    ).toBe('https://mcp.example.com/mcp')
  })

  it('ignores an empty or blank configuration', () => {
    expect(resolveEndpoint({ origin: 'http://localhost:5173', configured: '', development: false })).toBeNull()
    expect(resolveEndpoint({ origin: 'http://localhost:5173', configured: '   ', development: false })).toBeNull()
  })
})
