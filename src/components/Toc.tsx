import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useActiveHeading } from '../hooks/useActiveHeading'
import { useLocale } from '../i18n/useLocale'
import type { Heading } from '../lib/markdown.ts'
import { Icon } from './Icon'

export function Toc({ headings }: { headings: Heading[] }) {
  const { messages } = useLocale()
  const ids = useMemo(() => headings.map((heading) => heading.id), [headings])
  const active = useActiveHeading(ids)

  if (headings.length === 0) return <aside className="toc" aria-hidden="true" />

  return (
    <aside className="toc">
      <nav aria-label={messages.toc}>
        <p className="toc-title">
          <Icon name="list" size={16} />
          {messages.toc}
        </p>
        <ul>
          {headings.map((heading) => (
            <li key={heading.id} className={`toc-level-${heading.level}`}>
              <Link to={{ hash: heading.id }} className={heading.id === active ? 'active' : undefined}>
                {heading.text}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}
