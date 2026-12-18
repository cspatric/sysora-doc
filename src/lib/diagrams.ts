import { ACCENT_FILLS, type DiagramTheme } from './diagramTheme.ts'

export interface DiagramTitles {
  planes: readonly [string, string, string]
  round: readonly [string, string, string]
}

type Labels = ReadonlyMap<string, string>

interface Layout {
  edges: readonly string[]
  build: (chart: string, labels: Labels, titles: DiagramTitles, theme: DiagramTheme) => string
}

function init(wrappingWidth: number, nodeSpacing: number, rankSpacing: number): string {
  const flowchart = { wrappingWidth, nodeSpacing, rankSpacing, padding: 14, curve: 'basis' }
  return `%%{init: ${JSON.stringify({ flowchart })}}%%`
}

const BANDS = init(150, 24, 46)
const SIDEWAYS = init(118, 20, 34)

const NODE = /\b([A-Za-z][A-Za-z0-9]*)(?:\[\(|\[|\{|\(\()\s*(?:"([^"]*)"|([^"\]})\n]*?))\s*(?:\)\]|\]|\}|\)\))/g
const ARROW = /\s*(?:--[^>-][^>]*-->|-->|-\.->|---)\s*/
const SHAPES = [/\[\(.*?\)\]/g, /\(\(.*?\)\)/g, /\[[^\]]*\]/g, /\{[^}]*\}/g, /\([^)]*\)/g]
const SKIPPED = /^(flowchart|graph|subgraph|end\b|direction|%%|classDef|class\b|linkStyle|style)/

function labelsOf(chart: string): Map<string, string> {
  const labels = new Map<string, string>()
  for (const match of chart.matchAll(NODE)) {
    const id = match[1]
    const text = match[2] ?? match[3]
    if (id !== undefined && text !== undefined && !labels.has(id)) labels.set(id, text)
  }
  return labels
}

function edgesOf(chart: string): string[] {
  const edges: string[] = []
  for (const raw of chart.split('\n')) {
    let line = raw.replace(/"[^"]*"/g, '')
    for (const shape of SHAPES) line = line.replace(shape, '')
    line = line.trim()
    if (line === '' || SKIPPED.test(line)) continue
    const ids = line.split(ARROW).map((part) => part.trim())
    for (let at = 0; at + 1 < ids.length; at += 1) edges.push(`${ids[at]}>${ids[at + 1]}`)
  }
  return edges.sort()
}

function edgeLabel(chart: string, from: string, to: string, fallback: string): string {
  const pattern = new RegExp(`\\b${from}\\s*--\\s*"?([^">\\-][^">]*?)"?\\s*-->\\s*${to}\\b`)
  return pattern.exec(chart)?.[1]?.trim() ?? fallback
}

function text(labels: Labels, id: string): string {
  const raw = labels.get(id) ?? id
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/"/g, '#quot;')
    .trim()
}

function chain(ids: readonly string[], labels: Labels, shapes: Record<string, string> = {}): string {
  return ids
    .map((id) => {
      const body = `"${text(labels, id)}"`
      return shapes[id] === 'decision' ? `${id}{${body}}` : `${id}(${body})`
    })
    .join(' --> ')
}

function band(id: string, title: string, members: string): string {
  return [`  subgraph ${id}["${title.replace(/"/g, '#quot;')}"]`, '    direction LR', `    ${members}`, '  end'].join('\n')
}

function overview(_chart: string, labels: Labels, titles: DiagramTitles, theme: DiagramTheme): string {
  const [host, intelligence, execution] = titles.planes
  return [
    BANDS,
    'flowchart TB',
    band('HOST', host, chain(['A', 'B', 'C', 'D'], labels)),
    band('MIND', intelligence, chain(['F', 'G', 'H'], labels)),
    band('ACT', execution, chain(['J', 'K', 'L', 'M'], labels)),
    `  HOST -->|"${text(labels, 'E')}"| MIND`,
    `  MIND -->|"${text(labels, 'I')}"| ACT`,
    `  classDef built fill:${ACCENT_FILLS[theme]}`,
    '  class A,B,C,D built',
  ].join('\n')
}

function round(chart: string, labels: Labels, titles: DiagramTitles, theme: DiagramTheme): string {
  const [collect, publish, close] = titles.round
  const stop = edgeLabel(chart, 'NEXT', 'STOP', 'yes')
  const again = edgeLabel(chart, 'NEXT', 'WAKE', 'no')
  return [
    BANDS,
    'flowchart TB',
    band('S4', close, `${chain(['EVICT', 'STAT', 'NEXT'], labels, { NEXT: 'decision' })} -->|"${stop}"| STOP("${text(labels, 'STOP')}")`),
    band('S3', publish, chain(['OUTS', 'INC', 'REC', 'PUB'], labels)),
    band('S2', text(labels, 'PIPE'), chain(['TH', 'FO', 'AN', 'SH', 'MO', 'CU'], labels)),
    band('S1', collect, chain(['WAKE', 'COLLECT', 'VITALS', 'INGEST'], labels)),
    '  S1 --> S2',
    '  S2 --> S3',
    '  S3 --> S4',
    `  S4 -.->|"${again}"| S1`,
    `  classDef built fill:${ACCENT_FILLS[theme]}`,
  ].join('\n')
}

function failure(chart: string): string {
  return `${SIDEWAYS}\n${chart.replace(/^(\s*flowchart\s+)(?:TD|TB)\b/m, '$1LR')}`
}

const LAYOUTS: readonly Layout[] = [
  {
    edges: ['A>B', 'B>C', 'C>D', 'D>E', 'E>F', 'F>G', 'G>H', 'H>I', 'I>J', 'J>K', 'K>L', 'L>M'].sort(),
    build: overview,
  },
  {
    edges: [
      'WAKE>COLLECT',
      'COLLECT>VITALS',
      'VITALS>INGEST',
      'INGEST>TH',
      'TH>FO',
      'FO>AN',
      'AN>SH',
      'SH>MO',
      'MO>CU',
      'CU>OUTS',
      'OUTS>INC',
      'INC>REC',
      'REC>PUB',
      'PUB>EVICT',
      'EVICT>STAT',
      'STAT>NEXT',
      'NEXT>WAKE',
      'NEXT>STOP',
    ].sort(),
    build: round,
  },
  {
    edges: ['S>H', 'H>N', 'H>L', 'L>SP', 'L>A', 'A>F', 'A>LO', 'SP>R', 'R>FL', 'R>SP'].sort(),
    build: (chart) => failure(chart),
  },
]

export function redesignDiagram(chart: string, titles: DiagramTitles, theme: DiagramTheme): string | null {
  const edges = edgesOf(chart)
  const layout = LAYOUTS.find((candidate) => candidate.edges.length === edges.length && candidate.edges.every((edge, at) => edge === edges[at]))
  if (!layout) return null
  return layout.build(chart, labelsOf(chart), titles, theme)
}
