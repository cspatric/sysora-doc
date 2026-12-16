import { useState, type ReactNode } from 'react'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'

interface CodeBlockProps {
  language: string | null
  text: string
  children: ReactNode
}

export function CodeBlock({ language, text, children }: CodeBlockProps) {
  const { messages } = useLocale()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="code-block">
      {language && <span className="code-language">{language}</span>}
      <button type="button" className="code-copy" onClick={copy} aria-label={messages.copyCode} title={messages.copyCode}>
        <Icon name={copied ? 'check' : 'copy'} size={16} />
      </button>
      <pre>{children}</pre>
    </div>
  )
}
