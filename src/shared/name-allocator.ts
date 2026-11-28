function probeUniqueName(taken: ReadonlySet<string>, base: string, startSuffix: number): string {
  if (!taken.has(base)) return base
  let suffix = startSuffix
  while (taken.has(`${base}-${String(suffix)}`)) suffix += 1
  return `${base}-${String(suffix)}`
}

export function allocateStreamName(existing: readonly string[], prefix = 'log-viewer'): string {
  const taken = new Set(existing)
  let suffix = 1
  while (taken.has(`${prefix}-${String(suffix)}`)) suffix += 1
  return `${prefix}-${String(suffix)}`
}

export function uniqueStreamName(existing: readonly string[], preferred: string): string {
  return probeUniqueName(new Set(existing), preferred, 2)
}
