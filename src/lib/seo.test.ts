import { describe, expect, it } from 'vitest'
import { SITE_NAME, SOCIAL_IMAGE } from '../config/seo.ts'
import { DESCRIPTIONS } from '../i18n/descriptions.ts'
import { LOCALES } from '../i18n/locales.ts'
import { MESSAGES } from '../i18n/messages.ts'
import { docSeo, docTitle, landingSeo, notFoundSeo, pageUrl, seoTags, type Tag } from './seo.ts'

const SITE = 'https://sysora.lat/'

function attributesOf(tags: readonly Tag[], kind: 'meta' | 'link'): Record<string, string>[] {
  return tags.flatMap((tag) => (tag.tag === kind ? [tag.attributes] : []))
}

function contents(tags: readonly Tag[], key: string): string[] {
  return attributesOf(tags, 'meta')
    .filter((attributes) => attributes['name'] === key || attributes['property'] === key)
    .map((attributes) => attributes['content'] ?? '')
}

function links(tags: readonly Tag[], rel: string): Record<string, string>[] {
  return attributesOf(tags, 'link').filter((attributes) => attributes['rel'] === rel)
}

const prose = 'The agent reads the host every ten seconds and reports what it finds, in a form that a person can act on without guessing.'

describe('pageUrl', () => {
  it.each([
    ['en', '/', 'https://sysora.lat/'],
    ['pt', '/', 'https://sysora.lat/pt'],
    ['es', '/', 'https://sysora.lat/es'],
    ['en', '/docs/cli', 'https://sysora.lat/docs/cli'],
    ['pt', '/docs/cli', 'https://sysora.lat/pt/docs/cli'],
    ['es', '/docs', 'https://sysora.lat/es/docs'],
  ] as const)('%s %s', (locale, route, expected) => {
    expect(pageUrl(SITE, locale, route)).toBe(expected)
  })

  it('keeps the base path of the site', () => {
    expect(pageUrl('https://example.com/docs/', 'pt', '/docs/cli')).toBe('https://example.com/docs/pt/docs/cli')
    expect(pageUrl('https://example.com/docs/', 'en', '/')).toBe('https://example.com/docs/')
  })
})

describe('titles and descriptions', () => {
  it('builds the title of a documentation page', () => {
    expect(docTitle('Command line')).toBe('Command line - Sysora')
  })

  it.each(LOCALES)('lands with the headline of the hero in %s', (locale) => {
    const messages = MESSAGES[locale]
    const seo = landingSeo(locale, messages)
    expect(seo.kind).toBe('landing')
    expect(seo.route).toBe('/')
    expect(seo.title).toBe(`${SITE_NAME} - ${seo.heading}`)
    expect(seo.heading).toBe(`${messages.heroTitle} ${messages.heroAccent}`.replace(/\.$/, ''))
    expect(seo.heading).not.toMatch(/\.$/)
    expect(seo.description).toBe(messages.heroLead)
  })

  it('prefers the description written for a route', () => {
    const route = '/docs/distribution'
    const seo = docSeo('en', route, 'Distribution', `# T\n\n${prose}`, MESSAGES.en)
    expect(seo.description).toBe(DESCRIPTIONS.en[route])
  })

  it('derives the description from the page otherwise', () => {
    const seo = docSeo('en', '/docs/cli-example', 'Example', `# T\n\n${prose}`, MESSAGES.en)
    expect(seo.description).toBe(prose)
    expect(seo.kind).toBe('doc')
    expect(seo.title).toBe('Example - Sysora')
    expect(seo.heading).toBe('Example')
  })

  it('falls back to the lead of the site for a page without prose', () => {
    expect(docSeo('pt', '/docs/empty', 'Vazia', '# T\n\n- item', MESSAGES.pt).description).toBe(MESSAGES.pt.heroLead)
  })

  it('does not index the page that is not found', () => {
    const seo = notFoundSeo('es', MESSAGES.es)
    expect(seo.kind).toBe('not-found')
    expect(seo.title).toBe(docTitle(MESSAGES.es.notFoundTitle))
    expect(seo.description).toBe('')
  })
})

describe('seoTags', () => {
  const landing = seoTags(landingSeo('en', MESSAGES.en), SITE)
  const doc = seoTags(docSeo('pt', '/docs/cli', 'Linha de comando', `# T\n\n${prose}`, MESSAGES.pt), SITE)

  it('starts with the title', () => {
    expect(landing[0]).toEqual({ tag: 'title', text: landingSeo('en', MESSAGES.en).title })
    expect(landing.filter((tag) => tag.tag === 'title')).toHaveLength(1)
  })

  it('names the page once, with its canonical address', () => {
    expect(links(landing, 'canonical')).toEqual([{ rel: 'canonical', href: 'https://sysora.lat/' }])
    expect(links(doc, 'canonical')).toEqual([{ rel: 'canonical', href: 'https://sysora.lat/pt/docs/cli' }])
    expect(contents(doc, 'og:url')).toEqual(['https://sysora.lat/pt/docs/cli'])
    expect(contents(doc, 'description')).toEqual([prose])
  })

  it('lists every language of the page and a default', () => {
    expect(links(doc, 'alternate')).toEqual([
      { rel: 'alternate', hreflang: 'en', href: 'https://sysora.lat/docs/cli' },
      { rel: 'alternate', hreflang: 'pt-BR', href: 'https://sysora.lat/pt/docs/cli' },
      { rel: 'alternate', hreflang: 'es', href: 'https://sysora.lat/es/docs/cli' },
      { rel: 'alternate', hreflang: 'x-default', href: 'https://sysora.lat/docs/cli' },
    ])
  })

  it('describes the page for Open Graph in its own language and offers the others', () => {
    expect(contents(doc, 'og:type')).toEqual(['website'])
    expect(contents(doc, 'og:site_name')).toEqual([SITE_NAME])
    expect(contents(doc, 'og:title')).toEqual(['Linha de comando'])
    expect(contents(doc, 'og:description')).toEqual([prose])
    expect(contents(doc, 'og:locale')).toEqual(['pt_BR'])
    expect(contents(doc, 'og:locale:alternate')).toEqual(['en_US', 'es_LA'])
    expect(contents(landing, 'og:title')).toEqual([landingSeo('en', MESSAGES.en).heading])
  })

  it('points the previews at the social image', () => {
    const image = 'https://sysora.lat/brand/social-preview.png'
    expect(contents(doc, 'og:image')).toEqual([image])
    expect(contents(doc, 'twitter:image')).toEqual([image])
    expect(contents(doc, 'og:image:type')).toEqual([SOCIAL_IMAGE.type])
    expect(contents(doc, 'og:image:width')).toEqual([String(SOCIAL_IMAGE.width)])
    expect(contents(doc, 'og:image:height')).toEqual([String(SOCIAL_IMAGE.height)])
    expect(contents(doc, 'og:image:alt')).toHaveLength(1)
    expect(contents(doc, 'twitter:image:alt')).toEqual(contents(doc, 'og:image:alt'))
    expect(contents(doc, 'twitter:card')).toEqual(['summary_large_image'])
    expect(contents(doc, 'twitter:title')).toEqual(contents(doc, 'og:title'))
    expect(contents(doc, 'twitter:description')).toEqual(contents(doc, 'og:description'))
  })

  it('builds the image address from the site, base path included', () => {
    const tags = seoTags(landingSeo('en', MESSAGES.en), 'https://example.com/docs/')
    expect(contents(tags, 'og:image')).toEqual(['https://example.com/docs/brand/social-preview.png'])
    expect(links(tags, 'canonical')).toEqual([{ rel: 'canonical', href: 'https://example.com/docs/' }])
  })

  it('leaves out what depends on the address of a page in the shell', () => {
    const shell = seoTags(landingSeo('en', MESSAGES.en), SITE, { shell: true })
    expect(links(shell, 'canonical')).toEqual([])
    expect(links(shell, 'alternate')).toEqual([])
    expect(contents(shell, 'og:url')).toEqual([])
    expect(contents(shell, 'description')).toEqual([MESSAGES.en.heroLead])
    expect(contents(shell, 'og:image')).toHaveLength(1)
    expect(contents(shell, 'og:title')).toHaveLength(1)
  })

  it('asks robots to skip the page that is not found and says nothing else about it', () => {
    const tags = seoTags(notFoundSeo('en', MESSAGES.en), SITE)
    expect(tags).toEqual([
      { tag: 'title', text: docTitle(MESSAGES.en.notFoundTitle) },
      { tag: 'meta', attributes: { name: 'robots', content: 'noindex,follow' } },
    ])
  })

  it.each(LOCALES)('writes only non-empty values for the landing page in %s', (locale) => {
    const tags = seoTags(landingSeo(locale, MESSAGES[locale]), SITE)
    for (const attributes of [...attributesOf(tags, 'meta'), ...attributesOf(tags, 'link')]) {
      for (const value of Object.values(attributes)) expect(value.trim()).not.toBe('')
    }
  })
})
