import { describe, expect, it } from 'vitest'
import { LOCALES } from '../i18n/locales.ts'
import { MESSAGES, type Messages } from '../i18n/messages.ts'
import { splitLead } from './lead.ts'

function leadsOf(messages: Messages): Record<string, string> {
  return {
    hero: messages.heroLead,
    connect: messages.connectLead,
    how: messages.pitch.how.lead,
    signal: messages.pitch.signal.lead,
    cta: messages.pitch.cta.lead,
    future: messages.pitch.future.lead,
    futureTitle: messages.pitch.future.title,
    dashboards: messages.pitch.future.dashboards.title,
  }
}

describe('splitLead', () => {
  it('ends the strong part at the first comma that follows enough words', () => {
    const lead = splitLead('Paste one prompt into your assistant, or read the docs and do it yourself.')
    expect(lead.strong).toBe('Paste one prompt into your assistant,')
    expect(lead.muted).toBe('or read the docs and do it yourself.')
  })

  it('ends the strong part at the first full stop when the sentence is long enough', () => {
    const lead = splitLead('An anomaly detector flags the spike. A forecast reads the slope.')
    expect(lead.strong).toBe('An anomaly detector flags the spike.')
    expect(lead.muted).toBe('A forecast reads the slope.')
  })

  it('does not split before the minimum length', () => {
    const lead = splitLead('Short, then a much longer second half follows here.')
    expect(lead.strong).toBe('Short, then a much longer second half follows here.'.slice(0, lead.strong.length))
    expect(lead.strong.length).toBeGreaterThanOrEqual(24)
  })

  it('keeps the whole text strong when nothing marks a boundary', () => {
    const text = 'A single clause without any stop inside it at all'
    expect(splitLead(text)).toEqual({ strong: text, muted: '' })
  })

  it('does not treat a decimal point as a boundary', () => {
    const lead = splitLead('The agent reads 0.5 percent of one core and keeps going, quietly.')
    expect(lead.strong).toBe('The agent reads 0.5 percent of one core and keeps going,')
  })

  it('gives the text back when the two parts are joined', () => {
    const text = 'Sysora watches the host the way an on-call engineer would, except that it never tires.'
    const { strong, muted } = splitLead(text)
    expect(`${strong} ${muted}`).toBe(text)
  })
})

describe('the leads of the landing page', () => {
  for (const locale of LOCALES) {
    for (const [name, text] of Object.entries(leadsOf(MESSAGES[locale]))) {
      it(`splits the ${name} lead in ${locale} into a strong and a muted part`, () => {
        const { strong, muted } = splitLead(text)
        expect(strong.length).toBeGreaterThanOrEqual(24)
        expect(muted.length).toBeGreaterThan(0)
        expect(strong.length).toBeLessThan(text.length * 0.8)
      })
    }
  }
})
