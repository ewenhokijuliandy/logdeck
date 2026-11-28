import type { LogRecord } from '../../shared/types.ts'

export function hasGap(existing: readonly LogRecord[], incoming: readonly LogRecord[]): boolean {
  if (existing.length === 0 || incoming.length === 0) return false
  const lastExisting = existing[existing.length - 1]?.seq ?? null
  const firstIncoming = incoming[0]?.seq ?? null
  if (lastExisting === null || firstIncoming === null) return false
  return firstIncoming > lastExisting + 1
}

export type MergeResult = {
  records: LogRecord[]
  removed: readonly LogRecord[]
  appended: readonly LogRecord[]
  stale: boolean
}

export function mergeRecords(
  existing: readonly LogRecord[],
  incoming: readonly LogRecord[],
  cap: number,
): MergeResult {
  if (incoming.length === 0) {
    return { records: [...existing], removed: [], appended: [], stale: false }
  }

  const lastExisting = existing[existing.length - 1]?.seq ?? null
  const lastIncoming = incoming[incoming.length - 1]?.seq ?? null
  if (lastExisting !== null && lastIncoming !== null && lastIncoming <= lastExisting) {
    return { records: [...existing], removed: [], appended: [], stale: true }
  }

  const firstIncoming = incoming[0]?.seq ?? 0
  const pureAppend = lastExisting !== null && firstIncoming > lastExisting
  const replaced = pureAppend ? [] : existing.filter((record) => record.seq >= firstIncoming)
  const kept = pureAppend ? existing : existing.filter((record) => record.seq < firstIncoming)
  const merged = new Array<LogRecord>(kept.length + incoming.length)
  for (let index = 0; index < kept.length; index += 1) merged[index] = kept[index]
  for (let index = 0; index < incoming.length; index += 1) {
    merged[kept.length + index] = incoming[index]
  }

  const overflow = merged.length - cap
  if (overflow <= 0) {
    return {
      records: merged,
      removed: replaced.length === 0 ? [] : replaced,
      appended: incoming,
      stale: false,
    }
  }

  const trimmed = merged.slice(0, overflow)
  return {
    records: merged.slice(overflow),
    removed: replaced.length === 0 ? trimmed : [...replaced, ...trimmed],
    appended: incoming,
    stale: false,
  }
}
