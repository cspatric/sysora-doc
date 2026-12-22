import { describe, expect, it } from 'vitest'
import { MESSAGES } from '../src/i18n/messages.ts'
import { seoShell, shellHtml } from './plugin.ts'

const SHELL = [
  '<!doctype html>',
  '<html lang="en">',
  '  <head>',
  '    <meta charset="UTF-8" />',
  '    <title>Sysora</title>',
  '  </head>',
  '  <body></body>',
  '</html>',
  '',
].join('\n')

describe('shellHtml', () => {
  const html = shellHtml(SHELL, 'https://sysora.lat/')

  it('describes the landing page in English', () => {
    expect(html).toContain(`<meta name="description" content="${MESSAGES.en.heroLead}" data-seo />`)
    expect(html).toContain('<html lang="en">')
    expect(html.match(/<title>/g)).toHaveLength(1)
  })

  it('carries the preview image with an absolute address', () => {
    expect(html).toContain('property="og:image" content="https://sysora.lat/brand/social-preview.png"')
    expect(html).toContain('name="twitter:card" content="summary_large_image"')
  })

  it('names no page address, because every route shares the shell', () => {
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('hreflang')
    expect(html).not.toContain('og:url')
  })

  it('builds the image address from the site it is given', () => {
    expect(shellHtml(SHELL, 'https://example.com/docs/')).toContain('content="https://example.com/docs/brand/social-preview.png"')
  })

  it('is idempotent', () => {
    expect(shellHtml(html, 'https://sysora.lat/')).toBe(html)
  })
})

describe('seoShell', () => {
  it('is a post-order html transform', () => {
    const plugin = seoShell()
    expect(plugin.name).toBe('sysora-docs:seo-shell')
    const hook = plugin.transformIndexHtml
    expect(typeof hook === 'object' && hook !== null && 'order' in hook ? hook.order : undefined).toBe('post')
  })
})
