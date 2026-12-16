import { describe, expect, it } from 'vitest'
import { hostAllowed, hostnameOf, originAllowed } from './access.ts'

describe('hostnameOf', () => {
  it('drops the port', () => {
    expect(hostnameOf('localhost:5173')).toBe('localhost')
    expect(hostnameOf('Docs.Example.com:443')).toBe('docs.example.com')
    expect(hostnameOf('docs.example.com')).toBe('docs.example.com')
  })

  it('unwraps IPv6 literals', () => {
    expect(hostnameOf('[::1]:8787')).toBe('::1')
    expect(hostnameOf('[2001:db8::1]')).toBe('2001:db8::1')
  })

  it('rejects what is not a host header', () => {
    expect(hostnameOf('')).toBeNull()
    expect(hostnameOf('a b')).toBeNull()
    expect(hostnameOf('host:port')).toBeNull()
  })
})

describe('hostAllowed', () => {
  it('lets loopback names and IP literals through by default', () => {
    for (const host of ['localhost', 'localhost:5173', 'app.localhost', '127.0.0.1:8787', '192.168.1.20:5173', '[::1]:8787']) {
      expect(hostAllowed(host, []), host).toBe(true)
    }
  })

  it('refuses other names unless they are listed', () => {
    expect(hostAllowed('evil.example', [])).toBe(false)
    expect(hostAllowed('docs.example.com', ['docs.example.com'])).toBe(true)
    expect(hostAllowed('DOCS.example.com:8080', ['docs.example.com'])).toBe(true)
    expect(hostAllowed('evil.example', ['docs.example.com'])).toBe(false)
  })

  it('lets a name that starts with a dot cover its subdomains, as Vite does', () => {
    expect(hostAllowed('example.com', ['.example.com'])).toBe(true)
    expect(hostAllowed('docs.example.com:443', ['.example.com'])).toBe(true)
    expect(hostAllowed('a.b.example.com', ['.example.com'])).toBe(true)
    expect(hostAllowed('badexample.com', ['.example.com'])).toBe(false)
    expect(hostAllowed('example.com.evil.example', ['.example.com'])).toBe(false)
    expect(hostAllowed('evil.example', ['.'])).toBe(false)
  })

  it('refuses a missing or malformed host header', () => {
    expect(hostAllowed(undefined, [])).toBe(false)
    expect(hostAllowed('not a host', [])).toBe(false)
  })

  it('turns the check off with a wildcard', () => {
    expect(hostAllowed('anything.example', ['*'])).toBe(true)
    expect(hostAllowed(undefined, ['*'])).toBe(true)
  })
})

describe('originAllowed', () => {
  const policy = { hosts: ['docs.example.com'], origins: ['https://app.example.com'] }

  it('accepts a request that carries no origin', () => {
    expect(originAllowed(undefined, policy)).toBe(true)
  })

  it('accepts local pages and the listed names', () => {
    expect(originAllowed('http://localhost:6274', policy)).toBe(true)
    expect(originAllowed('http://127.0.0.1:5173', policy)).toBe(true)
    expect(originAllowed('http://[::1]:5173', policy)).toBe(true)
    expect(originAllowed('https://docs.example.com', policy)).toBe(true)
  })

  it('accepts an origin listed verbatim', () => {
    expect(originAllowed('https://app.example.com', policy)).toBe(true)
  })

  it('refuses everything else', () => {
    expect(originAllowed('https://evil.example', policy)).toBe(false)
    expect(originAllowed('null', policy)).toBe(false)
    expect(originAllowed('file://', policy)).toBe(false)
  })

  it('turns the check off with a wildcard', () => {
    expect(originAllowed('https://evil.example', { hosts: [], origins: ['*'] })).toBe(true)
    expect(originAllowed('https://evil.example', { hosts: ['*'], origins: [] })).toBe(true)
  })
})
