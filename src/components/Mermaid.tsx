import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTheme, type Theme } from '../hooks/useTheme'
import { useLocale } from '../i18n/useLocale'
import { flattenDiagram } from '../lib/diagramStyle.ts'

interface Rendered {
  chart: string
  svg?: string
  error?: string
}

const FONT = '"Instrument Sans", ui-sans-serif, system-ui, sans-serif'

const TEXT: Record<Theme, string> = { light: '#171717', dark: '#fafafa' }

const PALETTES: Record<Theme, Record<string, string>> = {
  light: {
    primaryColor: '#e6e6e6',
    primaryBorderColor: '#e6e6e6',
    primaryTextColor: TEXT.light,
    secondaryColor: '#dcdcdc',
    tertiaryColor: '#ffffff',
    lineColor: '#737373',
    textColor: TEXT.light,
    clusterBkg: '#efefef',
    clusterBorder: '#efefef',
    edgeLabelBackground: '#f5f5f5',
  },
  dark: {
    primaryColor: '#303030',
    primaryBorderColor: '#303030',
    primaryTextColor: TEXT.dark,
    secondaryColor: '#3a3a3a',
    tertiaryColor: '#0a0a0a',
    lineColor: '#a3a3a3',
    textColor: TEXT.dark,
    clusterBkg: '#232323',
    clusterBorder: '#232323',
    edgeLabelBackground: '#191919',
  },
}

const INKS = { dark: TEXT.light, light: TEXT.dark }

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
  const [rendered, setRendered] = useState<Rendered | null>(null)
  const canvas = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    enqueue(() => render(chart, theme))
      .then((svg) => {
        if (!cancelled) setRendered({ chart, svg })
      })
      .catch((error: unknown) => {
        if (!cancelled) setRendered({ chart, error: error instanceof Error ? error.message : String(error) })
      })
    return () => {
      cancelled = true
    }
  }, [chart, theme])

  const current = rendered && rendered.chart === chart ? rendered : null
  const drawn = current?.svg

  useLayoutEffect(() => {
    if (canvas.current) flattenDiagram(canvas.current, INKS)
  }, [drawn])

  return (
    <figure className="diagram">
      {current?.svg && <div className="diagram-canvas" ref={canvas} dangerouslySetInnerHTML={{ __html: current.svg }} />}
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
