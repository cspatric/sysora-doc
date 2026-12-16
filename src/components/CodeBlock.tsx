import type { ReactNode } from 'react'
import { useCopy } from '../hooks/useCopy'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'

interface CodeBlockProps {
  language: string | null
  text: string
  children: ReactNode
}

export function CodeBlock({ language, text, children }: CodeBlockProps) {
  const { messages } = useLocale()
  const { copied, copy } = useCopy()

  return (
    <div className="code-block">
      {language && <span className="code-language">{language}</span>}
      <button type="button" className="code-copy" onClick={() => void copy(text)} aria-label={messages.copyCode} title={messages.copyCode}>
        <Icon name={copied ? 'check' : 'copy'} size={16} />
      </button>
      <pre>{children}</pre>
    </div>
  )
}
