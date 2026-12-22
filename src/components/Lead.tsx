import type { CSSProperties } from 'react'
import { splitLead } from '../lib/lead'

interface LeadProps {
  text: string
  className: string
  style?: CSSProperties
}

export function Lead({ text, className, style }: LeadProps) {
  const { strong, muted } = splitLead(text)
  return (
    <p className={className} style={style}>
      <span className="lead-strong">{strong}</span>
      {muted !== '' && (
        <>
          {' '}
          <span className="lead-muted">{muted}</span>
        </>
      )}
    </p>
  )
}
