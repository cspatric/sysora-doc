import type { SnippetLanguage } from './mcpClients.ts'

export type TokenKind = 'plain' | 'command' | 'flag' | 'string' | 'key' | 'punctuation' | 'url'

export interface Token {
  kind: TokenKind
  text: string
}

const JSON_PATTERN = /("(?:[^"\\]|\\.)*")(\s*:)?|[{}[\],:]|\s+|[^\s"{}[\],:]+/g
const BASH_PATTERN = /"(?:[^"\\]|\\.)*"|'[^']*'|&&|\s+|[^\s"']+/g

function tokenizeJson(code: string): Token[] {
  const tokens: Token[] = []
  for (const match of code.matchAll(JSON_PATTERN)) {
    const [text, quoted, colon] = match
    if (quoted !== undefined) {
      tokens.push({ kind: colon === undefined ? 'string' : 'key', text: quoted })
      if (colon !== undefined) tokens.push({ kind: 'punctuation', text: colon })
    } else if (/^[{}[\],:]$/.test(text)) {
      tokens.push({ kind: 'punctuation', text })
    } else {
      tokens.push({ kind: 'plain', text })
    }
  }
  return tokens
}

function tokenizeBash(code: string): Token[] {
  const tokens: Token[] = []
  let expectCommand = true
  for (const [text] of code.matchAll(BASH_PATTERN)) {
    if (/^\s+$/.test(text)) {
      tokens.push({ kind: 'plain', text })
      if (text.includes('\n')) expectCommand = true
    } else if (text === '&&' || text === '--') {
      tokens.push({ kind: 'punctuation', text })
      expectCommand = true
    } else if (text.startsWith('"') || text.startsWith("'")) {
      tokens.push({ kind: 'string', text })
      expectCommand = false
    } else if (/^https?:\/\//.test(text)) {
      tokens.push({ kind: 'url', text })
      expectCommand = false
    } else if (/^--?[A-Za-z]/.test(text)) {
      tokens.push({ kind: 'flag', text })
    } else {
      tokens.push({ kind: expectCommand ? 'command' : 'plain', text })
      expectCommand = false
    }
  }
  return tokens
}

export function tokenize(code: string, language: SnippetLanguage): Token[] {
  if (language === 'json') return tokenizeJson(code)
  if (language === 'bash') return tokenizeBash(code)
  return [{ kind: 'plain', text: code }]
}
