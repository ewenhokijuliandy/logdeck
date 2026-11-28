import { useVirtualizer } from '@tanstack/react-virtual'
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { countLevels, emptyLevelCounts } from '../../shared/levels.ts'
import type { ParseRules } from '../../shared/parse-rules.ts'
import type { LogRecord } from '../../shared/types.ts'
import { useStreams } from '../app/store.ts'
import { useUi } from '../app/ui.ts'
import { DEFAULT_FILTER, type FilterState, type SortKey } from '../lib/filters.ts'
import { formatNumber, formatTime, shortId, type Zone } from '../lib/format-time.ts'
import {
  type MergedRow,
  mergedExportText,
  mergedPauseKeys,
  mergeStreamRecords,
  orderMergedRows,
  visibleMergedRows,
} from '../lib/merged-timeline.ts'
import { downloadText } from './export.tsx'
import { Icon } from './icons.tsx'
import { Inspector } from './inspector.tsx'
import { LevelBar } from './level-bar.tsx'
import { MergeSelector } from './merge-selector.tsx'
import { SignalStrip } from './signal.tsx'
import { ToolView } from './tool-view.tsx'

const MERGE_SORT: SortKey = 'oldest'
const ROW_HEIGHT = 30
const OVERSCAN = 14

export function MergeView({
  inspectorWidth,
  onInspectorWidth,
  onResetInspectorWidth,
  rules,
  zone,
}: MergeViewProps) {
  const streams = useStreams((state) => state.streams)
  const bufferCap = useStreams((state) => state.bufferCap)
  const isolateTrace = useUi((state) => state.isolateTrace)
  const setIsolate = useUi((state) => state.setIsolate)
  const selectedMergedKey = useUi((state) => state.selectedMergedKey)
  const selectMerged = useUi((state) => state.selectMerged)
  const inspectorOpen = useUi((state) => state.inspectorOpen)
  const setInspectorOpen = useUi((state) => state.setInspectorOpen)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [filter, setFilter] = useState<FilterState>(() => ({ ...DEFAULT_FILTER }))
  const [pausedKeys, setPausedKeys] = useState<Set<string> | null>(null)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const [wrap, setWrap] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)

  const selectedEntries = useMemo(
    () =>
      selectedIds
        .map((id) => streams.find((entry) => entry.id === id))
        .filter((entry): entry is (typeof streams)[number] => entry !== undefined),
    [selectedIds, streams],
  )

  useEffect(() => {
    const live = new Set(streams.map((entry) => entry.id))
    setSelectedIds((ids) => ids.filter((id) => live.has(id)))
  }, [streams])

  const merged = useMemo(
    () => mergeStreamRecords(selectedEntries, rules, bufferCap),
    [selectedEntries, rules, bufferCap],
  )

  const frozen = useMemo(() => {
    if (pausedKeys === null) return merged.rows
    return merged.rows.filter((row) => pausedKeys.has(row.key))
  }, [merged.rows, pausedKeys])

  const visible = useMemo(
    () => visibleMergedRows(frozen, filter, isolateTrace, MERGE_SORT),
    [frozen, filter, isolateTrace],
  )

  const records = useMemo(() => frozen.map((row) => row.record), [frozen])

  const counts = useMemo(() => {
    if (records.length === 0) return emptyLevelCounts()
    return countLevels(records)
  }, [records])

  const selectedRow = useMemo(
    () => merged.rows.find((row) => row.key === selectedMergedKey) ?? null,
    [merged.rows, selectedMergedKey],
  )

  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => listRef.current,
    estimateSize: () => (wrap ? 46 : ROW_HEIGHT),
    getItemKey: (index) => visible[index]?.key ?? index,
    overscan: OVERSCAN,
  })

  const chipCounts = {
    error: counts.fatal + counts.error,
    warn: counts.warn,
    info: counts.info,
    debug: counts.debug + counts.trace,
    unknown: counts.unknown,
  }
  const totalCount = frozen.length
  const pending =
    pausedKeys === null
      ? 0
      : merged.rows.reduce((total, row) => (pausedKeys.has(row.key) ? total : total + 1), 0)
  const paused = pausedKeys !== null

  function togglePause(): void {
    if (pausedKeys !== null) {
      setPausedKeys(null)
      return
    }
    setPausedKeys(mergedPauseKeys(merged.rows))
  }

  function exportTxt(): void {
    downloadText('merged', mergedExportText(orderMergedRows(visible, MERGE_SORT)))
  }

  const emptyText =
    selectedIds.length < 2
      ? 'Select at least two streams to merge.'
      : visible.length === 0
        ? 'No lines match the current filters.'
        : ''

  return (
    <ToolView
      title="Merge log"
      description="Selected streams on one timeline. Each row names the stream it came from."
      flush
      actions={
        <button className="btn" type="button" onClick={() => setSelectorOpen(true)}>
          {selectedIds.length === 0 ? 'Select streams' : `${String(selectedIds.length)} streams`}
        </button>
      }
    >
      <div className="merge-chips">
        <span className="merge-chips-label">Merging</span>
        {selectedEntries.map((entry) => (
          <span className="merge-chip" key={entry.id}>
            <span className="dot" />
            <span className="merge-chip-name">{entry.name}</span>
            <button
              type="button"
              aria-label={`Remove ${entry.name} from the merge`}
              onClick={() => setSelectedIds((ids) => ids.filter((id) => id !== entry.id))}
            >
              ×
            </button>
          </span>
        ))}
        <button className="link" type="button" onClick={() => setSelectorOpen(true)}>
          + Add stream
        </button>
        <span className="spacer" />
        {merged.truncated ? (
          <span className="merge-chips-note">
            Showing the newest {formatNumber(bufferCap)} lines
          </span>
        ) : null}
        <span className="merge-chips-count">{selectedIds.length} selected</span>
      </div>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" />
          <input
            type="text"
            aria-label="Search streams and logs"
            placeholder="Search streams and logs"
            value={filter.query}
            onChange={(event) => setFilter({ ...filter, query: event.target.value })}
          />
        </label>
        <LevelBar
          filter={filter}
          onFilter={setFilter}
          chipCounts={chipCounts}
          totalCount={totalCount}
        />
        <div className="tools">
          <button
            className="tool"
            type="button"
            aria-pressed={wrap}
            title="Wrap long lines"
            aria-label="Wrap long lines"
            onClick={() => setWrap(!wrap)}
          >
            <Icon name="wrap" />
            <span className="label">Wrap</span>
          </button>
          <button
            className="tool"
            type="button"
            aria-pressed={paused}
            title={paused ? 'Resume the merged view' : 'Pause the merged view'}
            aria-label={paused ? 'Resume the merged view' : 'Pause the merged view'}
            onClick={togglePause}
          >
            <Icon name={paused ? 'play' : 'pause'} />
            <span className="label">{paused ? `Resume ${formatNumber(pending)}` : 'Pause'}</span>
          </button>
          <button
            className="tool"
            type="button"
            title="Export the merged view as text"
            aria-label="Export the merged view as text"
            onClick={exportTxt}
          >
            <Icon name="download" />
            <span className="label">Export</span>
          </button>
        </div>
      </div>

      <SignalStrip records={records} zone={zone} />

      <div
        className={`log-shell${inspectorOpen && selectedRow !== null ? '' : ' no-inspector'}`}
        style={
          {
            '--inspector-w': `${String(inspectorWidth)}px`,
          } as CSSProperties
        }
      >
        <section className="log-panel" aria-label="Merged lines">
          {isolateTrace === null ? null : (
            <div className="isolate-banner open">
              <Icon name="isolate" />
              <span>Isolated trace</span>
              <span className="trace-chip">{shortId(isolateTrace)}</span>
              <span>{formatNumber(visible.length)} lines</span>
              <button className="link" type="button" onClick={() => setIsolate(null)}>
                Clear isolation
              </button>
            </div>
          )}
          {paused ? (
            <div className="pause-banner" role="status">
              <Icon name="pause" />
              <span>Paused</span> <span className="badge">{formatNumber(pending)}</span>{' '}
              <span>new {pending === 1 ? 'line' : 'lines'} buffered</span>{' '}
              <button className="link" type="button" onClick={togglePause}>
                Resume
              </button>
            </div>
          ) : null}
          <div className="log-head merge-head" aria-hidden="true">
            <span />
            <span className="h-seq">seq</span>
            <span>time</span>
            <span>stream</span>
            <span>level</span>
            <span>message</span>
            <span className="h-ids">ids</span>
          </div>
          <div
            ref={listRef}
            className={`log-list merge-list${wrap ? ' wrap' : ''}`}
            role="list"
            aria-label="Merged lines"
          >
            {visible.length === 0 ? (
              <p className="log-empty open">{emptyText}</p>
            ) : (
              <div
                role="presentation"
                style={{ height: `${String(virtualizer.getTotalSize())}px`, position: 'relative' }}
              >
                {virtualizer.getVirtualItems().map((item) => {
                  const row = visible[item.index]
                  if (row === undefined) return null
                  return (
                    <MergedRowView
                      key={row.key}
                      row={row}
                      selected={row.key === selectedMergedKey}
                      zone={zone}
                      index={item.index}
                      total={visible.length}
                      offset={item.start}
                      measure={virtualizer.measureElement}
                      onSelect={() => {
                        selectMerged(row.key)
                        setInspectorOpen(true)
                      }}
                    />
                  )
                })}
              </div>
            )}
          </div>
        </section>
        <Inspector
          record={selectedRow === null ? null : selectedRow.record}
          zone={zone}
          source={selectedRow === null ? null : selectedRow.streamName}
          width={inspectorWidth}
          onWidth={onInspectorWidth}
          onResetWidth={onResetInspectorWidth}
        />
      </div>

      <MergeSelector
        open={selectorOpen}
        streams={streams}
        selectedIds={selectedIds}
        onChange={setSelectedIds}
        onClose={() => setSelectorOpen(false)}
      />
    </ToolView>
  )
}

export type MergeViewProps = {
  inspectorWidth: number
  onInspectorWidth: (width: number) => void
  onResetInspectorWidth: () => void
  rules: ParseRules
  zone: Zone
}

type MergedRowProps = {
  row: MergedRow
  selected: boolean
  zone: Zone
  index: number
  total: number
  offset: number
  measure: (element: Element | null) => void
  onSelect: () => void
}

function MergedRowView({
  row,
  selected,
  zone,
  index,
  total,
  offset,
  measure,
  onSelect,
}: MergedRowProps) {
  const record: LogRecord = row.record
  return (
    <div
      className="log-row merge-row"
      role="listitem"
      tabIndex={selected ? 0 : -1}
      ref={measure}
      data-index={index}
      style={{ position: 'absolute', top: offset, left: 0, width: '100%' }}
      aria-current={selected ? 'true' : undefined}
      aria-posinset={index + 1}
      aria-setsize={total}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onSelect()
      }}
    >
      <span className="thread" aria-hidden="true" />
      <span className="seq">{formatNumber(record.seq)}</span>
      <span className="time">{formatTime(record.ts, zone)}</span>
      <span className="source">
        <span className="dot" />
        {row.streamName}
      </span>
      <span className={`level ${record.level}`}>
        <span className="dot" />
        {record.level.toUpperCase()}
      </span>
      <span className="msg">
        <span className="msg-text">{record.message}</span>
      </span>
      <span className="ids">
        {record.ids.slice(0, 2).map((id) => (
          <span className="trace-chip" key={id}>
            {shortId(id)}
          </span>
        ))}
      </span>
    </div>
  )
}
