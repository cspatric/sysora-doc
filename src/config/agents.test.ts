import { describe, expect, it } from 'vitest'
import { agentLogos } from './agents.ts'

describe('agentLogos', () => {
  it('names the three assistants that the setup prompt works with', () => {
    expect(agentLogos.map((logo) => logo.name)).toEqual(['Claude', 'Gemini', 'ChatGPT'])
  })

  it.each(agentLogos.map((logo) => [logo.name, logo.path] as const))('%s has a closed path in the 24 unit box', (_name, path) => {
    expect(path.startsWith('M')).toBe(true)
    expect(path.trimEnd().endsWith('z')).toBe(true)
    expect(path).toMatch(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+$/)
  })

  it.each(agentLogos.map((logo) => [logo.name, logo.colors] as const))('%s has brand colors written as hex', (_name, colors) => {
    expect(colors.length).toBeGreaterThan(0)
    for (const color of colors) expect(color).toMatch(/^#[0-9A-F]{6}$/)
  })
})
