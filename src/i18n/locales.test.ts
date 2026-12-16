import { describe, expect, it } from 'vitest'
import { detectLocale, localizePath, splitLocale } from './locales'

describe('splitLocale', () => {
  it('treats unprefixed paths as English', () => {
    expect(splitLocale('/cli')).toEqual({ locale: 'en', path: '/cli' })
    expect(splitLocale('/')).toEqual({ locale: 'en', path: '/' })
  })

  it('reads the prefix of Portuguese and Spanish paths', () => {
    expect(splitLocale('/pt')).toEqual({ locale: 'pt', path: '/' })
    expect(splitLocale('/pt/')).toEqual({ locale: 'pt', path: '/' })
    expect(splitLocale('/es/adr/0004-host-model-memory-budget')).toEqual({
      locale: 'es',
      path: '/adr/0004-host-model-memory-budget',
    })
  })

  it('does not mistake a page that starts with the same letters', () => {
    expect(splitLocale('/pt-extra')).toEqual({ locale: 'en', path: '/pt-extra' })
    expect(splitLocale('/espresso')).toEqual({ locale: 'en', path: '/espresso' })
  })
})

describe('localizePath', () => {
  it('adds and removes prefixes', () => {
    expect(localizePath('/cli', 'pt')).toBe('/pt/cli')
    expect(localizePath('/', 'es')).toBe('/es')
    expect(localizePath('/pt/cli', 'en')).toBe('/cli')
    expect(localizePath('/pt/cli', 'es')).toBe('/es/cli')
  })

  it('keeps the hash and the query', () => {
    expect(localizePath('/cli#health', 'pt')).toBe('/pt/cli#health')
    expect(localizePath('/', 'pt')).toBe('/pt')
    expect(localizePath('/?a=1#x', 'es')).toBe('/es?a=1#x')
  })
})

describe('detectLocale', () => {
  it('picks the first supported browser language', () => {
    expect(detectLocale(['pt-BR', 'en-US'])).toBe('pt')
    expect(detectLocale(['fr-FR', 'es-MX', 'en'])).toBe('es')
    expect(detectLocale(['de'])).toBe('en')
    expect(detectLocale([])).toBe('en')
  })
})
