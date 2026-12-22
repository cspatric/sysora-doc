export interface Lead {
  strong: string
  muted: string
}

const MINIMUM_LENGTH = 24
const STOPS = ',.;:'

export function splitLead(text: string): Lead {
  for (let index = MINIMUM_LENGTH - 1; index < text.length - 1; index += 1) {
    if (STOPS.includes(text.charAt(index)) && text.charAt(index + 1) === ' ') {
      return { strong: text.slice(0, index + 1), muted: text.slice(index + 2) }
    }
  }
  return { strong: text, muted: '' }
}
