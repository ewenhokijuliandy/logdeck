import { describe, expect, test } from 'vitest'
import { parseLine } from './parse-line.ts'
import { normalizeParseRules } from './parse-rules.ts'
import { oversizedLine, REQUEST_UUID, SHORT_REQ_ID, TRACE_ID_HEX32 } from './tests/fixtures.ts'

const DECLINED_REQUEST_ID = 'd3e4f5a6'

describe('timestamps', () => {
  test('ISO with Z and milliseconds', () => {
    const parsed = parseLine('2026-10-25T11:47:03.123Z INFO started')
    expect(parsed.ts).toBe(Date.parse('2026-10-25T11:47:03.123Z'))
    expect(parsed.message).toBe('started')
  })

  test('ISO with named offset is UTC-normalized', () => {
    const parsed = parseLine('2026-10-25T09:14:22.311+02:00 INFO offset aware line')
    expect(parsed.ts).toBe(Date.parse('2026-10-25T07:14:22.311Z'))
    expect(parsed.message).toBe('offset aware line')
  })

  test('ISO with compact offset', () => {
    const parsed = parseLine('2026-10-25T09:14:22-0230 INFO line')
    expect(parsed.ts).toBe(Date.parse('2026-10-25T11:44:22Z'))
  })

  test('comma milliseconds and local wall clock', () => {
    const parsed = parseLine(
      '2026-10-22 14:12:05,004 WARNING asyncio billing.sync - slow handler took 812 ms',
    )
    expect(parsed.ts).toBe(new Date(2026, 9, 22, 14, 12, 5, 4).getTime())
    expect(parsed.level).toBe('warn')
  })

  test('sub-millisecond fractions keep three digits', () => {
    const parsed = parseLine('2026-10-22 14:12:06.915823 INFO x')
    expect(parsed.ts).toBe(new Date(2026, 9, 22, 14, 12, 6, 915).getTime())
    expect(parsed.message).toBe('x')
  })

  test('bracketed timestamp is stripped', () => {
    const parsed = parseLine('[2026-10-25 11:47:03,123] [ERROR] boom happened')
    expect(parsed.ts).toBe(new Date(2026, 9, 25, 11, 47, 3, 123).getTime())
    expect(parsed.level).toBe('error')
    expect(parsed.message).toBe('boom happened')
  })

  test('epoch seconds with fraction', () => {
    const parsed = parseLine('1719638400.123 INFO epoch seconds line')
    expect(parsed.ts).toBe(Date.parse('2024-06-29T05:20:00.123Z'))
    expect(parsed.level).toBe('info')
    expect(parsed.message).toBe('epoch seconds line')
  })

  test('epoch millis', () => {
    const parsed = parseLine('1719638400123 INFO epoch millis line')
    expect(parsed.ts).toBe(Date.parse('2024-06-29T05:20:00.123Z'))
  })

  test('eleven digit epoch is rejected', () => {
    const parsed = parseLine('12345678901 INFO eleven digit epoch is rejected')
    expect(parsed.ts).toBeNull()
    expect(parsed.level).toBe('unknown')
  })

  test('twelve digit epoch is rejected', () => {
    const parsed = parseLine('123456789012 INFO twelve digit epoch is rejected')
    expect(parsed.ts).toBeNull()
  })

  test('date without time is not a timestamp', () => {
    const parsed = parseLine('2026-10-25 maintenance window planned')
    expect(parsed.ts).toBeNull()
    expect(parsed.message).toBe('2026-10-25 maintenance window planned')
  })

  test('json time field fills a missing head timestamp', () => {
    const parsed = parseLine('{"name":"svc","time":1761134138742,"level":30,"msg":"ok"}')
    expect(parsed.ts).toBe(1_761_134_138_742)
    expect(parsed.level).toBe('info')
    expect(parsed.message).toBe('ok')
  })

  test('json time without a message keeps the raw text', () => {
    const parsed = parseLine('{"name":"svc","time":1761134138742}')
    expect(parsed.ts).toBe(1_761_134_138_742)
    expect(parsed.level).toBe('unknown')
    expect(parsed.message).toBe('{"name":"svc","time":1761134138742}')
  })

  test('json ISO time field is parsed', () => {
    const parsed = parseLine('{"name":"svc","time":"2026-10-25T11:47:03.123Z","level":"info"}')
    expect(parsed.ts).toBe(Date.parse('2026-10-25T11:47:03.123Z'))
  })

  test('json numeric strings scale seconds, microseconds and nanoseconds', () => {
    expect(parseLine('{"time":"1761134138"}').ts).toBe(1_761_134_138_000)
    expect(parseLine('{"time":"1761134138742000"}').ts).toBe(1_761_134_138_742)
    expect(parseLine('{"time":"1761134138742000000"}').ts).toBe(1_761_134_138_742)
  })

  test('alternate json time keys are read', () => {
    expect(parseLine('{"timestamp":1761134138742}').ts).toBe(1_761_134_138_742)
    expect(parseLine('{"ts":1761134138742}').ts).toBe(1_761_134_138_742)
    expect(parseLine('{"@timestamp":"2026-10-22T14:35:38.742Z"}').ts).toBe(
      Date.parse('2026-10-22T14:35:38.742Z'),
    )
  })

  test('head timestamp wins over json time', () => {
    const parsed = parseLine('2026-10-22T14:36:12.004Z INFO {"time":1761134138742}')
    expect(parsed.ts).toBe(Date.parse('2026-10-22T14:36:12.004Z'))
  })

  test('invalid json time stays null', () => {
    expect(parseLine('{"time":"not-a-date","level":"info"}').ts).toBeNull()
    expect(parseLine('{"time":0,"level":"info"}').ts).toBeNull()
    expect(parseLine('{"time":200,"level":"info"}').ts).toBeNull()
  })
})

describe('levels', () => {
  const cases: ReadonlyArray<readonly [string, string, string]> = [
    ['FATAL', 'fatal', 'pump down'],
    ['CRITICAL', 'fatal', 'sync halted'],
    ['CRIT', 'fatal', 'drive failed'],
    ['ERROR', 'error', 'boom happened'],
    ['ERR', 'error', 'decode problem'],
    ['WARN', 'warn', 'slot nearly full'],
    ['WARNING', 'warn', 'slow handler'],
    ['INFO', 'info', 'warmup done'],
    ['NOTICE', 'info', 'config reloaded'],
    ['DEBUG', 'debug', 'dump state'],
    ['TRACE', 'trace', 'span settled'],
    ['VERBOSE', 'trace', 'path walk'],
  ]

  test.for(cases)('%s maps to %s', ([token, expected, message]) => {
    const parsed = parseLine(`${token} ${message}`)
    expect(parsed.level).toBe(expected)
    expect(parsed.message).toBe(message)
  })

  test('json level key wins before text tokens', () => {
    const parsed = parseLine(
      `{"level":"warn","msg":"retry scheduled","note":"ignore ERROR tokens"}`,
    )
    expect(parsed.level).toBe('warn')
  })

  test('severity json key accepted', () => {
    const parsed = parseLine(`{"severity":"CRITICAL","message":"sync halted"}`)
    expect(parsed.level).toBe('fatal')
  })

  test('numeric json levels map the pino bands', () => {
    const cases: ReadonlyArray<readonly [number, string]> = [
      [10, 'trace'],
      [20, 'debug'],
      [30, 'info'],
      [40, 'warn'],
      [50, 'error'],
      [60, 'fatal'],
    ]
    for (const [value, expected] of cases) {
      expect(parseLine(`{"level":${String(value)},"msg":"x"}`).level).toBe(expected)
    }
  })

  test('numeric string levels map and trim', () => {
    expect(parseLine('{"level":"30","msg":"x"}').level).toBe('info')
    expect(parseLine('{"level":" 40 ","msg":"x"}').level).toBe('warn')
  })

  test('syslog severities map', () => {
    for (const value of [0, 1, 2]) {
      expect(parseLine(`{"severity":${String(value)},"msg":"x"}`).level).toBe('fatal')
    }
    expect(parseLine('{"severity":3,"msg":"x"}').level).toBe('error')
    expect(parseLine('{"severity":4,"msg":"x"}').level).toBe('warn')
    expect(parseLine('{"severity":5,"msg":"x"}').level).toBe('info')
    expect(parseLine('{"severity":6,"msg":"x"}').level).toBe('info')
    expect(parseLine('{"severity":7,"msg":"x"}').level).toBe('debug')
  })

  test('out-of-band numbers stay unknown', () => {
    expect(parseLine('{"level":200,"msg":"x"}').level).toBe('unknown')
    expect(parseLine('{"level":404,"msg":"x"}').level).toBe('unknown')
    expect(parseLine('{"level":30.5,"msg":"x"}').level).toBe('unknown')
    expect(parseLine('{"level":-1,"msg":"x"}').level).toBe('unknown')
    expect(parseLine('{"level":"200","msg":"x"}').level).toBe('unknown')
    expect(parseLine('{"level":"30.5","msg":"x"}').level).toBe('unknown')
    expect(parseLine('{"level":true,"msg":"x"}').level).toBe('unknown')
  })

  test('named json levels keep precedence over numeric siblings', () => {
    expect(parseLine('{"level":"error","severity":30,"msg":"x"}').level).toBe('error')
  })

  test('bracketed level followed by non-level brackets', () => {
    const parsed = parseLine(
      '2026-10-25 14:02:11,004 ERROR [io-8080-exec-1] o.s.b.web: nested failure',
    )
    expect(parsed.level).toBe('error')
    expect(parsed.message).toBe('[io-8080-exec-1] o.s.b.web: nested failure')
  })

  test('level keyword after a tag bracket is detected', () => {
    const parsed = parseLine(
      '2026-10-25 12:00:00,500 [http-nio-8080-exec-3] INFO c.v.orders - order persisted',
    )
    expect(parsed.level).toBe('info')
    expect(parsed.message).toBe('c.v.orders - order persisted')
  })

  test('bracket only tag without level keyword stays unknown', () => {
    const parsed = parseLine(
      '2026-10-25 12:00:00,500 [http-nio-8080-exec-3] c.v.orders - checkout fail',
    )
    expect(parsed.level).toBe('unknown')
  })

  test('level keyword away from the line head is not consumed', () => {
    const parsed = parseLine(
      '2026-10-25 12:00:00,500 c.v.orders - order persisted with level info inside text',
    )
    expect(parsed.level).toBe('unknown')
    expect(parsed.message).toBe('c.v.orders - order persisted with level info inside text')
  })

  test('a bracket level token mid-line is not consumed', () => {
    const parsed = parseLine('payment [ERROR] declined')
    expect(parsed.level).toBe('unknown')
    expect(parsed.message).toBe('payment [ERROR] declined')
  })

  test('a bracket level token inside a JSON string never destroys the payload', () => {
    const parsed = parseLine('{"msg":"see [INFO] for details","id":1}')
    expect(parsed.level).toBe('unknown')
    expect(parsed.message).toBe('see [INFO] for details')
    expect(parsed.json).toEqual({ msg: 'see [INFO] for details', id: 1 })
  })

  test('a bracket level token at the head still wins', () => {
    const parsed = parseLine('[ERROR] database unavailable')
    expect(parsed.level).toBe('error')
    expect(parsed.message).toBe('database unavailable')
  })

  test('a bracket level token after leading tags still wins', () => {
    const parsed = parseLine('[api] [eu-1] [WARN] queue depth high')
    expect(parsed.level).toBe('warn')
    expect(parsed.message).toBe('queue depth high')
  })

  test('level detection survives more than eight leading tag groups', () => {
    const parsed = parseLine('[a] [b] [c] [d] [e] [f] [g] [h] [i] INFO ninth tag group')
    expect(parsed.level).toBe('info')
    expect(parsed.message).toBe('ninth tag group')
  })

  test('unknown stack lines never get a level', () => {
    const parsed = parseLine(
      '    at com.example.orders.InvoiceService.print(InvoiceService.java:88)',
    )
    expect(parsed.level).toBe('unknown')
    expect(parsed.message).toBe(
      'at com.example.orders.InvoiceService.print(InvoiceService.java:88)',
    )
  })
})

describe('json extraction', () => {
  test('whole-line logrus json', () => {
    const parsed = parseLine(`{"level":"info","msg":"request completed","method":"GET"}`)
    expect(parsed.level).toBe('info')
    expect(parsed.json).toEqual({ level: 'info', msg: 'request completed', method: 'GET' })
    expect(parsed.message).toBe('request completed')
  })

  test('json with trailing prose keeps both', () => {
    const parsed = parseLine(`{"kind":"batch"} queued jobs=4`)
    expect(parsed.json).toEqual({ kind: 'batch' })
    expect(parsed.message).toBe('{"kind":"batch"} queued jobs=4')
  })

  test('skips an invalid candidate and finds the valid one', () => {
    const parsed = parseLine(`{ broken tail {"valid":2} end`)
    expect(parsed.json).toEqual({ valid: 2 })
    expect(parsed.message).toBe('{ broken tail {"valid":2} end')
  })

  test('arrays are extracted', () => {
    const parsed = parseLine(`[1,2,3] flushed`)
    expect(parsed.json).toEqual([1, 2, 3])
  })

  test('nested and escaped strings survive', () => {
    const line = `{"msg":"payment declined","error":{"type":"CardDeclined","code":"card_declined"}}`
    const parsed = parseLine(line)
    expect(parsed.json).toEqual({
      msg: 'payment declined',
      error: { type: 'CardDeclined', code: 'card_declined' },
    })
    expect(parsed.message).toBe('payment declined')
  })

  test('non-object json candidates are ignored', () => {
    const parsed = parseLine(`"just a string" after quote`)
    expect(parsed.json).toBeNull()
  })

  test('ansi codes are stripped before parsing', () => {
    const parsed = parseLine(`\u001B[31mERROR\u001B[0m redis down`)
    expect(parsed.level).toBe('error')
    expect(parsed.message).toBe('redis down')
    expect(parsed.raw.includes('\u001B')).toBe(false)
  })

  test('escaped quote inside json string survives', () => {
    const parsed = parseLine(`{"msg":"brace } inside","note":"quote\\"still"}`)
    expect(parsed.json).toEqual({ msg: 'brace } inside', note: 'quote"still' })
  })

  test('braces inside strings do not break balancing', () => {
    const parsed = parseLine(`{"a":"{","b":"}","c":[1,2]}`)
    expect(parsed.json).toEqual({ a: '{', b: '}', c: [1, 2] })
  })
})

describe('ids', () => {
  test('dashed uuid captured', () => {
    const parsed = parseLine(`2026-10-25T11:47:03Z INFO started request_id=${REQUEST_UUID}`)
    expect(parsed.ids).toContain(REQUEST_UUID.toLowerCase())
  })

  test('trace_id value captured', () => {
    const parsed = parseLine(`traceid: ${TRACE_ID_HEX32} checkout failed`)
    expect(parsed.ids).toContain(TRACE_ID_HEX32)
  })

  test('json request_id captured', () => {
    const parsed = parseLine(
      `{"level":"info","msg":"request completed","request_id":"${SHORT_REQ_ID}"}`,
    )
    expect(parsed.ids).toContain(SHORT_REQ_ID)
  })

  test('json trace_id wins over text noise', () => {
    const parsed = parseLine(
      `{"level":"error","msg":"payment declined","trace_id":"${TRACE_ID_HEX32}","request_id":"${DECLINED_REQUEST_ID}"} fallback ${TRACE_ID_HEX32}`,
    )
    expect(parsed.ids).toEqual([TRACE_ID_HEX32, DECLINED_REQUEST_ID])
  })

  test('ids capped at eight', () => {
    const uuids = Array.from({ length: 10 }, (_, index) => {
      const hex = (index + 1).toString(16).padStart(12, 'f')
      return `${hex.slice(0, 8)}-${hex.slice(0, 4)}-4000-8000-${hex.slice(0, 12)}`
    })
    const parsed = parseLine(`INFO ${uuids.join(' ')}`)
    expect(parsed.ids).toHaveLength(8)
    expect(parsed.ids[0]).toBe(uuids[0]?.toLowerCase())
  })
})

describe('parse rules', () => {
  const custom = normalizeParseRules({
    json: { levelKeys: ['sev'], timeKeys: ['when'], messageKeys: ['text'] },
    numeric: { preset: 'custom', map: { '70': 'fatal' } },
    time: { numericUnit: 's' },
  })

  test('custom keys and numeric map drive the parse', () => {
    const parsed = parseLine('{"sev":70,"when":"1761134138","text":"boom"}', custom)
    expect(parsed.level).toBe('fatal')
    expect(parsed.ts).toBe(1_761_134_138_000)
    expect(parsed.message).toBe('boom')
  })

  test('custom numeric map does not fall back to the built-in bands', () => {
    const parsed = parseLine('{"level":30,"msg":"x"}', custom)
    expect(parsed.level).toBe('unknown')
  })

  test('forced units override auto detection', () => {
    const milliseconds = normalizeParseRules({ ...custom, time: { numericUnit: 'ms' } })
    expect(parseLine('{"when":1761134138742}', milliseconds).ts).toBe(1_761_134_138_742)
    expect(parseLine('{"when":1761134138}', custom).ts).toBe(1_761_134_138_000)
  })

  test('empty key lists fall back to the defaults', () => {
    const empty = normalizeParseRules({
      json: { levelKeys: [], timeKeys: [], messageKeys: [] },
    })
    const parsed = parseLine('{"level":"warn","time":1761134138742,"msg":"ok"}', empty)
    expect(parsed.level).toBe('warn')
    expect(parsed.ts).toBe(1_761_134_138_742)
    expect(parsed.message).toBe('ok')
  })
})

describe('line cap', () => {
  test('oversized line truncated with flag', () => {
    const parsed = parseLine(oversizedLine())
    expect(parsed.truncated).toBe(true)
    expect(parsed.raw.length).toBe(100 * 1024)
    expect(parsed.level).toBe('error')
  })

  test('normal line not truncated', () => {
    const parsed = parseLine('hello world')
    expect(parsed.truncated).toBe(false)
    expect(parsed.raw).toBe('hello world')
    expect(parsed.level).toBe('unknown')
    expect(parsed.message).toBe('hello world')
  })

  test('empty line parsed safely', () => {
    const parsed = parseLine('')
    expect(parsed.message).toBe('')
    expect(parsed.ts).toBeNull()
    expect(parsed.ids).toEqual([])
  })
})
