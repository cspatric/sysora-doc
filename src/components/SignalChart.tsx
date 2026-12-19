import { useMemo } from 'react'
import { useLocale } from '../i18n/useLocale'
import { buildSignal } from '../lib/signal.ts'

const WIDTH = 640
const HEIGHT = 300
const PAD = { left: 8, right: 8, top: 28, bottom: 34 }
const LOW = 0.3
const HIGH = 0.78
const BAND_FROM = 12

function format(value: number): string {
  return value.toFixed(1)
}

function smooth(values: readonly number[], radius: number): number[] {
  return values.map((_, index) => {
    const from = Math.max(0, index - radius)
    const to = Math.min(values.length - 1, index + radius)
    let sum = 0
    for (let at = from; at <= to; at += 1) sum += values[at] ?? 0
    return sum / (to - from + 1)
  })
}

export function SignalChart() {
  const { messages } = useLocale()
  const chart = useMemo(() => buildSignal(), [])
  const legend = messages.pitch.signal.legend

  const x = (index: number) => PAD.left + (index / chart.horizon) * (WIDTH - PAD.left - PAD.right)
  const y = (value: number) => PAD.top + ((HIGH - value) / (HIGH - LOW)) * (HEIGHT - PAD.top - PAD.bottom)
  const point = (index: number, value: number) => `${format(x(index))},${format(y(value))}`

  const signal = chart.values.map((value, index) => point(index, value)).join(' ')
  const upper = smooth(chart.upper, 4)
  const lower = smooth(chart.lower, 4)
  const indices = chart.values.map((_, index) => index).filter((index) => index >= BAND_FROM)
  const band = [
    ...indices.map((index) => point(index, upper[index] ?? 0)),
    ...[...indices].reverse().map((index) => point(index, lower[index] ?? 0)),
  ].join(' ')

  const last = chart.length - 1
  const trendValue = (index: number) => chart.trend.slope * index + chart.trend.intercept
  const crossing = chart.crossing ?? last
  const labelled = chart.flagged[chart.flagged.length - 1]

  return (
    <figure className="signal">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={messages.pitch.signal.aria} focusable="false">
        <polygon className="signal-band" points={band} />
        <line className="signal-threshold" x1={x(0)} x2={x(chart.horizon)} y1={y(chart.threshold)} y2={y(chart.threshold)} />
        <polyline className="signal-line" points={signal} />
        <line className="signal-forecast" x1={x(chart.trend.from)} y1={y(trendValue(chart.trend.from))} x2={x(crossing)} y2={y(chart.threshold)} />
        {chart.flagged.map((index) => (
          <circle key={index} className="signal-anomaly" cx={x(index)} cy={y(chart.values[index] ?? 0)} r="5" />
        ))}
        <circle className="signal-crossing" cx={x(crossing)} cy={y(chart.threshold)} r="5" />
        <text className="signal-label" x={WIDTH - PAD.right} y={y(chart.threshold) - 10} textAnchor="end">
          {legend.threshold}
        </text>
        {labelled !== undefined && (
          <text className="signal-label" x={x(labelled)} y={y(chart.values[labelled] ?? 0) - 14} textAnchor="middle">
            {legend.anomaly}
          </text>
        )}
        <text className="signal-label" x={x(crossing)} y={y(chart.threshold) + 34} textAnchor="end">
          {legend.forecast}
        </text>
      </svg>
      <ul className="signal-legend" aria-hidden="true">
        <li className="is-signal">{legend.signal}</li>
        <li className="is-band">{legend.band}</li>
        <li className="is-anomaly">{legend.anomaly}</li>
        <li className="is-forecast">{legend.forecast}</li>
        <li className="is-threshold">{legend.threshold}</li>
      </ul>
      <figcaption className="signal-note">{messages.pitch.signal.illustration}</figcaption>
    </figure>
  )
}
