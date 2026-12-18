import { Children, isValidElement, useState, type ComponentPropsWithoutRef } from 'react'
import type { ExtraProps } from 'react-markdown'
import { useLocale } from '../i18n/useLocale'
import { isCollapsible } from '../lib/notices'

type QuoteProps = ComponentPropsWithoutRef<'blockquote'> & ExtraProps & { 'data-notice'?: string }

export function IntroNotice({ node, children, ...props }: QuoteProps) {
  const { messages } = useLocale()
  const [open, setOpen] = useState(false)

  if (props['data-notice'] !== 'intro' || !node || !isCollapsible(node)) return <blockquote>{children}</blockquote>

  const blocks = Children.toArray(children).filter(isValidElement)

  return (
    <blockquote className="intro-notice" data-open={open}>
      {open ? blocks : blocks.slice(0, 1)}
      <button type="button" className="intro-notice-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? messages.noticeLess : messages.noticeMore}
      </button>
    </blockquote>
  )
}
