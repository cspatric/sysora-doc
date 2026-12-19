import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { site } from '../content/site'
import { agentLogos } from '../config/agents'
import { useCopy } from '../hooks/useCopy'
import { useLocale } from '../i18n/useLocale'
import { buildSetupPrompt } from '../lib/setupPrompt'
import { Icon } from './Icon'

export function SetupPrompt({ up = false }: { up?: boolean }) {
  const { messages } = useLocale()
  const { copied, copy } = useCopy()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const prompt = useMemo(
    () => buildSetupPrompt(messages.setup.prompt, { version: site.version, repository: site.repository }),
    [messages],
  )

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={root} className={`setup${open ? ' is-open' : ''}${up ? ' is-up' : ''}`}>
      <div className="setup-bar">
        <span className="setup-agents" aria-hidden="true">
          {agentLogos.map((logo) => {
            const [first] = logo.colors
            const gradient = logo.colors.length > 1 ? `${id}-${logo.name}` : null
            return (
              <span key={logo.name} className="setup-agent">
                <svg viewBox="0 0 24 24" width="16" height="16" fillRule="evenodd" focusable="false">
                  {gradient && (
                    <defs>
                      <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
                        {logo.colors.map((color, index) => (
                          <stop key={color} offset={index / (logo.colors.length - 1)} stopColor={color} />
                        ))}
                      </linearGradient>
                    </defs>
                  )}
                  <path d={logo.path} fill={gradient ? `url(#${gradient})` : first} />
                </svg>
              </span>
            )
          })}
        </span>
        <button type="button" className="setup-toggle" aria-expanded={open} aria-controls={`${id}-prompt`} onClick={() => setOpen((value) => !value)}>
          <span className="setup-label">{messages.setup.label}</span>
          <Icon name="chevron" size={18} className="setup-chevron" />
        </button>
        <button type="button" className={`setup-copy${copied ? ' is-copied' : ''}`} onClick={() => void copy(prompt)}>
          <Icon name={copied ? 'check' : 'copy'} size={15} />
          {copied ? messages.setup.copied : messages.setup.copy}
        </button>
        <span className="sr-only" role="status">
          {copied ? messages.setup.copied : ''}
        </span>
      </div>
      <div className="setup-preview" id={`${id}-prompt`}>
        <pre tabIndex={0} aria-label={messages.setup.preview}>
          {prompt}
        </pre>
      </div>
    </div>
  )
}
