import { DEFAULT_LEVEL_KEYS, DEFAULT_MESSAGE_KEYS, DEFAULT_TIME_KEYS } from './parse-rules.ts'

const JSON_SKIP_LIMIT = 256 * 1024
const MAX_SCAN_CHARS = 2 * 1024 * 1024
const MAX_CANDIDATES = 32

export type JsonSpan = {
  value: unknown
  start: number
  end: number
}

function scanSpans(text: string, budgetLimit: number): JsonSpan[] {
  const spans: JsonSpan[] = []
  const starts: number[] = []
  let inString = false
  let escaped = false
  let budget = budgetLimit

  for (let index = 0; index < text.length; index += 1) {
    budget -= 1
    if (budget <= 0) break
    const character = text[index]

    if (inString) {
      if (escaped) {
        escaped = false
        continue
      }
      if (character === '\\') {
        escaped = true
        continue
      }
      if (character === '"') inString = false
      continue
    }

    if (character === '"') {
      inString = true
      continue
    }

    if (character === '{' || character === '[') {
      starts.push(index)
      continue
    }

    if (character !== '}' && character !== ']') continue
    const start = starts.pop()
    if (start === undefined) continue
    const expected = text[start] === '{' ? '}' : ']'
    if (expected !== character) {
      starts.length = 0
      continue
    }
    spans.push({ value: null, start, end: index + 1 })
  }

  if (spans.length > 1) spans.sort((left, right) => left.start - right.start)
  return spans
}

export function extractJson(text: string): JsonSpan | null {
  if (text.length > JSON_SKIP_LIMIT) return null
  const hasBrace = text.includes('{')
  const hasBracket = text.includes('[')
  if (!hasBrace && !hasBracket) return null

  const closableBrace = hasBrace && text.includes('}')
  const closableBracket = hasBracket && text.includes(']')
  if (!closableBrace && !closableBracket) return null

  let attempts = 0
  for (const span of scanSpans(text, MAX_SCAN_CHARS)) {
    if (attempts >= MAX_CANDIDATES) return null
    attempts += 1
    const segment = text.slice(span.start, span.end)
    try {
      const value: unknown = JSON.parse(segment)
      if (typeof value === 'object' && value !== null) {
        return { value, start: span.start, end: span.end }
      }
    } catch {}
  }

  return null
}

function scalarField(
  json: unknown,
  keys: readonly string[],
  fallback: readonly string[],
  acceptNumbers: boolean,
): string | number | null {
  if (typeof json !== 'object' || json === null) return null
  const record = json as Record<string, unknown>
  const candidates = keys.length > 0 ? keys : fallback
  for (const key of candidates) {
    const raw = record[key]
    if (acceptNumbers && typeof raw === 'number' && Number.isFinite(raw)) return raw
    if (typeof raw !== 'string') continue
    const text = raw.trim()
    if (text.length > 0) return text
  }
  return null
}

export function jsonLevelValue(
  json: unknown,
  keys: readonly string[] = DEFAULT_LEVEL_KEYS,
): string | number | null {
  return scalarField(json, keys, DEFAULT_LEVEL_KEYS, true)
}

export function jsonTimeValue(
  json: unknown,
  keys: readonly string[] = DEFAULT_TIME_KEYS,
): string | number | null {
  return scalarField(json, keys, DEFAULT_TIME_KEYS, true)
}

export function jsonMessageValue(
  json: unknown,
  keys: readonly string[] = DEFAULT_MESSAGE_KEYS,
): string | null {
  const value = scalarField(json, keys, DEFAULT_MESSAGE_KEYS, false)
  return typeof value === 'string' ? value : null
}
