import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { facts } from './facts.ts'

const readme = readFileSync(new URL('../../content/README.md', import.meta.url), 'utf8')

describe('facts', () => {
  it('states the collectors and the interval that the synced readme states', () => {
    expect(readme).toContain(`${facts.collectors} collectors`)
    expect(readme).toContain(`every ${facts.intervalSeconds} seconds`)
  })

  it('states the metrics and the default rules that the synced readme states', () => {
    expect(readme).toContain(`${facts.metrics} metrics`)
    expect(readme).toContain(`${facts.rules} default rules`)
  })

  it('states the size of the model pack that the synced readme states', () => {
    expect(readme).toContain(`${facts.modelPackKiB} KiB in all`)
  })

  it('states the resident memory that the synced readme measured', () => {
    expect(readme).toContain(`about ${facts.residentMiB} MiB of resident memory`)
  })
})
