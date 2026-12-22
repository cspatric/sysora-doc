import { splitLead } from '../lib/lead'

export function TwoTone({ text }: { text: string }) {
  const { strong, muted } = splitLead(text)
  return (
    <>
      <span className="lead-strong">{strong}</span>
      {muted !== '' && (
        <>
          {' '}
          <span className="lead-muted">{muted}</span>
        </>
      )}
    </>
  )
}
