import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { mcpEndpoint } from '../config/mcp'
import { useLocale } from '../i18n/useLocale'
import {
  CLIENTS,
  CLIENT_NAMES,
  CLONE_COMMAND,
  DOCS_REPOSITORY,
  SERVER_SETTINGS,
  snippetFor,
  transportsFor,
  type ClientId,
  type Target,
} from '../lib/mcpClients.ts'
import { CodePanel } from './CodePanel'
import { Lead } from './Lead'

type Transport = Target['transport']

export function Connect() {
  const { messages } = useLocale()
  const id = useId()
  const endpoint = useMemo(() => mcpEndpoint(), [])
  const transports = transportsFor(endpoint)
  const [transport, setTransport] = useState<Transport>(transports[0] ?? 'local')
  const [client, setClient] = useState<ClientId>('claude-code')
  const tabs = useRef<Partial<Record<ClientId, HTMLButtonElement | null>>>({})

  const snippet = useMemo(() => {
    const target: Target = transport === 'remote' && endpoint !== null ? { transport: 'remote', endpoint } : { transport: 'local' }
    return snippetFor(client, target)
  }, [client, transport, endpoint])

  const moveTab = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = CLIENTS.indexOf(client)
    const last = CLIENTS.length - 1
    let next: number
    if (event.key === 'ArrowRight') next = at === last ? 0 : at + 1
    else if (event.key === 'ArrowLeft') next = at === 0 ? last : at - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    else return
    const target = CLIENTS[next]
    if (!target) return
    event.preventDefault()
    setClient(target)
    tabs.current[target]?.focus()
  }

  return (
    <section className="connect" id="connect" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{messages.connectTitle}</h2>
      <Lead text={messages.connectLead} className="connect-lead" />

      <div className="connect-controls">
        <div className="connect-tabs" role="tablist" aria-label={messages.connectClients} onKeyDown={moveTab}>
          {CLIENTS.map((entry) => (
            <button
              key={entry}
              ref={(element) => {
                tabs.current[entry] = element
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${entry}`}
              aria-selected={entry === client}
              aria-controls={`${id}-panel`}
              tabIndex={entry === client ? 0 : -1}
              onClick={() => setClient(entry)}
            >
              {entry === 'other' ? messages.connectOther : CLIENT_NAMES[entry]}
            </button>
          ))}
        </div>

        {transports.length > 1 && (
          <div className="connect-transport" role="group" aria-label={messages.connectTransport}>
            {transports.map((entry) => (
              <button key={entry} type="button" aria-pressed={entry === transport} onClick={() => setTransport(entry)}>
                {entry === 'remote' ? messages.connectRemote : messages.connectLocal}
              </button>
            ))}
          </div>
        )}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${client}`}>
        {transport === 'local' && (
          <div className="connect-step">
            <span className="connect-step-label">{messages.connectClone}</span>
            <CodePanel destination="Terminal" language="bash" code={CLONE_COMMAND} />
          </div>
        )}
        <CodePanel
          destination={snippet.destination === SERVER_SETTINGS ? messages.connectSettings : snippet.destination}
          language={snippet.language}
          code={snippet.code}
        />
      </div>

      <p className="connect-note">
        {transport === 'remote' ? messages.connectNoteRemote : messages.connectNoteLocal}{' '}
        <a href={`${DOCS_REPOSITORY}#mcp-server-for-ai-agents`} target="_blank" rel="noreferrer noopener">
          {messages.connectMore}
        </a>
      </p>
    </section>
  )
}
