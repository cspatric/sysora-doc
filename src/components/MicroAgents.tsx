import { useEffect, useMemo, useRef } from 'react'
import { useLocale } from '../i18n/useLocale'
import { mountLandscape } from '../viz/controller'

export function MicroAgents() {
  const { messages } = useLocale()
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  const labels = useMemo(
    () => ({ agent: messages.vizAgent, domains: messages.vizDomains, probe: messages.vizProbe }),
    [messages],
  )

  useEffect(() => {
    const host = stage.current
    const surface = canvas.current
    if (!host || !surface) return undefined
    return mountLandscape(surface, host, labels)
  }, [labels])

  return (
    <figure className="viz">
      <div className="viz-stage" ref={stage}>
        <canvas ref={canvas} role="img" aria-label={messages.vizAria} />
        <p className="viz-tag">
          <span className="viz-dot" aria-hidden="true" />
          {messages.vizTag}
        </p>
        <p className="viz-equation" aria-hidden="true">
          s(<i>x</i>) = Σ<sub>i</sub> w<sub>i</sub> exp(−½ (<i>x</i> − μ<sub>i</sub>)<sup>T</sup> Σ<sub>i</sub>
          <sup>−1</sup> (<i>x</i> − μ<sub>i</sub>))
        </p>
        <p className="viz-update" aria-hidden="true">
          <i>x</i> ← <i>x</i> + η∇s(<i>x</i>) + √(2T) ξ
        </p>
      </div>
      <figcaption className="viz-caption">{messages.vizCaption}</figcaption>
    </figure>
  )
}
