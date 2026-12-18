import { describe, expect, it } from 'vitest'
import { LOCALES } from '../i18n/locales.ts'
import { MESSAGES } from '../i18n/messages.ts'
import { STOP_COMMAND, buildSetupPrompt, type PromptTarget } from './setupPrompt.ts'

const target: PromptTarget = { version: '0.1.0-alpha.3', repository: 'https://github.com/cspatric/sysora' }
const english = buildSetupPrompt(MESSAGES.en.setup.prompt, target)

function commandsOf(prompt: string): string[] {
  return prompt
    .split('\n')
    .filter((line) => line.startsWith('   '))
    .map((line) => line.trim())
}

describe('buildSetupPrompt', () => {
  it('downloads the tarball of the release and its checksum', () => {
    expect(english).toContain('BASE=https://github.com/cspatric/sysora/releases/download/v0.1.0-alpha.3')
    expect(english).toContain('curl -fLO "$BASE/sysora-v0.1.0-alpha.3-$ARCH-unknown-linux-musl.tar.gz"')
    expect(english).toContain('curl -fLO "$BASE/sysora-v0.1.0-alpha.3-$ARCH-unknown-linux-musl.tar.gz.sha256"')
    expect(english).toContain('sha256sum --check "sysora-v0.1.0-alpha.3-$ARCH-unknown-linux-musl.tar.gz.sha256"')
  })

  it('picks the architecture of the machine', () => {
    expect(english).toContain('ARCH=$(uname -m)')
  })

  it('runs the commands in the order of the guide', () => {
    const order = [
      'ARCH=$(uname -m)',
      'sha256sum --check',
      'tar -xzf',
      'cd "sysora-v0.1.0-alpha.3-$ARCH-unknown-linux-musl"',
      './sysora doctor',
      './sysora init --non-interactive',
      './sysora agent start',
      './sysora status',
    ]
    const positions = order.map((fragment) => english.indexOf(fragment))
    expect(positions.every((position) => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('never asks the agent to stop the agent it just started', () => {
    expect(commandsOf(english)).not.toContain(STOP_COMMAND)
    expect(english).toContain(STOP_COMMAND)
  })

  it('does not use a shell that needs root', () => {
    expect(english).not.toMatch(/\bsudo \S/)
    expect(english).not.toContain('systemctl')
  })

  it('names the folders the agent may write to and links the documentation', () => {
    expect(english).toContain('~/.config/sysora')
    expect(english).toContain('~/.local/state/sysora')
    expect(english.trimEnd().endsWith('https://github.com/cspatric/sysora/tree/main/docs')).toBe(true)
  })

  it('has no trailing spaces, tabs or carriage returns', () => {
    for (const locale of LOCALES) {
      const prompt = buildSetupPrompt(MESSAGES[locale].setup.prompt, target)
      expect(prompt).not.toMatch(/[ \t]+$/m)
      expect(prompt).not.toMatch(/[\t\r]/)
    }
  })

  it.each(LOCALES)('gives the same commands in %s as in English', (locale) => {
    const prompt = buildSetupPrompt(MESSAGES[locale].setup.prompt, target)
    expect(commandsOf(prompt)).toEqual(commandsOf(english))
    expect(prompt).toContain(`Sysora ${target.version}`)
  })

  it.each(LOCALES)('is written in the language of %s', (locale) => {
    const prompt = buildSetupPrompt(MESSAGES[locale].setup.prompt, target)
    if (locale === 'en') expect(prompt.startsWith('Install the Sysora')).toBe(true)
    else expect(prompt).not.toContain('Install the Sysora')
  })
})
