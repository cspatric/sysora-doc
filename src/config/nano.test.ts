import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { facts } from './facts.ts'
import { nanoModels } from './nano.ts'

const card = readFileSync(new URL('../../content/models/sysora-trained/README.md', import.meta.url), 'utf8')

function cells(line: string): string[] {
  return line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim())
}

function rowOf(text: string, id: string): string[] {
  const line = text.split('\n').find((candidate) => candidate.startsWith(`| \`${id}\` |`))
  if (!line) throw new Error(`no row for ${id}`)
  return cells(line)
}

function number(text: string | undefined): number {
  return Number((text ?? '').replace(/,/g, ''))
}

const recorded = card.slice(card.indexOf('Recorded runs, '))

describe('nanoModels', () => {
  it('lists the three models of the pack in order', () => {
    expect(nanoModels.map((model) => model.id)).toEqual(['nano-memory', 'nano-cpu', 'nano-io'])
  })

  it.each(nanoModels)('describes $id as its model card does', (model) => {
    const row = rowOf(card, model.id)
    expect(row[1]).toBe(model.domain)
    expect(row[4]).toBe(`${model.windowRounds} × ${facts.intervalSeconds} s`)
    expect(number(row[6])).toBe(model.parameters)
    expect(row[7]).toBe(`${model.sizeKB} KB`)
  })

  it.each(nanoModels)('reports the Lab results of $id as its model card does', (model) => {
    const row = rowOf(recorded, model.id)
    expect(row[1]).toBe(`${model.found} of ${model.runs}`)
    expect(row[2]).toBe(`${model.rulesFound} of ${model.runs}`)
    expect(row[3]).toBe(`${model.delaySeconds} s`)
    if (model.rulesDelaySeconds === null) expect(row[4]).toBe('none')
    else expect(row[4]).toMatch(new RegExp(`^${model.rulesDelaySeconds} s`))
  })

  it('finds every fault sooner than the rules or when the rules find none', () => {
    for (const model of nanoModels) {
      if (model.rulesDelaySeconds === null) expect(model.rulesFound).toBe(0)
      else expect(model.delaySeconds).toBeLessThan(model.rulesDelaySeconds)
    }
  })

  it('adds up to the size of the pack within rounding', () => {
    const total = nanoModels.reduce((sum, model) => sum + model.sizeKB, 0)
    expect(Math.abs(total * 1000 - facts.modelPackKiB * 1024)).toBeLessThan(2000)
  })
})
