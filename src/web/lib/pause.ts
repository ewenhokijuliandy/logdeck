type Sequenced = { seq: number }

function firstIndexAfter(records: readonly Sequenced[], boundary: number): number {
  let low = 0
  let high = records.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if ((records[mid]?.seq ?? 0) <= boundary) {
      low = mid + 1
      continue
    }
    high = mid
  }
  return low
}

export function frozenRecords<T extends Sequenced>(
  records: readonly T[],
  pausedSeq: number | null,
): readonly T[] {
  if (pausedSeq === null) return records
  return records.slice(0, firstIndexAfter(records, pausedSeq))
}

export function pendingCount(records: readonly Sequenced[], pausedSeq: number | null): number {
  if (pausedSeq === null) return 0
  return records.length - firstIndexAfter(records, pausedSeq)
}
