export interface Palette {
  background: string
  fills: string[]
  strokes: string[]
  slabFill: string
  slabStroke: string
  accent: string
  hot: string
  text: string
  dim: string
  grid: string
  mono: string
}

type Channels = readonly [number, number, number]

export const STEPS = 28

function channels(style: CSSStyleDeclaration, name: string, fallback: Channels): Channels {
  const parts = style
    .getPropertyValue(name)
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const [red, green, blue] = parts
  if (red === undefined || green === undefined || blue === undefined || parts.some(Number.isNaN)) return fallback
  return [red, green, blue]
}

function mix(from: Channels, to: Channels, amount: number): Channels {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ]
}

function rgba(color: Channels, alpha: number): string {
  return `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${alpha.toFixed(3)})`
}

export function readPalette(element: Element): Palette {
  const style = getComputedStyle(element)
  const background = channels(style, '--viz-background', [10, 10, 10])
  const line = channels(style, '--viz-line', [0, 196, 68])
  const hot = channels(style, '--viz-hot', [132, 255, 170])
  const text = channels(style, '--viz-text', [235, 240, 236])
  const dim = channels(style, '--viz-dim', [128, 146, 133])

  const fills: string[] = []
  const strokes: string[] = []
  for (let step = 0; step < STEPS; step += 1) {
    const level = step / (STEPS - 1)
    fills.push(rgba(mix(background, line, 0.025 + 0.17 * level), 1))
    strokes.push(rgba(mix(line, hot, level ** 1.6), 0.2 + 0.8 * level ** 0.85))
  }

  return {
    background: rgba(background, 1),
    fills,
    strokes,
    slabFill: rgba(mix(background, line, 0.05), 1),
    slabStroke: rgba(line, 0.45),
    accent: rgba(line, 1),
    hot: rgba(hot, 1),
    text: rgba(text, 0.95),
    dim: rgba(dim, 0.9),
    grid: rgba(line, 0.12),
    mono: style.getPropertyValue('--font-mono').trim() || 'monospace',
  }
}

export function withAlpha(color: string, alpha: number): string {
  return color.replace(/rgba\(([^)]+),\s*[\d.]+\)$/, `rgba($1, ${alpha.toFixed(3)})`)
}
