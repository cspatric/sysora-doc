import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PageEntry } from '../src/content/navigation.ts'
import { DEFAULT_LOCALE, type Locale } from '../src/i18n/locales.ts'

export interface Sources {
  pages: PageEntry[]
  read: (source: string, locale: Locale) => string
}

export function loadSources(root: string): Sources {
  const manifest = JSON.parse(readFileSync(join(root, 'content', 'manifest.json'), 'utf8')) as { pages: PageEntry[] }

  return {
    pages: manifest.pages,
    read(source, locale) {
      const translated = join(root, 'translations', locale, source)
      const path = locale !== DEFAULT_LOCALE && existsSync(translated) ? translated : join(root, 'content', source)
      return readFileSync(path, 'utf8')
    },
  }
}
