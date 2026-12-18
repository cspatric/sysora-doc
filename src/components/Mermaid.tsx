import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTheme, type Theme } from '../hooks/useTheme'
import { useLocale } from '../i18n/useLocale'
import { redesignDiagram } from '../lib/diagrams.ts'
import { INKS, FONT, PALETTES } from '../lib/diagramTheme.ts'
import { flattenDiagram } from '../lib/diagramStyle.ts'

interface Rendered {
  chart: string
  svg?: string
  error?: string
}

const WIDE = '(min-width: 641px)'

function watchWidth(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

let counter = 0
let queue: Promise<unknown> = Promise.resolve()

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)
  queue = run.catch(() => undefined)
  return run
}

async function render(chart: string, theme: Theme): Promise<string> {
  const { default: mermaid } = await import('mermaid')
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    themeVariables: { fontFamily: FONT, useGradient: false, dropShadow: 'none', ...PALETTES[theme] },
    flowchart: { curve: 'basis', useMaxWidth: true },
  })
  const id = `sysora-diagram-${counter++}`
  try {
    const { svg } = await mermaid.render(id, chart)
    return svg
  } finally {
    document.getElementById(`d${id}`)?.remove()
  }
}

export function Mermaid({ chart }: { chart: string }) {
  const { theme } = useTheme()
  const { messages } = useLocale()
  const wide = useSyncExternalStore(
    watchWidth,
    () => window.matchMedia(WIDE).matches,
    () => true,
  )
  const [rendered, setRendered] = useState<Rendered | null>(null)
  const canvas = useRef<HTMLDivElement>(null)

  const drawn = useMemo(() => {
    if (!wide) return chart
    return redesignDiagram(chart, { planes: messages.diagramPlanes, round: messages.diagramRound }, theme) ?? chart
  }, [chart, wide, theme, messages.diagramPlanes, messages.diagramRound])

  useEffect(() => {
    let cancelled = false
    enqueue(() => render(drawn, theme))
      .then((svg) => {
        if (!cancelled) setRendered({ chart: drawn, svg })
      })
      .catch((error: unknown) => {
        if (!cancelled) setRendered({ chart: drawn, error: error instanceof Error ? error.message : String(error) })
      })
    return () => {
      cancelled = true
    }
  }, [drawn, theme])

  const current = rendered && rendered.chart === drawn ? rendered : null
  const svg = current?.svg

  useLayoutEffect(() => {
    if (canvas.current) flattenDiagram(canvas.current, INKS)
  }, [svg])

  return (
    <figure className="diagram">
      {svg && <div className="diagram-canvas" ref={canvas} dangerouslySetInnerHTML={{ __html: svg }} />}
      {current?.error && (
        <div className="diagram-error">
          <p>
            {messages.diagramFailed} {current.error}
          </p>
          <pre>{chart}</pre>
        </div>
      )}
      {!current && <p className="diagram-loading">{messages.diagramDrawing}</p>}
    </figure>
  )
}
