import { describe, expect, it } from 'vitest'
import { MANAGED, applyHead, applyTags, renderTags } from './head.ts'
import type { Tag } from './seo.ts'

const shell = [
  '<!doctype html>',
  '<html lang="en">',
  '  <head>',
  '    <meta charset="UTF-8" />',
  '    <title>Sysora</title>',
  '    <script>window.keep = true</script>',
  '  </head>',
  '  <body></body>',
  '</html>',
  '',
].join('\n')

const tags: Tag[] = [
  { tag: 'title', text: 'Page - Sysora' },
  { tag: 'meta', attributes: { name: 'description', content: 'A page.' } },
  { tag: 'link', attributes: { rel: 'canonical', href: 'https://sysora.lat/docs/cli' } },
]

describe('renderTags', () => {
  it('marks every meta and link as managed and leaves the title alone', () => {
    const lines = renderTags(tags).split('\n')
    expect(lines).toEqual([
      '    <title>Page - Sysora</title>',
      `    <meta name="description" content="A page." ${MANAGED} />`,
      `    <link rel="canonical" href="https://sysora.lat/docs/cli" ${MANAGED} />`,
    ])
  })

  it('escapes text and attribute values', () => {
    const out = renderTags([
      { tag: 'title', text: 'A <b> & "c"' },
      { tag: 'meta', attributes: { name: 'description', content: 'Say "hi" & <go>' } },
    ])
    expect(out).toContain('<title>A &lt;b&gt; &amp; "c"</title>')
    expect(out).toContain('content="Say &quot;hi&quot; &amp; &lt;go&gt;"')
  })

  it('uses the given indentation', () => {
    expect(renderTags([{ tag: 'title', text: 'T' }], '\t')).toBe('\t<title>T</title>')
  })
})

describe('applyHead', () => {
  it('puts the tags before the closing head tag and drops the old title', () => {
    const html = applyHead(shell, tags, 'en')
    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html).toContain('<title>Page - Sysora</title>')
    expect(html).not.toContain('<title>Sysora</title>')
    expect(html.indexOf('rel="canonical"')).toBeLessThan(html.indexOf('</head>'))
  })

  it('keeps everything that is not managed', () => {
    const html = applyHead(shell, tags, 'en')
    expect(html).toContain('<meta charset="UTF-8" />')
    expect(html).toContain('<script>window.keep = true</script>')
    expect(html).toContain('<body></body>')
  })

  it('is idempotent', () => {
    const once = applyHead(shell, tags, 'en')
    expect(applyHead(once, tags, 'en')).toBe(once)
  })

  it('replaces the tags that an earlier pass wrote', () => {
    const first = applyHead(shell, tags, 'en')
    const second = applyHead(first, [{ tag: 'title', text: 'Other' }, { tag: 'meta', attributes: { name: 'description', content: 'Other.' } }], 'en')
    expect(second).not.toContain('canonical')
    expect(second).not.toContain('A page.')
    expect(second).toContain('content="Other."')
    expect(second.match(/name="description"/g)).toHaveLength(1)
  })

  it.each([
    ['<html lang="en">', 'pt-BR'],
    ["<html lang='en'>", 'es'],
    ['<html class="x" lang="en" data-a="b">', 'pt-BR'],
  ])('sets the language of %s to %s', (opening, lang) => {
    const html = applyHead(shell.replace('<html lang="en">', opening), tags, lang)
    expect(html).toMatch(new RegExp(`lang="${lang}"`))
    expect(html).not.toMatch(/lang=["']en["']/)
  })

  it('does not read replacement patterns in the text', () => {
    const html = applyHead(shell, [{ tag: 'title', text: "Costs $& and $1 and $' here" }], 'en')
    expect(html).toContain("<title>Costs $&amp; and $1 and $' here</title>")
  })

  it('indents the tags one level deeper than the closing head tag', () => {
    const flat = applyHead('<html lang="en">\n<head>\n<meta charset="UTF-8" />\n</head>\n<body></body>\n</html>\n', tags, 'en')
    expect(flat).toContain('\n  <title>Page - Sysora</title>\n')
    expect(flat).toContain('\n</head>\n')

    const deep = applyHead('<html lang="en">\n    <head>\n    </head>\n</html>\n', tags, 'en')
    expect(deep).toContain('\n      <title>Page - Sysora</title>\n')
    expect(deep).toContain('\n    </head>\n')
  })

  it('puts the tags on lines of their own in a minified page', () => {
    const html = applyHead('<html lang="en"><head><meta charset="UTF-8"></head><body></body></html>', tags, 'en')
    expect(html).toContain('<meta charset="UTF-8">\n  <title>Page - Sysora</title>\n')
    expect(html).toContain('data-seo />\n</head><body>')
    expect(applyHead(html, tags, 'en')).toBe(html)
  })

  it('refuses a page without a closing head tag', () => {
    expect(() => applyHead('<html></html>', tags, 'en')).toThrow('closing head tag')
  })
})

class FakeElement {
  readonly attributes = new Map<string, string>()
  readonly tagName: string
  private readonly head: FakeHead

  constructor(tagName: string, head: FakeHead) {
    this.tagName = tagName
    this.head = head
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value)
  }

  remove(): void {
    this.head.children = this.head.children.filter((child) => child !== this)
  }
}

class FakeHead {
  children: FakeElement[] = []

  querySelectorAll(selector: string): FakeElement[] {
    const attribute = /^\[([\w-]+)\]$/.exec(selector)?.[1]
    if (attribute === undefined) throw new Error(`Unsupported selector ${selector}`)
    return this.children.filter((child) => child.attributes.has(attribute))
  }

  append(child: FakeElement): void {
    this.children.push(child)
  }
}

class FakeDocument {
  title = ''
  readonly head = new FakeHead()

  createElement(tagName: string): FakeElement {
    return new FakeElement(tagName, this.head)
  }
}

function describeHead(doc: FakeDocument): string[] {
  return doc.head.children.map((child) => `${child.tagName} ${[...child.attributes].map(([name, value]) => `${name}=${value}`).join(' ')}`.trim())
}

describe('applyTags', () => {
  it('sets the title and appends managed elements', () => {
    const doc = new FakeDocument()
    applyTags(doc as unknown as Document, tags)
    expect(doc.title).toBe('Page - Sysora')
    expect(describeHead(doc)).toEqual([
      `meta name=description content=A page. ${MANAGED}=`,
      `link rel=canonical href=https://sysora.lat/docs/cli ${MANAGED}=`,
    ])
  })

  it('replaces what an earlier call wrote and keeps what it did not', () => {
    const doc = new FakeDocument()
    const own = doc.createElement('meta')
    own.setAttribute('charset', 'UTF-8')
    doc.head.append(own)

    applyTags(doc as unknown as Document, tags)
    applyTags(doc as unknown as Document, [
      { tag: 'title', text: 'Next - Sysora' },
      { tag: 'meta', attributes: { name: 'robots', content: 'noindex,follow' } },
    ])

    expect(doc.title).toBe('Next - Sysora')
    expect(describeHead(doc)).toEqual(['meta charset=UTF-8', `meta name=robots content=noindex,follow ${MANAGED}=`])
  })

  it('leaves no managed element behind when given only a title', () => {
    const doc = new FakeDocument()
    applyTags(doc as unknown as Document, tags)
    applyTags(doc as unknown as Document, [{ tag: 'title', text: 'Only' }])
    expect(describeHead(doc)).toEqual([])
  })
})
