import { describe, expect, it } from 'vitest'
import { DESCRIPTION_LIMIT } from '../config/seo.ts'
import { describePage } from './description.ts'

const long = (sentence: string, times: number) => Array.from({ length: times }, () => sentence).join(' ')

describe('describePage', () => {
  it('returns a short paragraph as it is', () => {
    expect(describePage('# Title\n\nSysora reads the host and says why it hurts, in one sentence that is long enough to stand alone.')).toBe(
      'Sysora reads the host and says why it hurts, in one sentence that is long enough to stand alone.',
    )
  })

  it('adds paragraphs until the description is long enough', () => {
    const text = describePage('# T\n\nA short opening.\n\nA second paragraph that brings the description to a useful length for a search result.')
    expect(text).toBe('A short opening. A second paragraph that brings the description to a useful length for a search result.')
  })

  it('stops at the last sentence that fits the limit', () => {
    const text = describePage(`# T\n\n${long('Every sentence here has about fifty characters in it.', 6)}`)
    expect(text.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT)
    expect(text.endsWith('.')).toBe(true)
    expect(text).not.toContain('…')
  })

  it('cuts at a word and adds an ellipsis when no sentence ends in range', () => {
    const text = describePage(`# T\n\n${long('word', 60)}.`)
    expect(text.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT)
    expect(text.endsWith('…')).toBe(true)
    expect(text).not.toMatch(/\s…$/)
    expect(text).not.toMatch(/wor…$/)
  })

  it('honours a custom limit', () => {
    expect(describePage(`# T\n\n${long('word', 60)}.`, 50).length).toBeLessThanOrEqual(50)
  })

  it('removes inline markdown', () => {
    const text = describePage(
      '# T\n\nThe **agent** reads `/proc` and the [kernel docs](https://example.com/docs), then *reports* what it finds on the host in one line.',
    )
    expect(text).toBe('The agent reads /proc and the kernel docs, then reports what it finds on the host in one line.')
  })

  it('removes inline html and turns a line break into a space', () => {
    expect(describePage('# T\n\nThe agent<br/>reads the <kbd>host</kbd> and reports what it finds there, in a sentence that is long enough.')).toBe(
      'The agent reads the host and reports what it finds there, in a sentence that is long enough.',
    )
  })

  it('skips callouts, headings, tables, lists and code', () => {
    const markdown = [
      '# T',
      '',
      '> Status. This callout is not the description.',
      '',
      '| a | b |',
      '|---|---|',
      '',
      '- a list item',
      '',
      '```sh',
      '$ sysora run',
      '```',
      '',
      'The real description starts here and is written as prose, so it is the part that gets picked.',
    ].join('\n')
    expect(describePage(markdown)).toBe('The real description starts here and is written as prose, so it is the part that gets picked.')
  })

  it('drops a paragraph that only introduces a list', () => {
    const markdown = [
      '# T',
      '',
      'The agent does the following:',
      '',
      'Sysora observes a host without touching it, and says what it saw in a way that a person can act on.',
    ].join('\n')
    expect(describePage(markdown)).toBe('Sysora observes a host without touching it, and says what it saw in a way that a person can act on.')
  })

  it('keeps the sentences before the colon of a paragraph that introduces a list', () => {
    const markdown = [
      '# T',
      '',
      'Sysora is a read-only observer for Linux hosts. It reads procfs, sysfs and cgroup v2 and keeps a bounded history. The commands are:',
      '',
      '- one',
    ].join('\n')
    expect(describePage(markdown)).toBe('Sysora is a read-only observer for Linux hosts. It reads procfs, sysfs and cgroup v2 and keeps a bounded history.')
  })

  it.each(['e.g.', 'i.e.', 'vs.', 'etc.'])('does not take %s for the end of a sentence', (abbreviation) => {
    const text = describePage(`# T\n\n${long('word', 20)} ${abbreviation} ${long('word', 40)}.`)
    expect(text).toContain(abbreviation)
    expect(text.endsWith('…')).toBe(true)
  })

  it('returns an empty string for a page without prose', () => {
    expect(describePage('# Only a heading\n\n- and a list\n\n```sh\ncode\n```')).toBe('')
  })

  it('drops a lone paragraph that only introduces something', () => {
    expect(describePage('# T\n\nThe commands, which are explained one by one in the sections below:')).toBe('')
  })
})
