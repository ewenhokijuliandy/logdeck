import { jsonLevelValue } from './json-extract.ts'
import { levelFromNumeric } from './levels.ts'
import { numericLevelMap, type ParseRules } from './parse-rules.ts'
import { consumeSeparators } from './timestamp.ts'
import type { LogLevel } from './types.ts'

const LEVEL_ALIASES: Record<string, LogLevel> = {
  FATAL: 'fatal',
  CRITICAL: 'fatal',
  CRIT: 'fatal',
  ERROR: 'error',
  ERR: 'error',
  WARN: 'warn',
  WARNING: 'warn',
  INFO: 'info',
  NOTICE: 'info',
  DEBUG: 'debug',
  TRACE: 'trace',
  VERBOSE: 'trace',
}

const BRACKET_LEVEL = /\[([A-Za-z]+)\]/g
const WORD_LEVEL =
  /\b(FATAL|CRITICAL|CRIT|ERROR|ERR|WARN|WARNING|INFO|NOTICE|DEBUG|TRACE|VERBOSE)\b/

type LevelHit = {
  level: LogLevel
  consumed: number
}

function isSpace(character: string | undefined): boolean {
  return character === ' ' || character === '\t'
}

function headPrefixEnd(text: string): number {
  let index = 0
  while (isSpace(text[index])) index += 1
  while (text[index] === '[') {
    const close = text.indexOf(']', index)
    if (close === -1) return index
    index = close + 1
    while (isSpace(text[index])) index += 1
  }
  return index
}

function detectLevelInJson(json: unknown, rules: ParseRules): LevelHit | null {
  const token = jsonLevelValue(json, rules.json.levelKeys)
  if (token === null) return null
  if (typeof token === 'number') {
    const level = levelFromNumeric(token, numericLevelMap(rules))
    if (level === null) return null
    return { level, consumed: 0 }
  }
  const named = LEVEL_ALIASES[token.toUpperCase()]
  if (named !== undefined) return { level: named, consumed: 0 }
  const level = levelFromNumeric(token, numericLevelMap(rules))
  if (level === null) return null
  return { level, consumed: 0 }
}

function detectLevelInBrackets(text: string, limit: number): LevelHit | null {
  if (limit <= 0) return null
  const head = text.slice(0, limit)
  for (const match of head.matchAll(BRACKET_LEVEL)) {
    const level = LEVEL_ALIASES[(match[1] ?? '').toUpperCase()]
    if (level === undefined) continue
    return { level, consumed: consumeSeparators(text, (match.index ?? 0) + match[0].length) }
  }
  return null
}

function detectLevelInWords(text: string, prefixEnd: number): LevelHit | null {
  const direct = WORD_LEVEL.exec(text)
  if (direct !== null && (direct.index ?? -1) === 0) {
    const level = LEVEL_ALIASES[direct[1] ?? '']
    if (level === undefined) return null
    return { level, consumed: consumeSeparators(text, direct[0].length) }
  }
  if (prefixEnd === 0 || prefixEnd >= text.length) return null
  const tail = text.slice(prefixEnd)
  const match = WORD_LEVEL.exec(tail)
  if (match === null || (match.index ?? -1) !== 0) return null
  const level = LEVEL_ALIASES[match[1] ?? '']
  if (level === undefined) return null
  return { level, consumed: consumeSeparators(text, prefixEnd + match[0].length) }
}

export function detectLevel(
  json: unknown,
  text: string,
  rules: ParseRules,
  jsonStart: number | null = null,
): LevelHit | null {
  const fromJson = detectLevelInJson(json, rules)
  if (fromJson !== null) return fromJson

  const first = text[0]
  if (first !== undefined && first !== '[' && !isSpace(first)) {
    return detectLevelInWords(text, 0)
  }

  const prefixEnd = headPrefixEnd(text)
  const limit = jsonStart === null ? prefixEnd : Math.min(prefixEnd, jsonStart)

  const fromBrackets = detectLevelInBrackets(text, limit)
  if (fromBrackets !== null) return fromBrackets

  return detectLevelInWords(text, prefixEnd)
}
