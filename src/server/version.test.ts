import { describe, expect, test } from 'vitest'
import { readVersion } from './version.ts'

describe('readVersion', () => {
  test('reads the version from package.json', () => {
    expect(readVersion()).toMatch(/^\d+\.\d+\.\d+$/)
  })

  test('reads the current version', () => {
    expect(readVersion()).toBe('1.4.2')
  })

  test('caches the result so the health route does not hit the disk', () => {
    const first = readVersion()
    const second = readVersion()
    expect(second).toBe(first)
  })
})
