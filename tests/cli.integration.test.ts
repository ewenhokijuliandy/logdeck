import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'
import { existsSync, openSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, test } from 'vitest'
import { DEFAULT_STATE_DIR } from '../src/cli/daemon'
import { readVersion } from '../src/server/version.ts'

const CLI_PATH = fileURLToPath(new URL('../src/cli/index.ts', import.meta.url))
const PID_DIR = DEFAULT_STATE_DIR

type StreamMeta = { id: string; name: string; status: string }
type Snapshot = {
  records: Array<Record<string, unknown>>
  dropped: number
  firstSeq: number | null
  lastSeq: number | null
  gap: boolean
  status: string
}

const children: ChildProcessWithoutNullStreams[] = []
const daemonPorts = new Set<number>()

afterEach(async () => {
  const list = children.splice(0)
  for (const child of list) child.kill('SIGKILL')
  const ports = [...daemonPorts]
  daemonPorts.clear()
  for (const port of ports) await stopDaemonOnPort(port)
})

function pickFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

async function pickDaemonPort(): Promise<number> {
  const port = await pickFreePort()
  daemonPorts.add(port)
  return port
}

async function stopDaemonOnPort(port: number): Promise<void> {
  await new Promise<void>((resolve) => {
    const stopper = spawn(process.execPath, [CLI_PATH, 'stop', `--port=${String(port)}`], {
      stdio: 'ignore',
    })
    stopper.once('close', () => resolve())
    stopper.once('error', () => resolve())
  })
  await waitForPortClosed(port, 3000)
  removeStaleState(port)
}

async function waitForPortClosed(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const alive = await probeAlive(port)
    if (!alive) return
    await sleep(50)
  }
}

async function probeAlive(port: number): Promise<boolean> {
  try {
    await fetch(`http://127.0.0.1:${String(port)}/api/health`, {
      signal: AbortSignal.timeout(300),
    })
    return true
  } catch {
    return false
  }
}

function removeStaleState(port: number): void {
  rmSync(pidFileFor(port), { force: true })
}

type Exit = { code: number | null; stdout: string; stderr: string }

const exitRecords = new WeakMap<ChildProcessWithoutNullStreams, Promise<Exit>>()

type SpawnOptions = {
  stderrTo?: string
  status?: boolean
}

function trackPortArgument(args: string[]): void {
  for (const arg of args) {
    const match = /^--port=(\d+)$/.exec(arg)
    if (match === null) continue
    const port = Number(match[1])
    if (port > 0) daemonPorts.add(port)
  }
}

function spawnCli(args: string[], options: SpawnOptions = {}): ChildProcessWithoutNullStreams {
  trackPortArgument(args)
  const stdio: Array<'pipe' | number> = ['pipe', 'pipe', 'pipe']
  if (options.stderrTo !== undefined) {
    stdio[2] = openSync(options.stderrTo, 'w')
  }
  const env = options.status === true ? { ...process.env, LOGDECK_STATUS: '1' } : process.env
  const child = spawn(process.execPath, [CLI_PATH, '--no-open', ...args], {
    stdio,
    env,
  }) as ChildProcessWithoutNullStreams
  children.push(child)

  let stdout = ''
  let stderr = ''
  let rejectRecord: ((error: Error) => void) | null = null
  child.stdout?.on('data', (chunk) => {
    stdout += String(chunk)
  })
  child.stderr?.on('data', (chunk) => {
    stderr += String(chunk)
  })
  const record = new Promise<Exit>((resolve, reject) => {
    rejectRecord = reject
    child.on('close', (code) => resolve({ code: code ?? -1, stdout, stderr }))
  })
  child.on('error', (error) => {
    rejectRecord?.(error instanceof Error ? error : new Error(String(error)))
  })
  exitRecords.set(child, record)
  return child
}

function collect(child: ChildProcessWithoutNullStreams, timeoutMs = 8000): Promise<Exit> {
  const record = exitRecords.get(child)
  if (record === undefined) throw new Error('collect: child was not spawned through spawnCli')
  return new Promise<Exit>((resolve, reject) => {
    let finished = false
    const timer = setTimeout(() => {
      if (finished) return
      finished = true
      reject(new Error(`collect timeout: child exit pending`))
    }, timeoutMs)
    record.then(
      (value) => {
        if (finished) return
        finished = true
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        if (finished) return
        finished = true
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}

async function getJson(path: string, port: number): Promise<unknown> {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    signal: AbortSignal.timeout(2000),
  })
  if (!response.ok) throw new Error(`HTTP ${String(response.status)} from ${path}`)
  return (await response.json()) as unknown
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function streamMeta(port: number, wantedCount: number): Promise<StreamMeta[]> {
  const deadline = Date.now() + 8000
  for (;;) {
    let streams: unknown = []
    try {
      streams = await getJson('/api/streams', port)
    } catch {
      streams = []
    }
    if (Array.isArray(streams) && streams.length >= wantedCount) return streams as StreamMeta[]
    if (Date.now() > deadline) throw new Error('streams did not appear in time')
    await sleep(80)
  }
}

async function waitForDepth(port: number, id: string, depth: number): Promise<Snapshot> {
  const deadline = Date.now() + 8000
  for (;;) {
    let snapshot: Snapshot | null = null
    try {
      snapshot = (await getJson(`/api/streams/${id}/logs`, port)) as Snapshot
    } catch {
      snapshot = null
    }
    if (snapshot !== null && snapshot.records.length >= depth) return snapshot
    if (Date.now() > deadline) throw new Error(`buffer depth ${depth} never reached`)
    await sleep(60)
  }
}

function makeLines(count: number): string {
  const lines: string[] = []
  for (let i = 0; i < count; i += 1) {
    lines.push(`2026-10-25 15:24:0${String(i % 10)},112 INFO perf line ${i} {"n":${i}}`)
  }
  return `${lines.join('\n')}\n`
}

function pidFileFor(port: number): string {
  return join(PID_DIR, `daemon-${port}.json`)
}

describe('logdeck cli', () => {
  test('--version prints the package version', async () => {
    const child = spawnCli(['--version'])
    const exit = await collect(child)
    expect(exit.code).toBe(0)
    expect(exit.stdout.trim()).toBe(readVersion())
  })

  test('piped stdin streams into the daemon and exits 0 on EOF', async () => {
    const port = await pickDaemonPort()
    const cli = spawnCli([`--port=${String(port)}`, '--name=api'])

    const [entry] = await streamMeta(port, 1)
    expect(entry.name).toBe('api')
    expect(entry.status).toBe('active')

    cli.stdin.write(makeLines(400))
    await sleep(120)
    cli.stdin.write(makeLines(100))
    await waitForDepth(port, entry.id, 500)

    const snapshot = await waitForDepth(port, entry.id, 500)
    expect(snapshot.status).toBe('active')
    expect(snapshot.gap).toBe(false)

    cli.stdin.end()
    const exit = await collect(cli)
    expect(exit.code).toBe(0)

    const finished = (await getJson(`/api/streams/${entry.id}/logs`, port)) as Snapshot
    expect(finished.status).toBe('stopped')
    expect(finished.records.length).toBe(500)
    expect(pidFileFor(port) ? existsSync(pidFileFor(port)) : true).toBe(true)
  })

  test('writes the stream banner and summary to stderr', async () => {
    const port = await pickDaemonPort()
    const cli = spawnCli([`--port=${String(port)}`, '--name=feedback'], { status: true })

    const [entry] = await streamMeta(port, 1)
    cli.stdin.write(makeLines(12))
    await waitForDepth(port, entry.id, 12)
    cli.stdin.end()

    const exit = await collect(cli)
    expect(exit.code).toBe(0)
    expect(exit.stdout).toBe('')
    expect(exit.stderr).toContain(`streaming "feedback" on http://127.0.0.1:${String(port)}`)
    expect(exit.stderr).toContain('"feedback" ended — 12 lines sent')
  })

  test('--quiet suppresses status output', async () => {
    const port = await pickDaemonPort()
    const cli = spawnCli([`--port=${String(port)}`, '--name=quiet', '--quiet'], { status: true })

    const [entry] = await streamMeta(port, 1)
    cli.stdin.write(makeLines(3))
    await waitForDepth(port, entry.id, 3)
    cli.stdin.end()

    const exit = await collect(cli)
    expect(exit.code).toBe(0)
    expect(exit.stdout).toBe('')
    expect(exit.stderr).toBe('')
  })

  test('two concurrent pipes get unique default names', async () => {
    const port = await pickDaemonPort()
    const first = spawnCli([`--port=${String(port)}`])
    const second = spawnCli([`--port=${String(port)}`])

    const entries = await streamMeta(port, 2)
    const names = entries.map((item) => item.name)
    expect(new Set(names).size).toBe(2)
    expect(names).toContain('log-viewer-1')
    expect(names).toContain('log-viewer-2')

    first.stdin.end()
    second.stdin.end()
    await Promise.all([collect(first), collect(second)])
  })

  test('stop shuts the daemon down and removes the pidfile', async () => {
    const port = await pickDaemonPort()
    const cli = spawnCli([`--port=${String(port)}`])
    await streamMeta(port, 1)

    const stopper = spawnCli(['stop', `--port=${String(port)}`], { status: true })
    const stopExit = await collect(stopper)
    expect(stopExit.code).toBe(0)
    expect(stopExit.stdout).toBe('')
    expect(stopExit.stderr.includes('daemon stopped')).toBe(true)

    let failed = false
    try {
      await getJson('/api/health', port)
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
    expect(existsSync(pidFileFor(port))).toBe(false)

    const streamExit = await collect(cli)
    expect(streamExit.code).toBe(0)
  })

  test('a daemon killed mid-pipe exits non-zero', async () => {
    const port = await pickDaemonPort()
    const cli = spawnCli([`--port=${String(port)}`, '--name=doomed'])

    const [entry] = await streamMeta(port, 1)
    cli.stdin.write(makeLines(5))
    await waitForDepth(port, entry.id, 5)

    const raw = JSON.parse(readFileSync(pidFileFor(port), 'utf8')) as { pid: number }
    process.kill(raw.pid, 'SIGKILL')

    cli.stdin.write(makeLines(5))
    const exit = await collect(cli)
    expect(exit.code).not.toBe(0)
  })

  test('SIGINT stops the stream with records intact', async () => {
    const port = await pickDaemonPort()
    const cli = spawnCli([`--port=${String(port)}`, '--name=bootstrap'])

    const [entry] = await streamMeta(port, 1)
    cli.stdin.write(makeLines(200))
    await waitForDepth(port, entry.id, 200)

    cli.kill('SIGINT')
    const exit = await collect(cli)
    expect(exit.code).toBe(0)

    const snapshot = (await getJson(`/api/streams/${entry.id}/logs`, port)) as Snapshot
    expect(snapshot.status).toBe('stopped')
    expect(snapshot.records.length).toBe(200)
  })
})
