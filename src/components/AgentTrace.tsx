import { useMemo } from 'react'
import type { NanoModel } from '../config/nano'
import { useLocale } from '../i18n/useLocale'
import { buildTrace, type TracePoint } from '../lib/agentTrace.ts'

const WIDTH = 320
const HEIGHT = 140
const LEFT = 4
const RIGHT = 316
const TOP = 32
const BOTTOM = 106
const TOP_LABEL = 13
const BOTTOM_LABEL = 130

function format(value: number): string {
  return value.toFixed(1)
}

export function AgentTrace({ model }: { model: NanoModel }) {
  const { messages } = useLocale()
  const labels = messages.pitch.signal.trace
  const trace = useMemo(() => buildTrace(model), [model])

  const x = (value: number) => LEFT + value * (RIGHT - LEFT)
  const y = (value: number) => BOTTOM - value * (BOTTOM - TOP)
  const place = (point: TracePoint) => `${format(x(point.x))},${format(y(point.y))}`

  const line = trace.points.map(place).join(' ')
  const area = `${format(x(0))},${BOTTOM} ${line} ${format(x(1))},${BOTTOM}`
  const { onset, model: flag, rules } = trace

  return (
    <svg className="trace" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${model.id}. ${labels.aria}`} focusable="false">
      <polygon className="trace-area" points={area} />
      <line className="trace-onset" x1={x(onset.x)} x2={x(onset.x)} y1={TOP} y2={BOTTOM} />
      <text className="trace-still" x={x(onset.x) - 5} y={BOTTOM_LABEL} textAnchor="end">
        {labels.fault}
      </text>
      <polyline className="trace-line" pathLength="1" points={line} />

      <g className="trace-flag is-model" style={{ '--at': flag.x }}>
        <line className="trace-rod" x1={x(flag.x)} x2={x(flag.x)} y1={TOP_LABEL + 5} y2={y(flag.y)} />
        <circle className="trace-ring" cx={x(flag.x)} cy={y(flag.y)} r="5" />
        <circle className="trace-dot" cx={x(flag.x)} cy={y(flag.y)} r="4.5" />
        <text className="trace-tag" x={x(flag.x)} y={TOP_LABEL} textAnchor="start">
          {labels.model} {flag.seconds} s
        </text>
      </g>

      {rules ? (
        <g className="trace-flag is-rules" style={{ '--at': rules.x }}>
          <line className="trace-rod" x1={x(rules.x)} x2={x(rules.x)} y1={y(rules.y)} y2={BOTTOM_LABEL - 12} />
          <circle className="trace-dot" cx={x(rules.x)} cy={y(rules.y)} r="4" />
          <text className="trace-tag" x={x(rules.x)} y={BOTTOM_LABEL} textAnchor="start">
            {labels.rules} {rules.seconds} s
          </text>
        </g>
      ) : (
        <g className="trace-flag is-rules" style={{ '--at': 1 }}>
          <text className="trace-tag" x={RIGHT} y={BOTTOM_LABEL} textAnchor="end">
            {labels.rules} {labels.never}
          </text>
        </g>
      )}
    </svg>
  )
}
