import type { StreamMeta } from '../../shared/types.ts'

export const FETCH_TIMEOUT_MS = 4000

const RENAME_FAILED = 'Could not rename this stream.'
const CLEAR_FAILED = 'Could not clear this stream.'
const SAVE_FAILED = 'Could not save this log.'
const RENAME_SAVED_FAILED = 'Could not rename this saved log.'
const DELETE_SAVED_FAILED = 'Could not delete this saved log.'
const DELETE_FAILED = 'Could not close this stream.'
const SETTINGS_FAILED = 'Could not save the buffer limit.'

export type RenameOutcome = { ok: true; name: string } | { ok: false; error: string }
export type DeleteOutcome = { ok: true } | { ok: false; error: string }
export type ClearOutcome = { ok: true } | { ok: false; error: string }

const joinPath = (path: string): string => `${window.location.origin}${path}`

export async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(joinPath(path), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    if (!response.ok) return null
    return (await response.json()) as T
  } catch {
    return null
  }
}

function errorFromBody(text: string, fallback: string): string {
  try {
    const parsed = JSON.parse(text) as { error?: unknown }
    if (typeof parsed.error === 'string') return parsed.error
    return fallback
  } catch {
    return fallback
  }
}

type JsonResponse = { ok: boolean; status: number; body: string }

const FAILED_RESPONSE: JsonResponse = { ok: false, status: 0, body: '' }

async function requestJson(path: string, init: RequestInit): Promise<JsonResponse> {
  try {
    const response = await fetch(joinPath(path), {
      ...init,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    const body = await response.text()
    return { ok: response.ok, status: response.status, body }
  } catch {
    return FAILED_RESPONSE
  }
}

function parseBody<T>(body: string): T | null {
  try {
    return JSON.parse(body) as T
  } catch {
    return null
  }
}

export async function patchStreamName(id: string, name: string): Promise<RenameOutcome> {
  const response = await requestJson(`/api/streams/${id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) return { ok: false, error: errorFromBody(response.body, RENAME_FAILED) }
  const meta = parseBody<StreamMeta>(response.body)
  if (meta === null) return { ok: false, error: RENAME_FAILED }
  return { ok: true, name: meta.name }
}

export async function deleteStream(id: string): Promise<DeleteOutcome> {
  const response = await requestJson(`/api/streams/${id}`, { method: 'DELETE' })
  if (!response.ok) return { ok: false, error: DELETE_FAILED }
  return { ok: true }
}

export async function clearStreamBuffer(id: string): Promise<ClearOutcome> {
  const response = await requestJson(`/api/streams/${id}/clear`, { method: 'POST' })
  if (!response.ok) return { ok: false, error: CLEAR_FAILED }
  return { ok: true }
}

export type ServerSettings = {
  bufferCap: number
}

export async function patchSettings(
  bufferCap: number,
): Promise<{ ok: true; settings: ServerSettings } | { ok: false; error: string }> {
  const response = await requestJson('/api/settings', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ bufferCap }),
  })
  if (!response.ok) return { ok: false, error: errorFromBody(response.body, SETTINGS_FAILED) }
  const settings = parseBody<ServerSettings>(response.body)
  if (settings === null) return { ok: false, error: SETTINGS_FAILED }
  return { ok: true, settings }
}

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

export type SavedEnvelope = SavedMeta & {
  zone: 'utc' | 'local'
  rules: unknown
  rows: import('../../shared/types.ts').LogRecord[]
}

export type SaveOutcome = { ok: true; meta: SavedMeta } | { ok: false; error: string }

export type SavedListOutcome = { ok: true; list: SavedMeta[] } | { ok: false; error: string }

export async function fetchSavedList(): Promise<SavedListOutcome> {
  const response = await requestJson('/api/saved', { method: 'GET' })
  if (!response.ok) return { ok: false, error: 'Could not load saved logs.' }
  const list = parseBody<SavedMeta[]>(response.body)
  if (list === null) return { ok: false, error: 'Could not load saved logs.' }
  return { ok: true, list }
}

export async function fetchSaved(id: string): Promise<SavedEnvelope | null> {
  return fetchJson<SavedEnvelope>(`/api/saved/${id}`)
}

export async function saveStream(input: {
  streamId: string
  name: string
  zone: 'utc' | 'local'
  rules: unknown
}): Promise<SaveOutcome> {
  const response = await requestJson('/api/saved', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) return { ok: false, error: errorFromBody(response.body, SAVE_FAILED) }
  const meta = parseBody<SavedMeta>(response.body)
  if (meta === null) return { ok: false, error: SAVE_FAILED }
  return { ok: true, meta }
}

export async function renameSavedLog(id: string, name: string): Promise<SaveOutcome> {
  const response = await requestJson(`/api/saved/${id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!response.ok) return { ok: false, error: errorFromBody(response.body, RENAME_SAVED_FAILED) }
  const meta = parseBody<SavedMeta>(response.body)
  if (meta === null) return { ok: false, error: RENAME_SAVED_FAILED }
  return { ok: true, meta }
}

export async function deleteSavedLog(id: string): Promise<DeleteOutcome> {
  const response = await requestJson(`/api/saved/${id}`, { method: 'DELETE' })
  if (!response.ok) return { ok: false, error: DELETE_SAVED_FAILED }
  return { ok: true }
}
