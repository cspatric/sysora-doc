import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { normalizeSiteUrl } from '../src/config/seo.ts'
import { MESSAGES } from '../src/i18n/messages.ts'
import { loadSources } from './content.ts'
import { buildSeoFiles } from './site.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const shellPath = join(dist, 'index.html')

if (!existsSync(shellPath)) {
  console.error('dist/index.html is missing, run vite build first')
  process.exit(1)
}

const site = normalizeSiteUrl(loadEnv('production', root, 'VITE_')['VITE_SITE_URL'])
const files = buildSeoFiles({
  site,
  shell: readFileSync(shellPath, 'utf8'),
  messages: MESSAGES,
  ...loadSources(root),
})

for (const [path, text] of files) {
  const target = join(dist, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, text)
}

console.log(`seo: wrote ${files.size} files for ${site}`)
