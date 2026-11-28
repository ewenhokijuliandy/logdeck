import { stripAnsi } from './ansi.ts'
import { collectIdsFromJson, collectIdsFromText, limitIds } from './id-collect.ts'
import { extractJson, type JsonSpan, jsonMessageValue } from './json-extract.ts'
import { detectLevel } from './level-detect.ts'
import { DEFAULT_PARSE_RULES, type ParseRules } from './parse-rules.ts'
import { findTimestamp, parseJsonTimestamp } from './timestamp.ts'
import type { LogLevel, ParsedLine } from './types.ts'

const LINE_CAP = 100 * 1024
const LEADING_WHITESPACE = /^[ \t]+/

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

function capLine(line: string): { text: string; truncated: boolean } {
  if (line.length <= LINE_CAP) return { text: line, truncated: false }
  let end = LINE_CAP
  if (isHighSurrogate(line.charCodeAt(end - 1))) end -= 1
  return { text: line.slice(0, end), truncated: true }
}

function sliceFrom(text: string, start: number): string {
  LEADING_WHITESPACE.lastIndex = 0
  const leading = LEADING_WHITESPACE.exec(text.slice(start))
  if (leading === null) return text.slice(start)
  return text.slice(start + leading[0].length)
}

export function parseLine(line: string, rules: ParseRules = DEFAULT_PARSE_RULES): ParsedLine {
  const capped = capLine(line)
  const stripped = stripAnsi(capped.text)

  const timestamp = findTimestamp(stripped)
  const remainder = timestamp === null ? sliceFrom(stripped, 0) : stripped.slice(timestamp.end)

  const firstJson: JsonSpan | null = extractJson(remainder)
  const level = detectLevel(
    firstJson === null ? null : firstJson.value,
    remainder,
    rules,
    firstJson?.start ?? null,
  )
  const levelName: LogLevel = level?.level ?? 'unknown'

  let text = remainder
  let jsonHit = firstJson
  if (level !== null && level.consumed > 0) {
    text = remainder.slice(level.consumed)
    const spanSurvived = firstJson !== null && firstJson.start >= level.consumed
    jsonHit = spanSurvived ? firstJson : extractJson(text)
  }

  let json: unknown | null = null
  let message = text.trim()
  if (jsonHit !== null) {
    json = jsonHit.value
    message = jsonMessageValue(json, rules.json.messageKeys) ?? text.trim()
  }

  const ids: Map<string, string> = new Map()
  collectIdsFromJson(json, ids)
  collectIdsFromText(remainder, ids)

  return {
    raw: stripped,
    truncated: capped.truncated,
    ts: timestamp?.ts ?? parseJsonTimestamp(json, rules),
    level: levelName,
    message,
    json,
    ids: limitIds(ids),
  }
}
