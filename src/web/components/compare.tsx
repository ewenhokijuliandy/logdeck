import { useMemo, useState } from 'react'
import { decodeJsonText } from '../lib/json-format.ts'
import {
  type DiffRow,
  diffLines,
  diffRowsToText,
  diffStats,
  pairChanged,
  prettyLines,
} from '../lib/json-line-diff.ts'
import { useCopyFeedback } from '../lib/use-copy-feedback.ts'
import { Icon } from './icons.tsx'
import { JsonLine } from './json-tree.tsx'
import { ToolView } from './tool-view.tsx'

const MAX_SIDE_BYTES = 1_000_000

const SAMPLE_A = JSON.stringify(
  {
    order_id: 'ord_8841',
    status: 'pending',
    amount: 128.4,
    items: [{ sku: 'SKU-4471', qty: 2 }],
    flags: { gift: false },
  },
  null,
  2,
)

const SAMPLE_B = JSON.stringify(
  {
    order_id: 'ord_8841',
    status: 'paid',
    amount: 131.9,
    items: [
      { sku: 'SKU-4471', qty: 3 },
      { sku: 'SKU-2210', qty: 1 },
    ],
    flags: { gift: false, expedited: true },
  },
  null,
  2,
)

type ParsedSide = {
  present: boolean
  value: unknown
  error: string
}

function parseSide(text: string): ParsedSide {
  const trimmed = text.trim()
  if (trimmed.length === 0) return { present: false, value: undefined, error: '' }
  if (new TextEncoder().encode(text).length > MAX_SIDE_BYTES) {
    return { present: false, value: undefined, error: 'This side is over 1 MB.' }
  }
  const decoded = decodeJsonText(trimmed)
  if (decoded === null) {
    return { present: false, value: undefined, error: 'This side is not valid JSON.' }
  }
  return { present: true, value: decoded.value, error: '' }
}

type ParsedPair = {
  leftSide: ParsedSide
  rightSide: ParsedSide
  ready: boolean
  message: string
}

function parseSides(leftText: string, rightText: string): ParsedPair {
  const leftSide = parseSide(leftText)
  const rightSide = parseSide(rightText)
  if (leftSide.error.length > 0 || rightSide.error.length > 0) {
    return { leftSide, rightSide, ready: false, message: 'Fix the JSON on both sides to compare.' }
  }
  if (!leftSide.present || !rightSide.present) {
    return { leftSide, rightSide, ready: false, message: 'Paste JSON into both sides.' }
  }
  return { leftSide, rightSide, ready: true, message: '' }
}

function gutterSign(kind: DiffRow['kind']): string {
  if (kind === 'added') return '→'
  if (kind === 'removed') return '←'
  if (kind === 'changed') return '↔'
  return ''
}

function DiffRowView({ row }: { row: DiffRow }) {
  return (
    <div className={`diff-row ${row.kind}`}>
      <span className="diff-no left-no">{row.leftNo ?? ''}</span>
      <span className="diff-cell left">
        {row.leftText === null ? null : <JsonLine text={row.leftText} />}
      </span>
      <span className="diff-gutter" aria-hidden="true">
        {gutterSign(row.kind)}
      </span>
      <span className="diff-no right-no">{row.rightNo ?? ''}</span>
      <span className="diff-cell right">
        {row.rightText === null ? null : <JsonLine text={row.rightText} />}
      </span>
    </div>
  )
}

export function CompareView() {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [leftError, setLeftError] = useState('')
  const [rightError, setRightError] = useState('')
  const [rows, setRows] = useState<DiffRow[]>([])
  const [message, setMessage] = useState('Paste JSON into both sides, or load the sample.')
  const [mode, setMode] = useState<'input' | 'diff'>('input')
  const [wrap, setWrap] = useState(true)
  const { copied, copy } = useCopyFeedback()

  const stats = useMemo(() => diffStats(rows), [rows])

  function compare(leftText: string, rightText: string): void {
    const parsed = parseSides(leftText, rightText)
    setLeftError(parsed.leftSide.error)
    setRightError(parsed.rightSide.error)
    if (!parsed.ready) {
      setRows([])
      setMessage(parsed.message)
      return
    }
    const { leftSide, rightSide } = parsed
    const next = pairChanged(diffLines(prettyLines(leftSide.value), prettyLines(rightSide.value)))
    setRows(next)
    setMessage(next.length === 0 ? 'Identical JSON' : '')
    setMode('diff')
  }

  function runCompare(): void {
    compare(left, right)
  }

  function loadSample(): void {
    setLeft(SAMPLE_A)
    setRight(SAMPLE_B)
    compare(SAMPLE_A, SAMPLE_B)
  }

  function swap(): void {
    const nextLeft = right
    const nextRight = left
    setLeft(nextLeft)
    setRight(nextRight)
    compare(nextLeft, nextRight)
  }

  function clear(): void {
    setLeft('')
    setRight('')
    setLeftError('')
    setRightError('')
    setRows([])
    setMessage('Paste JSON into both sides, or load the sample.')
    setMode('input')
  }

  async function copyDiff(): Promise<void> {
    if (rows.length === 0) return
    await copy(diffRowsToText(rows))
  }

  function prettifyBoth(): void {
    const parsed = parseSides(left, right)
    setLeftError(parsed.leftSide.error)
    setRightError(parsed.rightSide.error)
    if (!parsed.ready) {
      setRows([])
      setMessage(parsed.message)
      return
    }
    const formattedLeft = JSON.stringify(parsed.leftSide.value, null, 2)
    const formattedRight = JSON.stringify(parsed.rightSide.value, null, 2)
    setLeft(formattedLeft)
    setRight(formattedRight)
    setRows([])
    setMessage('Both sides formatted. Press Compare to diff them.')
    setMode('input')
  }

  const modeSwitch = (
    <div className="segment">
      <button type="button" aria-pressed={mode === 'input'} onClick={() => setMode('input')}>
        Input
      </button>
      <button type="button" aria-pressed={mode === 'diff'} onClick={() => setMode('diff')}>
        Diff
      </button>
    </div>
  )

  return (
    <ToolView
      title="Compare JSON"
      description="Line-by-line. Key order is ignored; added, removed and changed lines are tinted."
      actions={modeSwitch}
    >
      {mode === 'input' ? (
        <div className="diff-panes diff-panes-input">
          <DiffHeads left={left} right={right} copy={copy} />
          <div className="diff-inputs">
            <label className="diff-input-card" data-side="LEFT · BEFORE">
              <textarea
                className="diff-textarea"
                aria-label="A · before"
                placeholder='{"order_id": "ord_8841"}'
                spellCheck={false}
                value={left}
                onChange={(event) => setLeft(event.target.value)}
              />
              {leftError.length === 0 ? null : (
                <p className="diff-input-error" role="alert">
                  {leftError}
                </p>
              )}
            </label>
            <label className="diff-input-card" data-side="RIGHT · AFTER">
              <textarea
                className="diff-textarea"
                aria-label="B · after"
                placeholder='{"order_id": "ord_8841"}'
                spellCheck={false}
                value={right}
                onChange={(event) => setRight(event.target.value)}
              />
              {rightError.length === 0 ? null : (
                <p className="diff-input-error" role="alert">
                  {rightError}
                </p>
              )}
            </label>
          </div>
        </div>
      ) : (
        <div className="diff-panes">
          <div className={`diff-scroll${wrap ? ' diff-wrap' : ''}`}>
            {rows.length === 0 ? (
              <p className="diff-empty">{message}</p>
            ) : (
              rows.map((row) => (
                <DiffRowView
                  key={`${String(row.leftNo ?? 'x')}:${String(row.rightNo ?? 'x')}`}
                  row={row}
                />
              ))
            )}
          </div>
        </div>
      )}

      <div className="diff-summary" role="status">
        {rows.length === 0 ? (
          <span>{message}</span>
        ) : (
          <>
            <span className="added">{stats.added} added</span>
            <span className="removed">{stats.removed} removed</span>
            <span className="changed">{stats.changed} changed</span>
            <span className="note">{rows.length} lines compared</span>
          </>
        )}
        <span className="spacer" />
        <button
          className="btn ghost"
          type="button"
          aria-pressed={wrap}
          onClick={() => setWrap(!wrap)}
        >
          Wrap {wrap ? 'on' : 'off'}
        </button>
        <button
          className="btn ghost"
          type="button"
          disabled={rows.length === 0}
          onClick={() => void copyDiff()}
        >
          {copied ? 'Copied' : 'Copy diff'}
        </button>
      </div>

      <div className="diff-actions">
        <button className="btn ghost" type="button" onClick={loadSample}>
          Load sample
        </button>
        <button className="btn" type="button" onClick={prettifyBoth}>
          Pretty
        </button>
        <button className="btn" type="button" onClick={swap}>
          Swap
        </button>
        <button className="btn" type="button" onClick={clear}>
          Clear
        </button>
        <button className="btn" type="button" onClick={() => setMode('input')}>
          Edit
        </button>
        <span className="spacer" />
        <button className="btn primary" type="button" onClick={runCompare}>
          Compare
        </button>
      </div>
    </ToolView>
  )
}

function DiffHeads({
  left,
  right,
  copy,
}: {
  left: string
  right: string
  copy: (text: string) => Promise<void>
}) {
  return (
    <div className="diff-heads">
      <div className="diff-head">
        <span>LEFT · BEFORE</span>
        <button
          className="diff-head-copy"
          type="button"
          aria-label="Copy the left side"
          title="Copy the left side"
          onClick={() => void copy(left)}
        >
          <Icon name="copy" />
        </button>
      </div>
      <div className="diff-head right-head">
        <span>RIGHT · AFTER</span>
        <button
          className="diff-head-copy"
          type="button"
          aria-label="Copy the right side"
          title="Copy the right side"
          onClick={() => void copy(right)}
        >
          <Icon name="copy" />
        </button>
      </div>
    </div>
  )
}
