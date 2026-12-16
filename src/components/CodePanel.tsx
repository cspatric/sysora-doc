import { useMemo } from 'react'
import type { SnippetLanguage } from '../lib/mcpClients.ts'
import { tokenize } from '../lib/snippetTokens.ts'
import { CopyButton } from './CopyButton'

interface CodePanelProps {
  destination: string
  language: SnippetLanguage
  code: string
}

export function CodePanel({ destination, language, code }: CodePanelProps) {
  const tokens = useMemo(() => tokenize(code, language), [code, language])

  return (
    <div className="code-panel">
      <div className="code-panel-bar">
        <span>{destination}</span>
        <CopyButton text={code} />
      </div>
      <pre tabIndex={0}>
        <code>
          {tokens.map((token, index) => (
            <span key={index} className={token.kind === 'plain' ? undefined : `tok-${token.kind}`}>
              {token.text}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
