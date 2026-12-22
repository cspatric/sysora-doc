import { useEffect, useMemo, useRef } from 'react'
import { useLocale } from '../i18n/useLocale'
import { mountSpace } from '../viz/controller'
import type { Summary } from '../viz/drive'

export function VectorSpace() {
  const { messages } = useLocale()
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const readout = useRef<HTMLSpanElement>(null)

  const format = useMemo(
    () => (summary: Summary) =>
      `${messages.vizRound} ${String(summary.round).padStart(4, '0')} · ${messages.vizPods} ${summary.pods} · ${messages.vizFlagged} ${summary.flagged}`,
    [messages],
  )

  useEffect(() => {
    const host = {
      stage: stage.current,
      canvas: canvas.current,
      readout: readout.current,
    }
    if (!host.stage || !host.canvas || !host.readout) return undefined
    return mountSpace({
      stage: host.stage,
      canvas: host.canvas,
      readout: host.readout,
      format,
    })
  }, [format])

  return (
    <div className="hero-visual">
      <figure className="viz">
        <div className="viz-stage" ref={stage}>
          <canvas ref={canvas} role="img" aria-label={messages.vizAria} />
          <p className="viz-math viz-vector" aria-hidden="true">
            <i>v</i> = (cpu, mem, io) ∈ ℝ<sup>3</sup>
          </p>
          <p className="viz-math viz-norm" aria-hidden="true">
            ‖<i>v</i>‖ = √(cpu<sup>2</sup> + mem<sup>2</sup> + io<sup>2</sup>)
          </p>
          <p className="viz-math viz-score" aria-hidden="true">
            <i>z</i> = (<i>x</i> − med) / (1.4826 · MAD)
          </p>
          <p className="viz-math viz-rule" aria-hidden="true">
            |<i>z</i>| &gt; <i>z</i>
            <sub>w</sub> → flag
          </p>
          <p className="viz-math viz-readout" aria-hidden="true">
            <span ref={readout} />
          </p>
        </div>
      </figure>
    </div>
  )
}
