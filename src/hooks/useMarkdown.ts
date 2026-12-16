import { useEffect, useState } from 'react'
import { loadMarkdown, peekMarkdown, type LoadedDocument } from '../content/loader'
import type { Locale } from '../i18n/locales'

type Settled = { key: string; document: LoadedDocument } | { key: string; failed: true }

export type MarkdownState =
  | { status: 'loading' }
  | { status: 'ready'; text: string; translated: boolean }
  | { status: 'failed' }

export function useMarkdown(source: string, locale: Locale): MarkdownState {
  const [settled, setSettled] = useState<Settled | null>(null)
  const key = `${locale}:${source}`

  useEffect(() => {
    let cancelled = false
    loadMarkdown(source, locale)
      .then((document) => {
        if (!cancelled) setSettled({ key, document })
      })
      .catch(() => {
        if (!cancelled) setSettled({ key, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [source, locale, key])

  const cached = peekMarkdown(source, locale)
  if (cached) return { status: 'ready', text: cached.text, translated: cached.translated }
  if (settled && settled.key === key) {
    return 'document' in settled
      ? { status: 'ready', text: settled.document.text, translated: settled.document.translated }
      : { status: 'failed' }
  }
  return { status: 'loading' }
}
