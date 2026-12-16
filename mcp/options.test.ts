import { describe, expect, it } from 'vitest'
import { DEFAULT_HOST, DEFAULT_PORT, parseOptions } from './options.ts'

describe('parseOptions', () => {
  it('talks over stdio by default', () => {
    expect(parseOptions([], {})).toEqual({ kind: 'stdio' })
  })

  it('serves HTTP on the loopback address with --http', () => {
    expect(parseOptions(['--http'], {})).toEqual({
      kind: 'http',
      host: DEFAULT_HOST,
      port: DEFAULT_PORT,
      allowedHosts: [],
      allowedOrigins: [],
    })
  })

  it('reads every setting from flags', () => {
    const mode = parseOptions(
      ['--http', '--host', '0.0.0.0', '--port', '9000', '--allowed-host', 'docs.example.com', '--allowed-origin', 'https://app.example.com'],
      {},
    )
    expect(mode).toEqual({
      kind: 'http',
      host: '0.0.0.0',
      port: 9000,
      allowedHosts: ['docs.example.com'],
      allowedOrigins: ['https://app.example.com'],
    })
  })

  it('falls back to the environment', () => {
    const mode = parseOptions([], {
      MCP_TRANSPORT: 'http',
      MCP_HOST: '::',
      PORT: '8080',
      MCP_ALLOWED_HOSTS: 'a.example, b.example',
      MCP_ALLOWED_ORIGINS: 'https://a.example',
    })
    expect(mode).toEqual({
      kind: 'http',
      host: '::',
      port: 8080,
      allowedHosts: ['a.example', 'b.example'],
      allowedOrigins: ['https://a.example'],
    })
  })

  it('prefers a flag to the environment and MCP_PORT to PORT', () => {
    expect(parseOptions(['--http', '--port', '1'], { MCP_PORT: '2', PORT: '3' })).toMatchObject({ port: 1 })
    expect(parseOptions(['--http'], { MCP_PORT: '2', PORT: '3' })).toMatchObject({ port: 2 })
  })

  it('merges repeated flags with the environment list', () => {
    const mode = parseOptions(['--http', '--allowed-host', 'a.example', '--allowed-host', 'b.example'], { MCP_ALLOWED_HOSTS: 'c.example' })
    expect(mode).toMatchObject({ allowedHosts: ['a.example', 'b.example', 'c.example'] })
  })

  it('accepts port 0 for an ephemeral port', () => {
    expect(parseOptions(['--http', '--port', '0'], {})).toMatchObject({ port: 0 })
  })

  it('rejects a bad port', () => {
    for (const port of ['abc', '-1', '70000', '8.5', '']) {
      expect(() => parseOptions(['--http', '--port', port], {}), port).toThrow(/port/i)
    }
  })

  it('rejects HTTP flags without --http', () => {
    expect(() => parseOptions(['--port', '9000'], {})).toThrow('need --http')
    expect(() => parseOptions(['--allowed-host', 'a.example'], {})).toThrow('need --http')
  })

  it('rejects an unknown flag', () => {
    expect(() => parseOptions(['--tls'], {})).toThrow()
  })

  it('asks for help', () => {
    expect(parseOptions(['--help'], {})).toEqual({ kind: 'help' })
    expect(parseOptions(['-h'], {})).toEqual({ kind: 'help' })
  })
})
