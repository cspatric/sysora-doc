import { useEffect, useMemo, useRef } from 'react'
import { useLocale } from '../i18n/useLocale'
import { mountMap } from '../viz/controller'

export function MicroAgents() {
  const { messages } = useLocale()
  const track = useRef<HTMLDivElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  const labels = useMemo(
    () => ({ agent: messages.vizAgent, domains: messages.vizDomains, step: messages.vizStep }),
    [messages],
  )

  useEffect(() => {
    const host = {
      track: track.current,
      pin: pin.current,
      stage: stage.current,
      canvas: canvas.current,
      readout: readout.current,
    }
    if (!host.track || !host.pin || !host.stage || !host.canvas || !host.readout) return undefined
    return mountMap({
      track: host.track,
      pin: host.pin,
      stage: host.stage,
      canvas: host.canvas,
      readout: host.readout,
      labels,
    })
  }, [labels])

  return (
    <div className="landing-visual" ref={track}>
      <div className="viz-pin" ref={pin}>
        <figure className="viz">
          <div className="viz-stage" ref={stage}>
            <canvas ref={canvas} role="img" aria-label={messages.vizAria} />
            <p className="viz-tag">
              <span className="viz-dot" aria-hidden="true" />
              {messages.vizTag}
            </p>
            <p className="viz-equation" aria-hidden="true">
              L(<i>x</i>) = −ln Σ<sub>i</sub> w<sub>i</sub> exp(−½ (<i>x</i> − μ<sub>i</sub>)<sup>T</sup> Σ<sub>i</sub>
              <sup>−1</sup> (<i>x</i> − μ<sub>i</sub>))
            </p>
            <p className="viz-update" aria-hidden="true">
              <i>x</i> ← <i>x</i> − η∇L(<i>x</i>) + √(2T) ξ
            </p>
            <p className="viz-readout" aria-hidden="true">
              <span ref={readout} />
            </p>
          </div>
        </figure>
      </div>
    </div>
  )
}
