const HOME_LEAD = /^# .+\n+\*\*[^\n]+\*\*\n+(?:>[^\n]*\n)*\n*/

export function stripHomeLead(markdown: string): string {
  return markdown.replace(HOME_LEAD, '')
}
