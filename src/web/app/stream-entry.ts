import { countLevels, emptyLevelCounts, type LevelCounts } from '../../shared/levels.ts'
import type { LogRecord, StreamMeta, StreamSnapshot, StreamStatus } from '../../shared/types.ts'

export type StreamKind = 'pipe' | 'manual'

export type StreamEntry = {
  id: string
  name: string
  kind: StreamKind
  status: StreamStatus
  createdAt: number
  records: LogRecord[]
  dropped: number
  lineCount: number
  levelCounts: LevelCounts
  lastSeq: number | null
  firstSeq: number | null
  pausedSeq: number | null
}

function trimmedCounts(base: LevelCounts, removed: readonly LogRecord[]): LevelCounts {
  const next: LevelCounts = { ...base }
  for (const record of removed) next[record.level] = Math.max(0, next[record.level] - 1)
  return next
}

export function trimEntryToCap(entry: StreamEntry, cap: number): StreamEntry {
  const removedCount = entry.records.length - cap
  if (removedCount <= 0) return entry
  const removed = entry.records.slice(0, removedCount)
  const records = entry.records.slice(removedCount)
  return {
    ...entry,
    records,
    lineCount: records.length,
    levelCounts: trimmedCounts(entry.levelCounts, removed),
    firstSeq: records[0]?.seq ?? null,
    dropped: entry.kind === 'manual' ? entry.dropped + removedCount : entry.dropped,
  }
}

export function createEmptyEntry(meta: StreamMeta, kind: StreamKind): StreamEntry {
  return {
    id: meta.id,
    name: meta.name,
    kind,
    status: meta.status,
    createdAt: meta.createdAt,
    records: [],
    dropped: 0,
    lineCount: 0,
    levelCounts: emptyLevelCounts(),
    lastSeq: null,
    firstSeq: null,
    pausedSeq: null,
  }
}

export function entryFromSnapshot(
  meta: StreamMeta,
  snapshot: StreamSnapshot,
  cap: number,
): StreamEntry {
  const records = [...snapshot.records]
  if (records.length > cap) records.splice(0, records.length - cap)
  return {
    id: meta.id,
    name: meta.name,
    kind: 'pipe',
    status: snapshot.status,
    createdAt: meta.createdAt,
    records,
    dropped: snapshot.dropped,
    lineCount: records.length,
    levelCounts: countLevels(records),
    lastSeq: snapshot.lastSeq,
    firstSeq: records[0]?.seq ?? null,
    pausedSeq: null,
  }
}

export function inactiveStreamsOf(entries: readonly StreamEntry[]): StreamEntry[] {
  return entries.filter((entry) => entry.kind === 'pipe' && entry.status === 'stopped')
}
