import type { Plugin } from 'vite'
import { normalizeSiteUrl } from '../src/config/seo.ts'
import { MESSAGES } from '../src/i18n/messages.ts'
import { applyHead } from '../src/lib/head.ts'
import { landingSeo, seoTags } from '../src/lib/seo.ts'

export function shellHtml(html: string, site: string): string {
  return applyHead(html, seoTags(landingSeo('en', MESSAGES.en), site, { shell: true }), 'en')
}

export function seoShell(): Plugin {
  let site = normalizeSiteUrl(undefined)

  return {
    name: 'sysora-docs:seo-shell',
    configResolved(config) {
      const value: unknown = config.env['VITE_SITE_URL']
      site = normalizeSiteUrl(typeof value === 'string' ? value : undefined)
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) => shellHtml(html, site),
    },
  }
}
