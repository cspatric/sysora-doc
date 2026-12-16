import { describe, expect, it } from 'vitest'
import { copyableText } from './console'

describe('copyableText', () => {
  it('keeps only the commands of a console session', () => {
    const session = '$ sysora doctor\nconfiguration ok\n$ sysora run'
    expect(copyableText('console', session)).toBe('sysora doctor\nsysora run')
  })

  it('keeps continuation lines of a command', () => {
    const session = '$ docker run \\\n  --read-only \\\n  image\noutput'
    expect(copyableText('console', session)).toBe('docker run \\\n  --read-only \\\n  image')
  })

  it('leaves other languages and prompt-free blocks untouched', () => {
    expect(copyableText('toml', '$ not a prompt')).toBe('$ not a prompt')
    expect(copyableText('console', 'plain output')).toBe('plain output')
    expect(copyableText(null, 'x')).toBe('x')
  })
})
