import { describe, expect, test } from 'vitest'
import type { LogLevel, LogRecord } from '../../shared/types.ts'
import { hasGap, mergeRecords } from './stream-merge.ts'

const CAP = 10_000

function record(seq: number, level: LogLevel = 'info'): LogRecord {
  return {
    raw: `line ${seq}`,
    truncated: false,
    ts: null,
    level,
    message: `line ${seq}`,
    json: null,
    ids: [],
    seq,
  }
}

describe('mergeRecords', () => {
  test('keeps every existing record when incoming is empty', () => {
    const existing = [record(1), record(2), record(3)]
    const merged = mergeRecords(existing, [], CAP)
    expect(merged.records.map((item) => item.seq)).toEqual([1, 2, 3])
    expect(merged.records).not.toBe(existing)
    expect(merged.appended).toEqual([])
  })

  test('keeps the incoming copies when sequences overlap', () => {
    const existing = [record(1), record(2), record(3)]
    const incoming = [record(2, 'error'), record(3, 'warn'), record(4, 'debug')]
    const merged = mergeRecords(existing, incoming, CAP)
    expect(merged.records.map((item) => item.seq)).toEqual([1, 2, 3, 4])
    expect(merged.records[1]).toBe(incoming[0])
    expect(merged.records[2]).toBe(incoming[1])
    expect(merged.removed.map((item) => item.seq)).toEqual([2, 3])
  })

  test('trims to the buffer cap keeping the newest records', () => {
    const existing = Array.from({ length: CAP }, (_, index) => record(index + 1))
    const incoming = [record(CAP + 1), record(CAP + 2)]
    const merged = mergeRecords(existing, incoming, CAP)
    expect(merged.records).toHaveLength(CAP)
    expect(merged.records[0]?.seq).toBe(3)
    expect(merged.records[merged.records.length - 1]?.seq).toBe(CAP + 2)
    expect(merged.removed.map((item) => item.seq)).toEqual([1, 2])
  })

  test('ignores a fully stale batch instead of wiping newer records', () => {
    const existing = [record(5), record(6), record(7)]
    const incoming = [record(2), record(3)]
    const merged = mergeRecords(existing, incoming, CAP)
    expect(merged.stale).toBe(true)
    expect(merged.records.map((item) => item.seq)).toEqual([5, 6, 7])
    expect(merged.appended).toEqual([])
  })

  test('reports the appended records so counts can be updated incrementally', () => {
    const existing = [record(1), record(2)]
    const incoming = [record(3, 'error'), record(4, 'warn')]
    const merged = mergeRecords(existing, incoming, CAP)
    expect(merged.appended).toBe(incoming)
    expect(merged.removed).toEqual([])
  })
})

describe('hasGap', () => {
  test('reports no gap for empty inputs', () => {
    expect(hasGap([], [record(1)])).toBe(false)
    expect(hasGap([record(1)], [])).toBe(false)
  })

  test('reports no gap for contiguous sequences', () => {
    expect(hasGap([record(1), record(2)], [record(3)])).toBe(false)
  })

  test('reports a gap when incoming skips ahead', () => {
    expect(hasGap([record(1), record(2)], [record(5)])).toBe(true)
  })
})
