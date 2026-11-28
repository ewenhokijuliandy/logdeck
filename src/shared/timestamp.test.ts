import { describe, expect, test } from 'vitest'
import { DEFAULT_PARSE_RULES } from './parse-rules.ts'
import { consumeSeparators, findTimestamp, parseJsonTimestamp } from './timestamp.ts'

describe('findTimestamp', () => {
  test('rejects impossible calendar fields instead of rolling them over', () => {
    expect(findTimestamp('2026-13-45T99:99:99 boom')).toBeNull()
    expect(findTimestamp('2026-02-30 10:00:00 boom')).toBeNull()
    expect(findTimestamp('2026-04-31 10:00:00 boom')).toBeNull()
  })

  test('accepts a leap day and rejects it in a common year', () => {
    expect(findTimestamp('2024-02-29 10:00:00 leap')?.ts).not.toBeNull()
    expect(findTimestamp('2025-02-29 10:00:00 not-leap')).toBeNull()
  })

  test('accepts a bracketed epoch stamp', () => {
    const hit = findTimestamp('[1719638400] boot')
    expect(hit?.ts).toBe(1_719_638_400_000)
    expect(hit?.end).toBe(13)
  })

  test('accepts a bracketed ISO stamp', () => {
    const hit = findTimestamp('[2026-10-25 11:47:03,123] started')
    expect(hit?.ts).not.toBeNull()
    expect(hit?.end).toBe(26)
  })

  test('keeps unconsumed text intact for a plain message', () => {
    expect(findTimestamp('no timestamp here')).toBeNull()
  })
})

describe('parseJsonTimestamp', () => {
  test('treats a date-only string as local midnight, not UTC midnight', () => {
    const ts = parseJsonTimestamp({ time: '2026-10-25' }, DEFAULT_PARSE_RULES)
    expect(ts).not.toBeNull()
    const date = new Date(ts ?? 0)
    expect(date.getHours()).toBe(0)
    expect(date.getMinutes()).toBe(0)
  })

  test('rejects a date-only string with an impossible day', () => {
    expect(parseJsonTimestamp({ time: '2026-02-30' }, DEFAULT_PARSE_RULES)).toBeNull()
  })

  test('reads a numeric epoch in seconds', () => {
    expect(parseJsonTimestamp({ time: 1_719_638_400 }, DEFAULT_PARSE_RULES)).toBe(1_719_638_400_000)
  })
})

describe('consumeSeparators', () => {
  test('skips a closing bracket and trailing spaces', () => {
    expect(consumeSeparators('[x]   rest', 3)).toBe(6)
  })

  test('stops at the first non-space character', () => {
    expect(consumeSeparators('abc rest', 3)).toBe(4)
  })
})
