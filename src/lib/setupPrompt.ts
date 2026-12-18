export interface PromptSentences {
  intro: string
  caution: (version: string) => string
  download: string
  unpack: string
  configure: string
  start: string
  report: (command: string) => string
  rules: string
  docs: string
}

export interface PromptTarget {
  version: string
  repository: string
}

export const STOP_COMMAND = './sysora stop'

const INDENT = '   '

function commands(lines: string[]): string[] {
  return lines.map((line) => `${INDENT}${line}`)
}

export function buildSetupPrompt(sentences: PromptSentences, target: PromptTarget): string {
  const tag = `v${target.version}`
  const archive = `sysora-${tag}-$ARCH-unknown-linux-musl`

  return [
    sentences.intro,
    sentences.caution(target.version),
    '',
    `1. ${sentences.download}`,
    ...commands([
      'ARCH=$(uname -m)',
      `BASE=${target.repository}/releases/download/${tag}`,
      `curl -fLO "$BASE/${archive}.tar.gz"`,
      `curl -fLO "$BASE/${archive}.tar.gz.sha256"`,
      `sha256sum --check "${archive}.tar.gz.sha256"`,
    ]),
    '',
    `2. ${sentences.unpack}`,
    ...commands([`tar -xzf "${archive}.tar.gz"`, `cd "${archive}"`]),
    '',
    `3. ${sentences.configure}`,
    ...commands(['./sysora doctor', './sysora init --non-interactive']),
    '',
    `4. ${sentences.start}`,
    ...commands(['./sysora agent start', './sysora status']),
    '',
    `5. ${sentences.report(STOP_COMMAND)}`,
    '',
    sentences.rules,
    `${sentences.docs} ${target.repository}/tree/main/docs`,
  ].join('\n')
}
