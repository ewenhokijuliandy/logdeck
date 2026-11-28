import { countLevels, EMPTY_LEVEL_COUNTS, type LevelCounts } from '../../shared/levels.ts'
import type { LogRecord, StreamMeta, StreamSnapshot, StreamStatus } from '../../shared/types.ts'
import { mergeRecords } from '../lib/stream-merge.ts'
import { createEmptyEntry, type StreamEntry } from './stream-entry.ts'

export type StreamUpdate = {
  status: StreamStatus
  name?: string
  lineCount?: number
  dropped?: number
  levelCounts?: LevelCounts
}

function addCounts(base: LevelCounts, records: readonly LogRecord[]): LevelCounts {
  const next: LevelCounts = { ...base }
  for (const record of records) next[record.level] += 1
  return next
}

export function appendRecords(
  entry: StreamEntry,
  records: readonly LogRecord[],
  dropped: number | undefined,
  cap: number,
): StreamEntry {
  const merged = mergeRecords(entry.records, records, cap)
  if (merged.stale) return entry
  const counts =
    merged.removed.length === 0
      ? addCounts(entry.levelCounts, merged.appended)
      : countLevels(merged.records)
  return {
    ...entry,
    records: merged.records,
    dropped: dropped ?? entry.dropped,
    lineCount: merged.records.length,
    levelCounts: counts,
    lastSeq: merged.records[merged.records.length - 1]?.seq ?? entry.lastSeq,
    firstSeq: merged.records[0]?.seq ?? null,
  }
}

export function applyStreamUpdate(entry: StreamEntry, update: StreamUpdate): StreamEntry {
  return {
    ...entry,
    status: update.status,
    name: update.name ?? entry.name,
    lineCount: update.lineCount ?? entry.lineCount,
    dropped: update.dropped ?? entry.dropped,
    levelCounts: update.levelCounts ?? entry.levelCounts,
  }
}

export function clearRecords(entry: StreamEntry): StreamEntry {
  return {
    ...entry,
    records: [],
    dropped: 0,
    lineCount: 0,
    levelCounts: { ...EMPTY_LEVEL_COUNTS },
    pausedSeq: null,
  }
}

export function addStreamEntry(
  streams: readonly StreamEntry[],
  meta: StreamMeta,
): StreamEntry[] | null {
  if (streams.some((item) => item.id === meta.id)) return null
  return [...streams, createEmptyEntry(meta, 'pipe')]
}

export function removeStreamEntry(streams: readonly StreamEntry[], id: string): StreamEntry[] {
  return streams.filter((item) => item.id !== id)
}

export function applySnapshot(
  entry: StreamEntry,
  snapshot: StreamSnapshot,
  cap: number,
): StreamEntry {
  const existingLast = entry.lastSeq
  const snapshotLast = snapshot.lastSeq
  if (existingLast !== null && snapshotLast !== null && snapshotLast < existingLast) {
    return entry
  }

  if (snapshot.gap) {
    const records = [...snapshot.records]
    return {
      ...entry,
      records,
      dropped: snapshot.dropped,
      lineCount: records.length,
      levelCounts: countLevels(records),
      lastSeq: snapshot.lastSeq ?? existingLast,
      firstSeq: records[0]?.seq ?? null,
    }
  }

  const merged = mergeRecords(entry.records, snapshot.records, cap)
  if (merged.stale) {
    return { ...entry, dropped: Math.max(entry.dropped, snapshot.dropped) }
  }
  const counts =
    merged.removed.length === 0
      ? addCounts(entry.levelCounts, merged.appended)
      : countLevels(merged.records)
  return {
    ...entry,
    records: merged.records,
    dropped: snapshot.dropped,
    lineCount: merged.records.length,
    levelCounts: counts,
    lastSeq: snapshot.lastSeq ?? existingLast,
    firstSeq: merged.records[0]?.seq ?? null,
  }
}

export function createManualEntry(
  records: readonly LogRecord[],
  totalLines: number,
  meta: StreamMeta,
  cap: number,
): StreamEntry {
  const kept = records.length > cap ? records.slice(records.length - cap) : [...records]
  const dropped = Math.max(0, Math.max(totalLines, records.length) - kept.length)
  return {
    ...createEmptyEntry(meta, 'manual'),
    records: kept,
    dropped,
    lineCount: kept.length,
    levelCounts: countLevels(kept),
    lastSeq: kept.length > 0 ? (kept[kept.length - 1]?.seq ?? null) : null,
    firstSeq: kept[0]?.seq ?? null,
  }
}

export function applyPaused(entry: StreamEntry, paused: boolean): StreamEntry {
  if (!paused) return { ...entry, pausedSeq: null }
  if (entry.pausedSeq !== null) return entry
  const newest = entry.lastSeq ?? entry.records[entry.records.length - 1]?.seq ?? 0
  return { ...entry, pausedSeq: newest }
}

export function orderByStoredIds(
  entries: readonly StreamEntry[],
  storedIds: readonly string[],
): StreamEntry[] {
  if (storedIds.length === 0) return [...entries]
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  const held = new Set(storedIds)
  const ordered: StreamEntry[] = []
  for (const id of storedIds) {
    const entry = byId.get(id)
    if (entry !== undefined) ordered.push(entry)
  }
  for (const entry of entries) {
    if (held.has(entry.id)) continue
    ordered.push(entry)
  }
  return ordered
}

export function moveStreamOrder(
  ids: readonly string[],
  dragId: string,
  overId: string,
  before: boolean,
): string[] | null {
  if (dragId === overId) return null
  const ordered = [...ids]
  const from = ordered.indexOf(dragId)
  if (from === -1) return null
  ordered.splice(from, 1)
  const targetIndex = ordered.indexOf(overId)
  if (targetIndex === -1) return null
  ordered.splice(before ? targetIndex : targetIndex + 1, 0, dragId)
  for (let index = 0; index < ordered.length; index += 1) {
    if (ordered[index] !== ids[index]) return ordered
  }
  return null
}
