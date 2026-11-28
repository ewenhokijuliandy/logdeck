import { bestEffort } from '../lib/best-effort.ts'

export type ThemeChoice = 'system' | 'dark' | 'light'
export type Zone = 'utc' | 'local'

export type Prefs = {
  theme: ThemeChoice
  zone: Zone
  autoscroll: boolean
  wrap: boolean
  railExpanded: boolean
}

const PREFS_KEY = 'logdeck.prefs'
const TAB_ORDER_KEY = 'logdeck.tabOrder'
const INSPECTOR_WIDTH_KEY = 'logdeck.inspectorWidth'

export const INSPECTOR_MIN_WIDTH = 280
export const INSPECTOR_MAX_WIDTH = 720

export const DEFAULT_PREFS: Prefs = {
  theme: 'dark',
  zone: 'utc',
  autoscroll: true,
  wrap: false,
  railExpanded: true,
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): void {
  bestEffort(() => {
    window.localStorage.setItem(key, value)
  })
}

function readJson<T>(key: string, fallback: T): T {
  const raw = readRaw(key)
  if (raw === null) return fallback
  try {
    const parsed = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object') return fallback
    return parsed as T
  } catch {
    return fallback
  }
}

export function loadPrefs(): Prefs {
  const stored = readJson<Partial<Prefs>>(PREFS_KEY, {})
  return {
    theme: isTheme(stored.theme) ? stored.theme : DEFAULT_PREFS.theme,
    zone: stored.zone === 'local' ? 'local' : 'utc',
    autoscroll: stored.autoscroll !== false,
    wrap: stored.wrap === true,
    railExpanded: stored.railExpanded !== false,
  }
}

function isTheme(value: unknown): value is ThemeChoice {
  return value === 'system' || value === 'dark' || value === 'light'
}

export function savePrefs(prefs: Prefs): void {
  writeRaw(PREFS_KEY, JSON.stringify(prefs))
}

export function resolveTheme(choice: ThemeChoice): 'dark' | 'light' {
  if (choice !== 'system') return choice
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.setAttribute('data-theme', resolveTheme(choice))
}

export function loadTabOrder(): string[] | null {
  const raw = readRaw(TAB_ORDER_KEY)
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return null
    return parsed.filter((entry) => typeof entry === 'string')
  } catch {
    return null
  }
}

export function saveTabOrder(ids: readonly string[]): void {
  writeRaw(TAB_ORDER_KEY, JSON.stringify(ids))
}

export function defaultInspectorWidth(viewport = window.innerWidth): number {
  return viewport <= 1180 ? 320 : 440
}

export function clampInspectorWidth(width: number, viewport = window.innerWidth): number {
  if (!Number.isFinite(width)) return defaultInspectorWidth(viewport)
  const ceiling = Math.min(INSPECTOR_MAX_WIDTH, Math.max(INSPECTOR_MIN_WIDTH, viewport - 480))
  return Math.round(Math.min(ceiling, Math.max(INSPECTOR_MIN_WIDTH, width)))
}

export function loadInspectorWidth(): number | null {
  const raw = readRaw(INSPECTOR_WIDTH_KEY)
  if (raw === null) return null
  const value = Number(raw)
  if (!Number.isFinite(value)) return null
  return clampInspectorWidth(value)
}

export function saveInspectorWidth(width: number): void {
  writeRaw(INSPECTOR_WIDTH_KEY, String(width))
}
