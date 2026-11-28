import { jsonTimeValue } from './json-extract.ts'
import type { NumericUnit, ParseRules } from './parse-rules.ts'

const EPOCH_MIN_MS = Date.UTC(2000, 0, 1)
const EPOCH_MAX_MS = Date.UTC(2100, 0, 1)

const ISO_TIMESTAMP =
  /^\s*\[?(\d{4}-\d{2}-\d{2})[Tt ](\d{2}):(\d{2}):(\d{2})(?:[.,](\d{1,9}))?(Z|z|[+-]\d{2}:?\d{2})?/
const EPOCH_TIMESTAMP = /^\[?(\d{10,13})(?:[.,](\d{1,6}))?(?=[\s,|\]]|$)/
const NUMERIC_TEXT = /^-?\d+(?:\.\d+)?$/
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

type TimestampHit = {
  ts: number
  end: number
}

export function consumeSeparators(text: string, cursor: number): number {
  let end = cursor
  if (text[end] === ']') end += 1
  for (let index = end; index < text.length; index += 1) {
    const ch = text[index]
    if (ch !== ' ' && ch !== '\t') break
    end = index + 1
  }
  return end
}

function inPlausibleRange(epochMs: number): boolean {
  return epochMs >= EPOCH_MIN_MS && epochMs <= EPOCH_MAX_MS
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
    return leap ? 29 : 28
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30
  return 31
}

function validCalendarFields(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12) return false
  if (day < 1 || day > daysInMonth(year, month)) return false
  return true
}

function validClockFields(hour: number, minute: number, second: number): boolean {
  return hour <= 23 && minute <= 59 && second <= 59
}

function localOffsetMs(epochMs: number): number {
  return new Date(epochMs).getTimezoneOffset() * 60_000
}

function parseIsoTimestamp(text: string): TimestampHit | null {
  const match = ISO_TIMESTAMP.exec(text)
  if (match === null) return null

  const date = match[1] ?? ''
  const hour = Number(match[2] ?? '0')
  const minute = Number(match[3] ?? '0')
  const second = Number(match[4] ?? '0')
  const fraction = match[5] ?? ''
  const zone = match[6]

  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  const day = Number(date.slice(8, 10))
  if (!validCalendarFields(year, month, day)) return null
  if (!validClockFields(hour, minute, second)) return null
  const ms = fraction.padEnd(3, '0').slice(0, 3)

  let epochMs = Date.UTC(year, month - 1, day, hour, minute, second, Number(ms))

  if (zone === undefined) {
    epochMs += localOffsetMs(epochMs)
  }

  if (zone !== undefined && (zone.startsWith('-') || zone.startsWith('+'))) {
    const normalize = zone.replace(':', '')
    const sign = normalize[0] === '-' ? -1 : 1
    const offsetHours = Number(normalize.slice(1, 3))
    const offsetMinutes = Number(normalize.slice(3, 5))
    epochMs -= sign * (offsetHours * 60 + offsetMinutes) * 60_000
  }

  if (!inPlausibleRange(epochMs)) return null

  return { ts: epochMs, end: consumeSeparators(text, match[0].length) }
}

function parseEpochTimestamp(text: string): TimestampHit | null {
  const match = EPOCH_TIMESTAMP.exec(text)
  if (match === null) return null

  const digits = match[1] ?? ''
  const fraction = match[2] ?? ''
  const epochValue = Number(digits)
  let epochMs = epochValue

  if (digits.length === 10) {
    const millis = fraction.padEnd(3, '0').slice(0, 3)
    epochMs = epochValue * 1000 + Number(millis === '' ? '0' : millis)
  }

  if (!inPlausibleRange(epochMs)) return null

  return { ts: epochMs, end: consumeSeparators(text, match[0].length) }
}

export function findTimestamp(text: string): TimestampHit | null {
  const iso = parseIsoTimestamp(text)
  if (iso !== null) return iso
  return parseEpochTimestamp(text)
}

function numericEpochToMillis(value: number, unit: NumericUnit): number {
  if (unit === 's') return Math.round(value * 1000)
  if (unit === 'ms') return Math.round(value)
  if (unit === 'us') return Math.round(value / 1e3)
  if (unit === 'ns') return Math.round(value / 1e6)
  const magnitude = Math.abs(value)
  if (magnitude >= 1e17) return Math.round(value / 1e6)
  if (magnitude >= 1e14) return Math.round(value / 1e3)
  if (magnitude >= 1e11) return Math.round(value)
  if (magnitude >= 1e8) return Math.round(value * 1000)
  return Number.NaN
}

function parseDateOnly(text: string): number | null {
  const match = DATE_ONLY.exec(text)
  if (match === null) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!validCalendarFields(year, month, day)) return null
  const asUtc = Date.UTC(year, month - 1, day)
  return asUtc + localOffsetMs(asUtc)
}

function parseJsonTimestampValue(value: string | number, unit: NumericUnit): number | null {
  if (typeof value === 'number') {
    const epochMs = numericEpochToMillis(value, unit)
    return inPlausibleRange(epochMs) ? epochMs : null
  }
  const text = value.trim()
  if (NUMERIC_TEXT.test(text)) {
    const epochMs = numericEpochToMillis(Number(text), unit)
    return inPlausibleRange(epochMs) ? epochMs : null
  }
  if (DATE_ONLY.test(text)) {
    const dateOnly = parseDateOnly(text)
    return dateOnly !== null && inPlausibleRange(dateOnly) ? dateOnly : null
  }
  const iso = parseIsoTimestamp(text)
  if (iso !== null) return iso.ts
  const parsed = Date.parse(text)
  return inPlausibleRange(parsed) ? parsed : null
}

export function parseJsonTimestamp(json: unknown, rules: ParseRules): number | null {
  if (json === null) return null
  const value = jsonTimeValue(json, rules.json.timeKeys)
  if (value === null) return null
  return parseJsonTimestampValue(value, rules.time.numericUnit)
}
