const STATUS_CALLOUT = /^(# .+\n+\*\*[^\n]+\*\*\n+)(?:>[^\n]*\n)+\n*/

export function stripStatusCallout(markdown: string): string {
  return markdown.replace(STATUS_CALLOUT, '$1')
}
