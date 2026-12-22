import { createNavigation, type PageEntry } from '../src/content/navigation.ts'
import { DEFAULT_LOCALE, HTML_LANG, LOCALES, localizePath, type Locale } from '../src/i18n/locales.ts'
import type { Messages } from '../src/i18n/messages.ts'
import { applyHead } from '../src/lib/head.ts'
import { docSeo, landingSeo, notFoundSeo, pageUrl, seoTags, type SiteMessages } from '../src/lib/seo.ts'

export type SeoMessages = SiteMessages & Pick<Messages, 'pages'>

export interface SeoInput {
  site: string
  shell: string
  pages: readonly PageEntry[]
  messages: Readonly<Record<Locale, SeoMessages>>
  read: (source: string, locale: Locale) => string
}

const SHELL_FILE = 'index.html'

function fileFor(locale: Locale, route: string): string {
  const path = localizePath(route, locale)
  return path === '/' ? SHELL_FILE : `${path.slice(1)}/index.html`
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function robots(site: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', site).href}\n`
}

function sitemap(site: string, routes: readonly string[]): string {
  const alternates = (route: string): string =>
    [
      ...LOCALES.map((locale) => [HTML_LANG[locale], pageUrl(site, locale, route)] as const),
      ['x-default', pageUrl(site, DEFAULT_LOCALE, route)] as const,
    ]
      .map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}" />`)
      .join('\n')

  const urls = routes.flatMap((route) =>
    LOCALES.map(
      (locale) => `  <url>\n    <loc>${escapeXml(pageUrl(site, locale, route))}</loc>\n${alternates(route)}\n  </url>`,
    ),
  )

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

export function buildSeoFiles(input: SeoInput): Map<string, string> {
  const { site, shell, messages } = input
  const navigation = createNavigation([...input.pages])
  const files = new Map<string, string>()

  for (const locale of LOCALES) {
    const localized = messages[locale]
    const lang = HTML_LANG[locale]

    const landing = fileFor(locale, '/')
    if (landing !== SHELL_FILE) files.set(landing, applyHead(shell, seoTags(landingSeo(locale, localized), site), lang))

    for (const page of navigation.pages) {
      const label = localized.pages[page.source] ?? page.label
      const seo = docSeo(locale, page.path, label, input.read(page.source, locale), localized)
      files.set(fileFor(locale, page.path), applyHead(shell, seoTags(seo, site), lang))
    }
  }

  files.set('404.html', applyHead(shell, seoTags(notFoundSeo(DEFAULT_LOCALE, messages[DEFAULT_LOCALE]), site), HTML_LANG[DEFAULT_LOCALE]))
  files.set('robots.txt', robots(site))
  files.set('sitemap.xml', sitemap(site, ['/', ...navigation.pages.map((page) => page.path)]))

  return files
}
