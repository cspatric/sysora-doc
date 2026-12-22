import { OPEN_GRAPH_LOCALES, SITE_NAME, SOCIAL_IMAGE } from '../config/seo.ts'
import { DESCRIPTIONS } from '../i18n/descriptions.ts'
import { DEFAULT_LOCALE, HTML_LANG, LOCALES, localizePath, type Locale } from '../i18n/locales.ts'
import type { Messages } from '../i18n/messages.ts'
import { describePage } from './description.ts'

export type PageKind = 'landing' | 'doc' | 'not-found'

export type SiteMessages = Pick<Messages, 'heroTitle' | 'heroAccent' | 'heroLead' | 'notFoundTitle'>

export interface PageSeo {
  kind: PageKind
  locale: Locale
  route: string
  title: string
  heading: string
  description: string
  imageAlt: string
}

export type Tag =
  | { tag: 'title'; text: string }
  | { tag: 'meta' | 'link'; attributes: Record<string, string> }

export interface TagOptions {
  shell?: boolean
}

export function pageUrl(site: string, locale: Locale, route: string): string {
  return new URL(localizePath(route, locale).slice(1), site).href
}

export function docTitle(label: string): string {
  return `${label} - ${SITE_NAME}`
}

function headline(messages: SiteMessages): string {
  return `${messages.heroTitle} ${messages.heroAccent}`.replace(/\.$/, '')
}

export function landingSeo(locale: Locale, messages: SiteMessages): PageSeo {
  const heading = headline(messages)
  return {
    kind: 'landing',
    locale,
    route: '/',
    title: `${SITE_NAME} - ${heading}`,
    heading,
    description: messages.heroLead,
    imageAlt: `${SITE_NAME}: ${heading}`,
  }
}

export function docSeo(locale: Locale, route: string, label: string, markdown: string, messages: SiteMessages): PageSeo {
  return {
    kind: 'doc',
    locale,
    route,
    title: docTitle(label),
    heading: label,
    description: DESCRIPTIONS[locale][route] ?? (describePage(markdown) || messages.heroLead),
    imageAlt: `${SITE_NAME}: ${headline(messages)}`,
  }
}

export function notFoundSeo(locale: Locale, messages: SiteMessages): PageSeo {
  return {
    kind: 'not-found',
    locale,
    route: '/',
    title: docTitle(messages.notFoundTitle),
    heading: messages.notFoundTitle,
    description: '',
    imageAlt: '',
  }
}

function meta(name: string, content: string): Tag {
  return { tag: 'meta', attributes: { name, content } }
}

function property(name: string, content: string): Tag {
  return { tag: 'meta', attributes: { property: name, content } }
}

function alternate(hreflang: string, href: string): Tag {
  return { tag: 'link', attributes: { rel: 'alternate', hreflang, href } }
}

export function seoTags(seo: PageSeo, site: string, options: TagOptions = {}): Tag[] {
  const tags: Tag[] = [{ tag: 'title', text: seo.title }]

  if (seo.kind === 'not-found') {
    tags.push(meta('robots', 'noindex,follow'))
    return tags
  }

  const url = pageUrl(site, seo.locale, seo.route)
  const image = new URL(SOCIAL_IMAGE.path, site).href

  tags.push(meta('description', seo.description))
  if (!options.shell) {
    tags.push({ tag: 'link', attributes: { rel: 'canonical', href: url } })
    for (const locale of LOCALES) tags.push(alternate(HTML_LANG[locale], pageUrl(site, locale, seo.route)))
    tags.push(alternate('x-default', pageUrl(site, DEFAULT_LOCALE, seo.route)))
  }

  tags.push(
    property('og:type', 'website'),
    property('og:site_name', SITE_NAME),
    property('og:title', seo.heading),
    property('og:description', seo.description),
  )
  if (!options.shell) tags.push(property('og:url', url))
  tags.push(property('og:locale', OPEN_GRAPH_LOCALES[seo.locale]))
  for (const locale of LOCALES) {
    if (locale !== seo.locale) tags.push(property('og:locale:alternate', OPEN_GRAPH_LOCALES[locale]))
  }
  tags.push(
    property('og:image', image),
    property('og:image:type', SOCIAL_IMAGE.type),
    property('og:image:width', String(SOCIAL_IMAGE.width)),
    property('og:image:height', String(SOCIAL_IMAGE.height)),
    property('og:image:alt', seo.imageAlt),
    meta('twitter:card', 'summary_large_image'),
    meta('twitter:title', seo.heading),
    meta('twitter:description', seo.description),
    meta('twitter:image', image),
    meta('twitter:image:alt', seo.imageAlt),
  )

  return tags
}
