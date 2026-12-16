import { useCallback, useEffect, useRef, useState } from 'react'
import { writeClipboard } from '../lib/clipboard.ts'

const RESET_AFTER_MS = 1600

export function useCopy(): { copied: boolean; copy: (text: string) => Promise<void> } {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = useCallback(async (text: string) => {
    window.clearTimeout(timer.current)
    const done = await writeClipboard(text)
    setCopied(done)
    if (done) timer.current = window.setTimeout(() => setCopied(false), RESET_AFTER_MS)
  }, [])

  return { copied, copy }
}
