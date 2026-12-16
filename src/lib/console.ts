const SESSION_LANGUAGES = new Set(['console', 'shell', 'shellsession'])

export function copyableText(language: string | null, text: string): string {
  if (language === null || !SESSION_LANGUAGES.has(language)) return text

  const commands: string[] = []
  let continued = false
  for (const line of text.split('\n')) {
    if (continued) {
      commands.push(line)
      continued = line.trimEnd().endsWith('\\')
    } else if (line.startsWith('$ ')) {
      const command = line.slice(2)
      commands.push(command)
      continued = command.trimEnd().endsWith('\\')
    }
  }

  return commands.length > 0 ? commands.join('\n') : text
}
