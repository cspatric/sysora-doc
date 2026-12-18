import { Children, isValidElement, useMemo, type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from 'react'
import ReactMarkdown, { type Components, type ExtraProps } from 'react-markdown'
import { Link } from 'react-router-dom'
import rehypeHighlight from 'rehype-highlight'
import rehypeSlug from 'rehype-slug'
import remarkGfm from 'remark-gfm'
import { pageByPath, routesBySource } from '../content/nav'
import { site } from '../content/site'
import { useLocale, type LocaleState } from '../i18n/useLocale'
import { copyableText } from '../lib/console'
import { rehypeExplicitIds } from '../lib/explicitIds'
import { resolveLink, type LinkContext } from '../lib/links.ts'
import { rehypeIntroNotices } from '../lib/notices'
import { toText } from '../lib/reactText'
import { CodeBlock } from './CodeBlock'
import { IntroNotice } from './IntroNotice'
import { Mermaid } from './Mermaid'

const linkContext: LinkContext = {
  routes: routesBySource,
  repository: site.repository,
  branch: site.branch,
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'

function headingComponent(Tag: HeadingTag) {
  return function Heading({ id, children }: ComponentPropsWithoutRef<HeadingTag> & ExtraProps) {
    const { messages } = useLocale()
    return (
      <Tag id={id}>
        {children}
        {id && (
          <Link className="permalink" to={{ hash: id }} aria-label={messages.permalink} title={messages.permalink}>
            ¶
          </Link>
        )}
      </Tag>
    )
  }
}

function Pre({ children }: ComponentPropsWithoutRef<'pre'> & ExtraProps) {
  const code = Children.toArray(children).find(isValidElement) as
    | ReactElement<{ className?: string; children?: ReactNode }>
    | undefined
  const language = /language-([\w-]+)/.exec(code?.props.className ?? '')?.[1] ?? null
  const text = toText(code?.props.children).replace(/\n$/, '')

  if (language === 'mermaid') return <Mermaid chart={text} />
  return (
    <CodeBlock language={language === 'text' ? null : language} text={copyableText(language, text)}>
      {children}
    </CodeBlock>
  )
}

function Table({ children }: ComponentPropsWithoutRef<'table'> & ExtraProps) {
  return (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  )
}

function createComponents(source: string, { localize, labelOf }: Pick<LocaleState, 'localize' | 'labelOf'>): Components {
  return {
    h1: headingComponent('h1'),
    h2: headingComponent('h2'),
    h3: headingComponent('h3'),
    h4: headingComponent('h4'),
    h5: headingComponent('h5'),
    h6: headingComponent('h6'),
    pre: Pre,
    table: Table,
    blockquote: IntroNotice,
    a({ href, children }) {
      if (!href) return <a>{children}</a>
      const resolved = resolveLink(href, source, linkContext)
      if (resolved.kind === 'anchor') return <Link to={{ hash: resolved.hash }}>{children}</Link>
      if (resolved.kind === 'internal') {
        const typed = toText(children).trim()
        const target = typed === href && !resolved.to.includes('#') ? pageByPath.get(resolved.to) : undefined
        return <Link to={localize(resolved.to)}>{target ? labelOf(target) : children}</Link>
      }
      return (
        <a href={resolved.href} target="_blank" rel="noreferrer noopener">
          {children}
        </a>
      )
    },
  }
}

const remarkPlugins = [remarkGfm]
const rehypePlugins = [rehypeExplicitIds, rehypeIntroNotices, rehypeSlug, [rehypeHighlight, { ignoreMissing: true }]] as NonNullable<
  ComponentPropsWithoutRef<typeof ReactMarkdown>['rehypePlugins']
>

export function Markdown({ source, text }: { source: string; text: string }) {
  const { localize, labelOf } = useLocale()
  const components = useMemo(() => createComponents(source, { localize, labelOf }), [source, localize, labelOf])

  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
      {text}
    </ReactMarkdown>
  )
}
