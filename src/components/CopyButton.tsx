import { useCopy } from '../hooks/useCopy'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'

export function CopyButton({ text }: { text: string }) {
  const { messages } = useLocale()
  const { copied, copy } = useCopy()

  return (
    <>
      <button type="button" className={`copy-button${copied ? ' is-copied' : ''}`} onClick={() => void copy(text)}>
        <Icon name={copied ? 'check' : 'copy'} size={14} />
        {copied ? messages.connectCopied : messages.connectCopy}
      </button>
      <span className="sr-only" role="status">
        {copied ? messages.connectCopied : ''}
      </span>
    </>
  )
}
