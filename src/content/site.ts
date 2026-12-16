import manifest from '../../content/manifest.json'
import type { PageEntry } from './navigation'

export interface Site {
  version: string
  license: string
  repository: string
  commit: string
  branch: string
  pages: PageEntry[]
}

export const site: Site = manifest
