import { mark } from './mark.ts'
import { wordmark } from './wordmark.ts'

export type Scheme = 'light' | 'dark'

const INK: Record<Scheme, string> = { light: '#0a0a0a', dark: '#f5f5f5' }
const ACCENT: Record<Scheme, string> = { light: '#00ac38', dark: '#00c444' }
const TILE = '#0a0a0a'
const TILE_RADIUS = 14
const TILE_SCALE = 0.78
const LOCKUP_FONT_SIZE = 52
const LOCKUP_GAP = 12
const LOCKUP_PADDING = 2
const NAMESPACE = 'http://www.w3.org/2000/svg'

function round(value: number): number {
  return Number(value.toFixed(2))
}

function head(fill: string, className?: string): string {
  const attribute = className ? ` class="${className}"` : ` fill="${fill}"`
  return `<circle${attribute} cx="${mark.head.cx}" cy="${mark.head.cy}" r="${mark.head.r}"/>`
}

function abdomen(fill: string, className?: string): string {
  const attribute = className ? ` class="${className}"` : ` fill="${fill}"`
  const { cx, cy, rx, ry } = mark.abdomen
  return `<ellipse${attribute} cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`
}

function legs(stroke: string, className?: string): string {
  const attribute = className ? ` class="${className}"` : ` stroke="${stroke}"`
  return `<path${attribute} fill="none" stroke-width="${mark.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" d="${mark.legs}"/>`
}

function markGroup(scheme: Scheme): string {
  return legs(INK[scheme]) + abdomen(INK[scheme]) + head(ACCENT[scheme])
}

function labelled(viewBox: string, content: string): string {
  return `<svg xmlns="${NAMESPACE}" viewBox="${viewBox}" role="img" aria-label="Sysora"><title>Sysora</title>${content}</svg>\n`
}

export function markSvg(scheme: Scheme): string {
  return labelled(`0 0 ${mark.size} ${mark.size}`, markGroup(scheme))
}

export function logoSvg(scheme: Scheme): string {
  const scale = LOCKUP_FONT_SIZE / wordmark.fontSize
  const textWidth = (wordmark.bounds.x2 - wordmark.bounds.x1) * scale
  const width = mark.bounds.width + LOCKUP_GAP + textWidth
  const height = mark.bounds.height
  const baseline = height / 2 + (wordmark.xHeight * scale) / 2
  const textX = mark.bounds.width + LOCKUP_GAP - wordmark.bounds.x1 * scale
  const viewBox = [-LOCKUP_PADDING, -LOCKUP_PADDING, width + 2 * LOCKUP_PADDING, height + 2 * LOCKUP_PADDING].map(round).join(' ')
  const content =
    `<g transform="translate(${round(-mark.bounds.x)} ${round(-mark.bounds.y)})">${markGroup(scheme)}</g>` +
    `<path transform="translate(${round(textX)} ${round(baseline)}) scale(${round(scale)})" fill="${INK[scheme]}" d="${wordmark.path}"/>`
  return labelled(viewBox, content)
}

export function iconSvg(rounded = true): string {
  const offset = round((mark.size * (1 - TILE_SCALE)) / 2)
  const content =
    `<rect width="${mark.size}" height="${mark.size}" rx="${rounded ? TILE_RADIUS : 0}" fill="${TILE}"/>` +
    `<g transform="translate(${offset} ${offset}) scale(${TILE_SCALE})">${markGroup('dark')}</g>`
  return labelled(`0 0 ${mark.size} ${mark.size}`, content)
}

export function faviconSvg(): string {
  const style =
    `<style>.ink{fill:${INK.light}}.line{stroke:${INK.light}}.accent{fill:${ACCENT.light}}` +
    `@media (prefers-color-scheme:dark){.ink{fill:${INK.dark}}.line{stroke:${INK.dark}}.accent{fill:${ACCENT.dark}}}</style>`
  return `<svg xmlns="${NAMESPACE}" viewBox="0 0 ${mark.size} ${mark.size}">${style}${legs('', 'line')}${abdomen('', 'ink')}${head('', 'accent')}</svg>\n`
}

export function brandFiles(): Record<string, string> {
  return {
    'favicon.svg': faviconSvg(),
    'brand/sysora-mark-on-light.svg': markSvg('light'),
    'brand/sysora-mark-on-dark.svg': markSvg('dark'),
    'brand/sysora-logo-on-light.svg': logoSvg('light'),
    'brand/sysora-logo-on-dark.svg': logoSvg('dark'),
    'brand/sysora-icon.svg': iconSvg(),
    'brand/sysora-icon-square.svg': iconSvg(false),
  }
}
