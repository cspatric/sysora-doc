import { splitLead } from '../lib/lead'

interface LeadProps {
  text: string
  className: string
}

export function Lead({ text, className }: LeadProps) {
  const { strong, muted } = splitLead(text)
  return (
    <p className={className}>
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
