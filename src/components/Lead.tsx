import type { CSSProperties } from 'react'
import { TwoTone } from './TwoTone'

interface LeadProps {
  text: string
  className: string
  style?: CSSProperties
}

export function Lead({ text, className, style }: LeadProps) {
  return (
    <p className={className} style={style}>
      <TwoTone text={text} />
    </p>
  )
}
