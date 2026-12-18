export interface Palette {
  background: string
  accent: string
  hot: string
  text: string
  dim: string
  mono: string
  ramp: string[]
  rgb: Record<'background' | 'line' | 'hot' | 'text' | 'dim', Channels>
}

export type Channels = readonly [number, number, number]

export const RAMP_STEPS = 16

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

function unit(color: Channels): Channels {
  return [color[0] / 255, color[1] / 255, color[2] / 255]
}

function rgba(color: Channels, alpha: number): string {
  return `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${alpha.toFixed(3)})`
}

export function readPalette(element: Element): Palette {
  const style = getComputedStyle(element)
  const background = channels(style, '--viz-background', [0, 0, 0])
  const line = channels(style, '--viz-line', [0, 196, 68])
  const hot = channels(style, '--viz-hot', [132, 255, 170])
  const text = channels(style, '--viz-text', [235, 240, 236])
  const dim = channels(style, '--viz-dim', [128, 146, 133])

  const ramp: string[] = []
  for (let step = 0; step < RAMP_STEPS; step += 1) {
    const level = step / (RAMP_STEPS - 1)
    ramp.push(rgba(mix(line, hot, level ** 1.4), 0.14 + 0.78 * level ** 0.85))
  }

  return {
    background: rgba(background, 1),
    accent: rgba(line, 1),
    hot: rgba(hot, 1),
    text: rgba(text, 0.95),
    dim: rgba(dim, 0.9),
    mono: style.getPropertyValue('--font-mono').trim() || 'monospace',
    ramp,
    rgb: { background: unit(background), line: unit(line), hot: unit(hot), text: unit(text), dim: unit(dim) },
  }
}

export function withAlpha(color: string, alpha: number): string {
  return color.replace(/rgba\(([^)]+),\s*[\d.]+\)$/, `rgba($1, ${alpha.toFixed(3)})`)
}

export function rampAt(palette: Palette, level: number): string {
  const index = Math.round(Math.min(1, Math.max(0, level)) * (RAMP_STEPS - 1))
  return palette.ramp[index] ?? palette.accent
}
