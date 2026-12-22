import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DESCRIPTION_LIMIT } from '../src/config/seo.ts'
import { createNavigation } from '../src/content/navigation.ts'
import { DESCRIPTIONS } from '../src/i18n/descriptions.ts'
import { HTML_LANG, LOCALES, localizePath, type Locale } from '../src/i18n/locales.ts'
import { MESSAGES } from '../src/i18n/messages.ts'
import { describePage } from '../src/lib/description.ts'
import { loadSources } from './content.ts'
import { buildSeoFiles } from './site.ts'

const ROOT = join(import.meta.dirname, '..')
const SITE = 'https://sysora.lat/'
const SHELL = [
  '<!doctype html>',
  '<html lang="en">',
  '  <head>',
  '    <meta charset="UTF-8" />',
  '    <title>Sysora</title>',
  '  </head>',
  '  <body><div id="root"></div></body>',
  '</html>',
  '',
].join('\n')

const sources = loadSources(ROOT)
const routes = createNavigation(sources.pages).pages.map((page) => page.path)
const build = (site: string) => buildSeoFiles({ site, shell: SHELL, messages: MESSAGES, ...sources })
const files = build(SITE)

function fileOf(locale: Locale, route: string): string {
  const path = localizePath(route, locale)
  return path === '/' ? 'index.html' : `${path.slice(1)}/index.html`
}

function html(locale: Locale, route: string): string {
  const text = files.get(fileOf(locale, route))
  if (text === undefined) throw new Error(`No file for ${locale} ${route}`)
  return text
}

function between(text: string, open: string, close: string): string[] {
  const found: string[] = []
  let at = text.indexOf(open)
  while (at !== -1) {
    const end = text.indexOf(close, at + open.length)
    found.push(text.slice(at + open.length, end))
    at = text.indexOf(open, end)
  }
  return found
}

function attribute(tag: string, name: string): string {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? ''
}

function tagsOf(text: string, pattern: RegExp): string[] {
  return text.match(pattern) ?? []
}

function metaContent(text: string, key: string): string[] {
  return tagsOf(text, /<meta\b[^>]*>/g)
    .filter((tag) => attribute(tag, 'name') === key || attribute(tag, 'property') === key)
    .map((tag) => attribute(tag, 'content'))
}

function canonical(text: string): string[] {
  return tagsOf(text, /<link\b[^>]*>/g)
    .filter((tag) => attribute(tag, 'rel') === 'canonical')
    .map((tag) => attribute(tag, 'href'))
}

function alternates(text: string): Map<string, string> {
  return new Map(
    tagsOf(text, /<link\b[^>]*>/g)
      .filter((tag) => attribute(tag, 'rel') === 'alternate')
      .map((tag) => [attribute(tag, 'hreflang'), attribute(tag, 'href')] as const),
  )
}

const everyPage = LOCALES.flatMap((locale) => ['/', ...routes].map((route) => ({ locale, route })))
const prerendered = everyPage.filter(({ locale, route }) => files.has(fileOf(locale, route)) && fileOf(locale, route) !== 'index.html')

describe('the files', () => {
  it('has a page for every route in every language but the shell, plus the not-found page, robots and the sitemap', () => {
    expect(prerendered).toHaveLength(LOCALES.length * (routes.length + 1) - 1)
    expect(files.size).toBe(prerendered.length + 3)
    for (const name of ['pt/index.html', 'es/index.html', 'docs/index.html', 'docs/cli/index.html', 'pt/docs/cli/index.html', 'es/docs/cli/index.html']) {
      expect(files.has(name)).toBe(true)
    }
    for (const name of ['404.html', 'robots.txt', 'sitemap.xml']) expect(files.has(name)).toBe(true)
  })

  it('leaves index.html to the shell, which any route may be served from', () => {
    expect(files.has('index.html')).toBe(false)
  })

  it('keeps the rest of the shell untouched', () => {
    for (const { locale, route } of prerendered) {
      const text = html(locale, route)
      expect(text).toContain('<meta charset="UTF-8" />')
      expect(text).toContain('<body><div id="root"></div></body>')
    }
  })
})

describe.each(prerendered)('$locale $route', ({ locale, route }) => {
  const text = html(locale, route)
  const url = new URL(localizePath(route, locale).slice(1), SITE).href

  it('has the language of the page on the html element', () => {
    expect(text).toContain(`<html lang="${HTML_LANG[locale]}">`)
  })

  it('has one title, one description and one canonical address', () => {
    expect(between(text, '<title>', '</title>')).toHaveLength(1)
    expect(metaContent(text, 'description')).toHaveLength(1)
    expect(canonical(text)).toEqual([url])
  })

  it('repeats the canonical address in og:url and lists its three languages and a default', () => {
    expect(metaContent(text, 'og:url')).toEqual([url])
    const found = alternates(text)
    expect([...found.keys()]).toEqual(['en', 'pt-BR', 'es', 'x-default'])
    expect(found.get(HTML_LANG[locale])).toBe(url)
    expect(found.get('x-default')).toBe(new URL(localizePath(route, 'en').slice(1), SITE).href)
  })

  it('describes the page in a length that a search result shows', () => {
    const [description = ''] = metaContent(text, 'description')
    expect(description.length).toBeGreaterThanOrEqual(40)
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT)
    expect(description).not.toMatch(/[`*<>]|\]\(|:$|\n/)
    expect(metaContent(text, 'og:description')).toEqual([description])
    expect(metaContent(text, 'twitter:description')).toEqual([description])
  })

  it('has the preview image, the card and the locale of the language', () => {
    expect(metaContent(text, 'og:image')).toEqual(['https://sysora.lat/brand/social-preview.png'])
    expect(metaContent(text, 'twitter:card')).toEqual(['summary_large_image'])
    expect(metaContent(text, 'og:locale')).toHaveLength(1)
    expect(metaContent(text, 'og:locale:alternate')).toHaveLength(LOCALES.length - 1)
  })
})

describe('across the site', () => {
  const pages = (locale: Locale) => prerendered.filter((page) => page.locale === locale).map(({ route }) => html(locale, route))

  it('gives every page its own canonical address', () => {
    const all = prerendered.flatMap(({ locale, route }) => canonical(html(locale, route)))
    expect(new Set(all).size).toBe(all.length)
  })

  it.each(LOCALES)('gives every page its own title and description in %s', (locale) => {
    const titles = pages(locale).flatMap((text) => between(text, '<title>', '</title>'))
    const descriptions = pages(locale).flatMap((text) => metaContent(text, 'description'))
    expect(new Set(titles).size).toBe(titles.length)
    expect(new Set(descriptions).size).toBe(descriptions.length)
  })

  it('points every alternate address at a page that exists, the same set from each language', () => {
    const known = new Set(everyPage.map(({ locale, route }) => new URL(localizePath(route, locale).slice(1), SITE).href))
    for (const route of ['/', ...routes]) {
      const locales = LOCALES.filter((locale) => files.has(fileOf(locale, route)))
      const sets = locales.map((locale) => JSON.stringify([...alternates(html(locale, route))]))
      expect(new Set(sets).size).toBe(1)
      for (const href of alternates(html(locales[0] ?? 'pt', route)).values()) expect(known.has(href)).toBe(true)
    }
  })

  it('writes the title of the translated page in its language', () => {
    expect(between(html('pt', '/docs/cli'), '<title>', '</title>')).toEqual(['Linha de comando - Sysora'])
    expect(between(html('es', '/docs/cli'), '<title>', '</title>')).toEqual(['Línea de comandos - Sysora'])
    expect(between(html('en', '/docs/cli'), '<title>', '</title>')).toEqual(['Command line - Sysora'])
  })

  it('writes the lead of the landing page as its description in each language', () => {
    for (const locale of LOCALES.filter((language) => language !== 'en')) {
      expect(metaContent(html(locale, '/'), 'description')).toEqual([MESSAGES[locale].heroLead])
    }
  })

  it('uses the written description where there is one and the page text elsewhere', () => {
    for (const locale of LOCALES) {
      for (const [route, text] of Object.entries(DESCRIPTIONS[locale])) {
        expect(metaContent(html(locale, route), 'description')).toEqual([text])
      }
    }
    const route = '/docs/security'
    const source = createNavigation(sources.pages).pageByPath.get(route)?.source ?? ''
    expect(DESCRIPTIONS.en[route]).toBeUndefined()
    expect(metaContent(html('en', route), 'description')).toEqual([describePage(sources.read(source, 'en'))])
  })
})

describe('the page that is not found', () => {
  const text = files.get('404.html') ?? ''

  it('asks robots to skip it and names no address', () => {
    expect(metaContent(text, 'robots')).toEqual(['noindex,follow'])
    expect(canonical(text)).toEqual([])
    expect(metaContent(text, 'description')).toEqual([])
    expect(metaContent(text, 'og:url')).toEqual([])
  })

  it('is in the default language', () => {
    expect(text).toContain('<html lang="en">')
    expect(between(text, '<title>', '</title>')).toEqual([`${MESSAGES.en.notFoundTitle} - Sysora`])
  })
})

describe('robots.txt', () => {
  it('lets every robot in and names the sitemap', () => {
    expect(files.get('robots.txt')).toBe('User-agent: *\nAllow: /\n\nSitemap: https://sysora.lat/sitemap.xml\n')
  })
})

describe('sitemap.xml', () => {
  const text = files.get('sitemap.xml') ?? ''
  const locations = between(text, '<loc>', '</loc>')

  it('lists every page of every language once', () => {
    expect(locations).toHaveLength(LOCALES.length * (routes.length + 1))
    expect(new Set(locations).size).toBe(locations.length)
  })

  it('lists the canonical address of each page, and the landing page that has no file of its own', () => {
    const canonicals = prerendered.flatMap(({ locale, route }) => canonical(html(locale, route)))
    expect([...locations].sort()).toEqual([...canonicals, SITE].sort())
  })

  it('gives each page its alternates, with a default', () => {
    const blocks = between(text, '<url>', '</url>')
    expect(blocks).toHaveLength(locations.length)
    for (const block of blocks) {
      const languages = tagsOf(block, /<xhtml:link\b[^>]*>/g).map((tag) => attribute(tag, 'hreflang'))
      expect(languages).toEqual(['en', 'pt-BR', 'es', 'x-default'])
    }
  })

  it('is an XML document that declares both namespaces', () => {
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true)
    expect(text).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')
    expect(text).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"')
    expect(text.endsWith('</urlset>\n')).toBe(true)
  })

  it('does not invent a modification date', () => {
    expect(text).not.toContain('lastmod')
  })
})

describe('a site served from a path', () => {
  const nested = build('https://example.com/docs/')

  it('builds every address under that path', () => {
    const text = nested.get('pt/docs/cli/index.html') ?? ''
    expect(canonical(text)).toEqual(['https://example.com/docs/pt/docs/cli'])
    expect(metaContent(text, 'og:image')).toEqual(['https://example.com/docs/brand/social-preview.png'])
    expect(canonical(nested.get('pt/index.html') ?? '')).toEqual(['https://example.com/docs/pt'])
  })

  it('points robots at the sitemap under that path', () => {
    expect(nested.get('robots.txt')).toContain('Sitemap: https://example.com/docs/sitemap.xml')
    for (const location of between(nested.get('sitemap.xml') ?? '', '<loc>', '</loc>')) {
      expect(location.startsWith('https://example.com/docs/')).toBe(true)
    }
  })
})
