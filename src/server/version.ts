import { existsSync, readFileSync } from 'node:fs'

const FALLBACK_VERSION = '0.0.0'
const CANDIDATES = ['../package.json', '../../package.json']

let cachedVersion: string | null = null

function readFromDisk(): string | null {
  for (const candidate of CANDIDATES) {
    const url = new URL(candidate, import.meta.url)
    if (!existsSync(url)) continue
    try {
      const metadata = JSON.parse(readFileSync(url, 'utf8')) as { version?: string }
      return metadata.version ?? FALLBACK_VERSION
    } catch {
      return null
    }
  }
  return null
}

export function readVersion(): string {
  if (cachedVersion !== null) return cachedVersion
  const version = readFromDisk()
  if (version === null) return FALLBACK_VERSION
  cachedVersion = version
  return version
}
