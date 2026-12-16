import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const fontFile = join(root, 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff')
const wordmarkFile = join(root, 'src/brand/wordmark.ts')
const publicDirectory = join(root, 'public')

const TEXT = 'sysora'
const FONT_SIZE = 100
const LETTER_SPACING = -0.025

const round = (value) => Number(value.toFixed(1))

function extractWordmark() {
  const bytes = readFileSync(fontFile)
  const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const path = font.getPath(TEXT, 0, 0, FONT_SIZE, { kerning: true, letterSpacing: LETTER_SPACING })
  const box = path.getBoundingBox()
  return {
    fontSize: FONT_SIZE,
    xHeight: round((font.tables.os2.sxHeight / font.unitsPerEm) * FONT_SIZE),
    bounds: { x1: round(box.x1), y1: round(box.y1), x2: round(box.x2), y2: round(box.y2) },
    path: path.toPathData(1),
  }
}

function renderWordmarkModule(wordmark) {
  const { x1, y1, x2, y2 } = wordmark.bounds
  return [
    'export const wordmark = {',
    `  fontSize: ${wordmark.fontSize},`,
    `  xHeight: ${wordmark.xHeight},`,
    `  bounds: { x1: ${x1}, y1: ${y1}, x2: ${x2}, y2: ${y2} },`,
    `  path: '${wordmark.path}',`,
    '} as const',
    '',
  ].join('\n')
}

writeFileSync(wordmarkFile, renderWordmarkModule(extractWordmark()))

const { brandFiles } = await import('../src/brand/assets.ts')

for (const [name, content] of Object.entries(brandFiles())) {
  const target = join(publicDirectory, name)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content)
  console.log(`wrote public/${name}`)
}
