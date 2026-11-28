const ID_LIMIT = 8
const MIN_ID_LENGTH = 8
const MAX_ID_LENGTH = 64

const ID_KEY_FAMILIES: readonly { text: string; json: readonly string[] }[] = [
  { text: 'trace', json: ['trace_id', 'traceId', 'trace'] },
  { text: 'span', json: ['span_id', 'spanId', 'span'] },
  { text: 'request', json: ['request_id', 'requestId', 'request', 'req_id', 'req'] },
  { text: 'correlation', json: ['correlation_id', 'correlationId'] },
  { text: 'conversation', json: ['conversation_id'] },
  { text: 'x_request', json: ['x_request_id', 'x-request-id'] },
]

export const JSON_ID_KEYS: readonly string[] = ID_KEY_FAMILIES.flatMap((family) => family.json)

const KEY_ALTERNATION = ID_KEY_FAMILIES.map((family) => family.text.replace('_', '[-_]')).join('|')

const KEYED_ID_PATTERN = new RegExp(
  `\\b(?:${KEY_ALTERNATION})[-_]?(?:id)?\\s*[=:]\\s*["']?([0-9a-zA-Z][0-9a-zA-Z_:-]{7,63})["']?`,
  'gi',
)

const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
const HEX32_PATTERN = /\b[0-9a-f]{32}\b/gi

const HEX_DIGIT_FLAGS = new Uint8Array(128)
for (const hexDigit of '0123456789abcdefABCDEF') {
  HEX_DIGIT_FLAGS[hexDigit.charCodeAt(0)] = 1
}

function longestHexRun(text: string): number {
  let longest = 0
  let run = 0
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    const isHexDigit = code < 128 && HEX_DIGIT_FLAGS[code] === 1
    if (!isHexDigit) {
      run = 0
      continue
    }
    run += 1
    if (run > longest) longest = run
  }
  return longest
}

function acceptId(into: Map<string, string>, rawId: string): void {
  const trimmed = rawId.trim()
  if (trimmed.length < MIN_ID_LENGTH || trimmed.length > MAX_ID_LENGTH) return
  into.set(trimmed.toLowerCase(), trimmed)
}

export function collectIdsFromJson(json: unknown, into: Map<string, string>): void {
  if (typeof json !== 'object' || json === null) return
  const record = json as Record<string, unknown>
  for (const key of JSON_ID_KEYS) {
    if (into.size >= ID_LIMIT) return
    const raw = record[key]
    if (typeof raw !== 'string' && typeof raw !== 'number') continue
    acceptId(into, String(raw))
  }
}

export function collectIdsFromText(text: string, into: Map<string, string>): void {
  for (const match of text.matchAll(KEYED_ID_PATTERN)) {
    if (into.size >= ID_LIMIT) return
    const rawId = match[1]
    if (rawId === undefined) continue
    acceptId(into, rawId)
  }
  const longestRun = longestHexRun(text)
  if (text.includes('-') && longestRun >= MIN_ID_LENGTH) {
    for (const match of text.matchAll(UUID_PATTERN)) {
      if (into.size >= ID_LIMIT) return
      acceptId(into, match[0])
    }
  }
  if (longestRun < 32) return
  for (const match of text.matchAll(HEX32_PATTERN)) {
    if (into.size >= ID_LIMIT) return
    acceptId(into, match[0])
  }
}

export function limitIds(collected: Map<string, string>): string[] {
  const ids: string[] = []
  for (const rawId of collected.values()) {
    if (ids.length >= ID_LIMIT) break
    ids.push(rawId)
  }
  return ids
}
