import { useEffect, useRef } from 'react'
import type { LogRecord } from '../../shared/types.ts'
import { useUi } from './ui.ts'

function indexOfSeq(visible: readonly LogRecord[], seq: number): number {
  let low = 0
  let high = visible.length - 1
  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const value = visible[mid]?.seq ?? Number.NaN
    if (value === seq) return mid
    if (value < seq) {
      low = mid + 1
      continue
    }
    high = mid - 1
  }
  return -1
}

export function nextVisibleSeq(
  visible: readonly LogRecord[],
  currentSeq: number | null,
  step: number,
): number | null {
  if (visible.length === 0) return null
  const index = currentSeq === null ? -1 : indexOfSeq(visible, currentSeq)
  const target =
    index === -1
      ? step > 0
        ? 0
        : visible.length - 1
      : Math.max(0, Math.min(visible.length - 1, index + step))
  return visible[target]?.seq ?? null
}

export type KeyboardShortcuts = {
  activeId: string | null
  visible: readonly LogRecord[]
  quickOpen: boolean
  sheetOpen: boolean
  closeSheet: () => void
  openHelp: () => void
  openInspector: () => void
  toggleTheme: () => void
}

export function useKeyboardShortcuts(input: KeyboardShortcuts): void {
  const { closeSheet, openHelp, openInspector, toggleTheme } = input
  const select = useUi((state) => state.select)
  const setWorkspaceView = useUi((state) => state.setWorkspaceView)
  const latest = useRef(input)
  latest.current = input

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { activeId, visible, quickOpen, sheetOpen } = latest.current
      const workspaceView = useUi.getState().workspaceView
      if (event.key === 'Escape' && sheetOpen) {
        closeSheet()
        return
      }
      if (document.querySelector('dialog[open]') !== null) return
      const target = event.target as HTMLElement | null
      const typing =
        target !== null && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      if (event.key === 'Escape' && workspaceView !== 'stream') {
        if (typing) {
          target?.blur()
          return
        }
        event.preventDefault()
        setWorkspaceView('stream')
        return
      }
      if (typing) return
      if (event.key === '/') {
        event.preventDefault()
        const box = document.querySelector('[data-search]') as HTMLInputElement | null
        box?.focus()
        return
      }
      if (quickOpen) return
      if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        const current = activeId === null ? null : (useUi.getState().selectedSeq[activeId] ?? null)
        const seq = nextVisibleSeq(visible, current, event.key === 'j' ? 1 : -1)
        if (seq === null) return
        select(activeId, seq)
        return
      }
      if (event.key === 'Enter') {
        if (visible.length === 0) return
        openInspector()
        return
      }
      if (event.key === 't') {
        event.preventDefault()
        toggleTheme()
        return
      }
      if (event.key === '?') {
        event.preventDefault()
        openHelp()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closeSheet, openHelp, openInspector, select, toggleTheme, setWorkspaceView])
}
