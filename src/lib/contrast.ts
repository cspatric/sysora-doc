export type Rgb = readonly [number, number, number]

const FUNCTIONAL = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

function linear(channel: number): number {
  const level = channel / 255
  return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4
}

export function parseColor(value: string): Rgb | null {
  const text = value.trim()
  const functional = FUNCTIONAL.exec(text)
  if (functional) return [Number(functional[1]), Number(functional[2]), Number(functional[3])]
  const digits = HEX.exec(text)?.[1]
  if (!digits) return null
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)]
}

export function luminance([red, green, blue]: Rgb): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

export function contrast(first: Rgb, second: Rgb): number {
  const high = Math.max(luminance(first), luminance(second))
  const low = Math.min(luminance(first), luminance(second))
  return (high + 0.05) / (low + 0.05)
}

export function prefersDark(fill: Rgb, dark: Rgb, light: Rgb): boolean {
  return contrast(fill, dark) >= contrast(fill, light)
}
