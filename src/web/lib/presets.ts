import type { LevelChipKey } from '../../shared/levels.ts'
import { bestEffort } from './best-effort.ts'
import type { FilterState, RangeKey, SortKey } from './filters.ts'

export type Preset = {
  id: string
  name: string
  query: string
  regex: boolean
  levels: LevelChipKey[]
  range: RangeKey
  sort: SortKey
  trace: string | null
  from: number | null
  to: number | null
}

export type PresetStorage = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export const PRESETS_KEY = 'logdeck.presets'

const RETIRED_SEED_IDS = new Set(['payments-5xx', 'checkout-slow', 'trace-5b8e'])

const LEVEL_KEYS: readonly LevelChipKey[] = ['all', 'error', 'warn', 'info', 'debug', 'unknown']
const RANGE_KEYS: readonly RangeKey[] = ['5m', '15m', '1h', 'all', 'custom']

export function createPreset(
  id: string,
  name: string,
  filter: FilterState,
  sort: SortKey,
  trace: string | null,
): Preset {
  return {
    id,
    name: name.trim(),
    query: filter.query.trim(),
    regex: filter.regexMode,
    levels: [...filter.chips],
    range: filter.range,
    sort,
    trace,
    from: filter.from,
    to: filter.to,
  }
}

export function loadPresets(storage: PresetStorage): Preset[] {
  const read = readPresets(storage)
  if (read.pruned) savePresets(storage, read.presets)
  return read.presets
}

export function readPresets(storage: PresetStorage): { presets: Preset[]; pruned: boolean } {
  let raw: string | null
  try {
    raw = storage.getItem(PRESETS_KEY)
  } catch {
    raw = null
  }
  if (raw === null) return { presets: [], pruned: false }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return { presets: [], pruned: false }
    const presets: Preset[] = []
    for (const entry of parsed) {
      const preset = normalizePreset(entry)
      if (preset !== null && !RETIRED_SEED_IDS.has(preset.id)) presets.push(preset)
    }
    return { presets, pruned: presets.length !== parsed.length }
  } catch {
    return { presets: [], pruned: false }
  }
}

export function savePresets(storage: PresetStorage, presets: readonly Preset[]): void {
  bestEffort(() => {
    storage.setItem(PRESETS_KEY, JSON.stringify(presets))
  })
}

function normalizePreset(value: unknown): Preset | null {
  if (value === null || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  return {
    id: raw.id,
    name: raw.name,
    query: typeof raw.query === 'string' ? raw.query : '',
    regex: raw.regex === true,
    levels: normalizeLevels(raw.levels, raw.level),
    range: isRangeKey(raw.range) ? raw.range : 'all',
    sort: raw.sort === 'oldest' ? 'oldest' : 'newest',
    trace: typeof raw.trace === 'string' && raw.trace.length > 0 ? raw.trace : null,
    from: isStamp(raw.from) ? raw.from : null,
    to: isStamp(raw.to) ? raw.to : null,
  }
}

function isLevelKey(value: unknown): value is LevelChipKey {
  return LEVEL_KEYS.includes(value as LevelChipKey)
}

function normalizeLevels(levels: unknown, legacy: unknown): LevelChipKey[] {
  if (Array.isArray(levels)) {
    const clean = levels.filter(
      (value): value is LevelChipKey => isLevelKey(value) && value !== 'all',
    )
    return [...new Set(clean)]
  }
  if (isLevelKey(legacy) && legacy !== 'all') return [legacy]
  return []
}

function isRangeKey(value: unknown): value is RangeKey {
  return RANGE_KEYS.includes(value as RangeKey)
}

function isStamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}
