import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { countLevels } from '../shared/levels.ts'
import type { LogRecord } from '../shared/types.ts'

export type SavedCounts = {
  error: number
  warn: number
  info: number
  debug: number
  unknown: number
}

export type SavedMeta = {
  id: string
  name: string
  streamName: string
  savedAt: number
  rowCount: number
  counts: SavedCounts
}

export type SavedEnvelope = {
  id: string
  name: string
  streamName: string
  savedAt: number
  rowCount: number
  zone: 'utc' | 'local'
  rules: unknown
  counts: SavedCounts
  rows: LogRecord[]
}

const ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/
const MAX_ROWS_CEILING = 200_000
const MAX_NAME_LENGTH = 120

export function savedDir(stateDir: string): string {
  return join(stateDir, 'saved')
}

export function countsFromRows(rows: readonly LogRecord[]): SavedCounts {
  const levels = countLevels(rows)
  return {
    error: levels.fatal + levels.error,
    warn: levels.warn,
    info: levels.info,
    debug: levels.debug + levels.trace,
    unknown: levels.unknown,
  }
}

function savedPath(stateDir: string, id: string): string | null {
  if (!ID_PATTERN.test(id)) return null
  return join(savedDir(stateDir), `${id}.json`)
}

function clampName(value: string, fallback: string): string {
  const trimmed = value.trim().slice(0, MAX_NAME_LENGTH)
  return trimmed.length === 0 ? fallback : trimmed
}

export function toMeta(envelope: SavedEnvelope): SavedMeta {
  return {
    id: envelope.id,
    name: envelope.name,
    streamName: envelope.streamName,
    savedAt: envelope.savedAt,
    rowCount: envelope.rowCount,
    counts: envelope.counts,
  }
}

function normalizeCounts(value: unknown, rows: readonly LogRecord[]): SavedCounts {
  if (value === null || typeof value !== 'object') return countsFromRows(rows)
  const record = value as Record<string, unknown>
  const keys = ['error', 'warn', 'info', 'debug', 'unknown'] as const
  for (const key of keys) {
    if (typeof record[key] !== 'number') return countsFromRows(rows)
  }
  return {
    error: record.error as number,
    warn: record.warn as number,
    info: record.info as number,
    debug: record.debug as number,
    unknown: record.unknown as number,
  }
}

const ROWS_FIELD = /,"rows":\[[\s\S]*\]$/

async function readMeta(path: string): Promise<SavedMeta | null> {
  try {
    const raw = await readFile(path, 'utf8')
    const header = raw.replace(ROWS_FIELD, '}')
    const parsed = JSON.parse(header) as Omit<SavedEnvelope, 'rows'> & { rows?: unknown }
    if (typeof parsed?.id !== 'string') return null
    if (parsed.counts === undefined) return null
    const counts = normalizeCounts(parsed.counts, [])
    return {
      id: parsed.id,
      name: parsed.name,
      streamName: parsed.streamName,
      savedAt: parsed.savedAt,
      rowCount: parsed.rowCount,
      counts,
    }
  } catch {
    return null
  }
}

async function readEnvelope(path: string): Promise<SavedEnvelope | null> {
  try {
    const raw = await readFile(path, 'utf8')
    const parsed = JSON.parse(raw) as SavedEnvelope
    if (typeof parsed?.id !== 'string' || !Array.isArray(parsed.rows)) return null
    return { ...parsed, counts: normalizeCounts(parsed.counts, parsed.rows) }
  } catch {
    return null
  }
}

export async function listSaved(stateDir: string): Promise<SavedMeta[]> {
  const dir = savedDir(stateDir)
  let names: string[]
  try {
    names = await readdir(dir)
  } catch {
    return []
  }
  const metas = await Promise.all(
    names
      .filter((name) => name.endsWith('.json'))
      .map(async (name) => {
        const path = join(dir, name)
        const meta = await readMeta(path)
        if (meta !== null) return meta
        const envelope = await readEnvelope(path)
        return envelope === null ? null : toMeta(envelope)
      }),
  )
  return metas
    .filter((meta): meta is SavedMeta => meta !== null)
    .sort((left, right) => right.savedAt - left.savedAt)
}

export async function readSaved(stateDir: string, id: string): Promise<SavedEnvelope | null> {
  const path = savedPath(stateDir, id)
  if (path === null) return null
  return readEnvelope(path)
}

export type CreateSavedInput = {
  name: string
  streamName: string
  zone: 'utc' | 'local'
  rules: unknown
  rows: readonly LogRecord[]
  bufferCap: number
}

export async function createSaved(
  stateDir: string,
  input: CreateSavedInput,
): Promise<SavedEnvelope> {
  const limit = Math.min(MAX_ROWS_CEILING, Math.max(1, input.bufferCap))
  const rows = input.rows.slice(-limit)
  const envelope: SavedEnvelope = {
    id: randomUUID(),
    name: clampName(input.name, `${input.streamName} — saved`),
    streamName: input.streamName,
    savedAt: Date.now(),
    rowCount: rows.length,
    zone: input.zone,
    rules: input.rules,
    counts: countsFromRows(rows),
    rows,
  }
  await mkdir(savedDir(stateDir), { recursive: true })
  await writeFile(join(savedDir(stateDir), `${envelope.id}.json`), JSON.stringify(envelope), 'utf8')
  return envelope
}

export async function renameSaved(
  stateDir: string,
  id: string,
  name: string,
): Promise<SavedMeta | null> {
  const path = savedPath(stateDir, id)
  if (path === null) return null
  const raw = await readFile(path, 'utf8').catch(() => null)
  if (raw === null) return null
  let envelope: SavedEnvelope
  try {
    envelope = JSON.parse(raw) as SavedEnvelope
  } catch {
    return null
  }
  if (typeof envelope?.id !== 'string' || !Array.isArray(envelope.rows)) return null
  const next: SavedEnvelope = {
    ...envelope,
    name: clampName(name, envelope.name),
    counts: normalizeCounts(envelope.counts, envelope.rows),
  }
  await writeFile(path, JSON.stringify(next), 'utf8')
  return toMeta(next)
}

export async function deleteSaved(stateDir: string, id: string): Promise<boolean> {
  const path = savedPath(stateDir, id)
  if (path === null) return false
  try {
    await unlink(path)
    return true
  } catch {
    return false
  }
}
