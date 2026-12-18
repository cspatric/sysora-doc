import { useEffect, useMemo, useRef } from 'react'
import { useLocale } from '../i18n/useLocale'
import { mountMap } from '../viz/controller'

export function MicroAgents() {
  const { messages } = useLocale()
  const stage = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLCanvasElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  const labels = useMemo(
    () => ({ agent: messages.vizAgent, domains: messages.vizDomains, step: messages.vizStep }),
    [messages],
  )

  useEffect(() => {
    const host = {
      stage: stage.current,
      surface: surface.current,
      canvas: canvas.current,
      readout: readout.current,
    }
    if (!host.stage || !host.surface || !host.canvas || !host.readout) return undefined
    return mountMap({
      stage: host.stage,
      surface: host.surface,
      canvas: host.canvas,
      readout: host.readout,
      labels,
    })
  }, [labels])

  return (
    <div className="landing-visual">
      <figure className="viz">
        <div className="viz-stage" ref={stage}>
          <canvas ref={surface} aria-hidden="true" />
          <canvas ref={canvas} role="img" aria-label={messages.vizAria} />
          <p className="viz-math viz-equation" aria-hidden="true">
            L(<i>x</i>) = −ln Σ<sub>i</sub> w<sub>i</sub> exp(−½ (<i>x</i> − μ<sub>i</sub>)<sup>T</sup> Σ<sub>i</sub>
            <sup>−1</sup> (<i>x</i> − μ<sub>i</sub>))
          </p>
          <p className="viz-math viz-gradient" aria-hidden="true">
            ∇L(<i>x</i>) = Σ<sub>i</sub> γ<sub>i</sub>(<i>x</i>) Σ<sub>i</sub>
            <sup>−1</sup> (<i>x</i> − μ<sub>i</sub>)
          </p>
          <p className="viz-math viz-update" aria-hidden="true">
            <i>x</i> ← <i>x</i> − η∇L(<i>x</i>) + √(2T) ξ
          </p>
          <p className="viz-math viz-rates" aria-hidden="true">
            η = 0.042 · T = 0.0025
          </p>
          <p className="viz-math viz-readout" aria-hidden="true">
            <span ref={readout} />
          </p>
        </div>
      </figure>
    </div>
  )
}
