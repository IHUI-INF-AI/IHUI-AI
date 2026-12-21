// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildOtlpMetricsPayload,
  buildOtlpTracePayload,
  captureRelayOtelCall,
  flushRelayOtelQueue,
  getRelayOtelStatus,
  normalizeOtelSettings,
  otelEndpointUrls,
  parseOtelHeaders,
  resetRelayOtelStateForTests,
  resolveOtelSettings,
  saveOtelSettings,
  sendRelayOtelBatch,
  testRelayOtelExport,
  type RelayOtelCapture,
  type RelayOtelSettings,
} from '../relay-otel-export-service.js'

const dir = mkdtempSync(join(tmpdir(), 'ihui-otel-test-'))
const configPath = join(dir, 'observability.json')
const ENV_KEYS = [
  'MAGPIE_OTEL_ENABLED',
  'MAGPIE_OTEL_ENDPOINT',
  'MAGPIE_OTEL_HEADERS',
  'MAGPIE_OTEL_METRICS',
  'MAGPIE_OTEL_SESSIONS',
  'MAGPIE_OTEL_BODIES',
  'MAGPIE_OTEL_BODIES_WHOLE',
  'OTEL_RESOURCE_ATTRIBUTES',
]

function settings(overrides: Partial<RelayOtelSettings> = {}): RelayOtelSettings {
  return {
    enabled: true,
    endpoint: 'http://collector:4318',
    headers: '',
    metrics: false,
    sessions: false,
    bodies: false,
    bodiesWhole: false,
    ...overrides,
  }
}

function record(overrides: Partial<RelayOtelCapture> = {}): RelayOtelCapture {
  return {
    apiKeyId: 'key-1',
    userId: 'user-1',
    model: 'deepseek-v4',
    providerCode: 'deepseek',
    prompt: '你好',
    response: '你好，有什么可以帮你',
    promptTokens: 12,
    completionTokens: 8,
    totalTokens: 20,
    latencyMs: 120,
    status: 'success',
    conversationId: 'conv-1',
    mode: 'relay',
    costCents: 3,
    httpStatus: 200,
    callType: 'chat',
    ...overrides,
  }
}

function attrMap(
  attrs: Array<{ key: string; value: Record<string, unknown> }>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const a of attrs) {
    const v = a.value
    out[a.key] = v['stringValue'] ?? v['intValue'] ?? v['doubleValue'] ?? v['boolValue']
  }
  return out
}

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key]
  if (existsSync(configPath)) rmSync(configPath)
  process.env['RELAY_OTEL_CONFIG'] = configPath
  resetRelayOtelStateForTests()
})

afterAll(() => {
  for (const key of ENV_KEYS) delete process.env[key]
  delete process.env['RELAY_OTEL_CONFIG']
  rmSync(dir, { recursive: true, force: true })
})

describe('OTLP 设置与环境变量', () => {
  it('环境变量默认值与保存后热更新一致，非法 endpoint 拒绝', () => {
    process.env['MAGPIE_OTEL_ENABLED'] = 'true'
    process.env['MAGPIE_OTEL_ENDPOINT'] = 'https://env.example/'
    process.env['MAGPIE_OTEL_METRICS'] = '1'
    const fromEnv = resolveOtelSettings()
    expect(fromEnv.enabled).toBe(true)
    expect(fromEnv.endpoint).toBe('https://env.example/')
    expect(fromEnv.metrics).toBe(true)
    saveOtelSettings({ ...fromEnv, endpoint: 'http://saved:4318', bodies: true })
    const saved = resolveOtelSettings()
    expect(saved.endpoint).toBe('http://saved:4318')
    expect(saved.bodies).toBe(true)
    expect(saved.metrics).toBe(true)
    expect(() => normalizeOtelSettings({ endpoint: 'ftp://bad' })).toThrow(/http/)
  })

  it('解析 endpoint 与百分号编码请求头', () => {
    expect(otelEndpointUrls('http://localhost:4318/')).toEqual({
      traces: 'http://localhost:4318/v1/traces',
      metrics: 'http://localhost:4318/v1/metrics',
    })
    expect(otelEndpointUrls('https://x/v1/traces')).toEqual({
      traces: 'https://x/v1/traces',
      metrics: 'https://x/v1/metrics',
    })
    expect(parseOtelHeaders('Authorization=Bearer%20token,X-Env=a%2Cb,bad')).toEqual({
      Authorization: 'Bearer token',
      'X-Env': 'a,b',
    })
  })
})

describe('OTLP traces / metrics 载荷', () => {
  it('traces 包含 GenAI 属性、会话、正文、错误事件与资源属性', () => {
    process.env['OTEL_RESOURCE_ATTRIBUTES'] = 'deployment.environment=test,service.name=custom'
    const payload = buildOtlpTracePayload(
      [
        record(),
        record({
          status: 'error',
          errorMessage: '上游 500',
          traceId: '0123456789abcdef0123456789abcdef',
          response: '',
        }),
      ],
      settings({ sessions: true, bodies: true }),
      [1_700_000_000_000, 1_700_000_001_000],
    ) as {
      resourceSpans: Array<{
        resource: { attributes: Array<{ key: string }> }
        scopeSpans: Array<{ spans: Array<Record<string, unknown>> }>
      }>
    }
    const resourceAttrKeys = payload.resourceSpans[0]!.resource.attributes.map((a) => a.key)
    expect(resourceAttrKeys).toContain('deployment.environment')
    expect(resourceAttrKeys).toContain('service.name')
    const spans = payload.resourceSpans[0]!.scopeSpans[0]!.spans
    expect(spans).toHaveLength(2)
    const firstAttrs = attrMap(spans[0]!['attributes'] as never)
    expect(firstAttrs['gen_ai.request.model']).toBe('deepseek-v4')
    expect(firstAttrs['gen_ai.system']).toBe('deepseek')
    expect(firstAttrs['gen_ai.usage.total_tokens']).toBe('20')
    expect(firstAttrs['gen_ai.conversation.id']).toBe('conv-1')
    expect(firstAttrs['langfuse.observation.input']).toBe('你好')
    expect(firstAttrs['langfuse.observation.output']).toBe('你好，有什么可以帮你')
    expect(spans[0]!['startTimeUnixNano']).toBe('1699999999880000000')
    expect(spans[0]!['endTimeUnixNano']).toBe('1700000000000000000')
    const second = spans[1]!
    expect(second['traceId']).toBe('0123456789abcdef0123456789abcdef')
    expect((second['status'] as { code: number }).code).toBe(2)
    const events = second['events'] as Array<{ name: string; attributes: Array<{ key: string }> }>
    expect(events[0]!.name).toBe('exception')
  })

  it('关闭会话/正文时不附带对应字段，超长正文按 256KB 截断', () => {
    const payload = buildOtlpTracePayload(
      [record({ prompt: 'a'.repeat(300 * 1024), response: 'b'.repeat(10) })],
      settings({ sessions: false, bodies: true, bodiesWhole: false }),
    ) as { resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }> }
    const span = payload.resourceSpans[0]!.scopeSpans[0]!.spans[0]!
    const attrs = attrMap(span['attributes'] as never)
    expect(attrs['gen_ai.conversation.id']).toBeUndefined()
    const input = String(attrs['ihui.request.body'])
    expect(input.length).toBeLessThan(300 * 1024)
    expect(input).toContain('[已截断]')
    const plain = buildOtlpTracePayload([record()], settings())
    const plainAttrs = attrMap(
      (
        plain as {
          resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<{ attributes: never }> }> }>
        }
      ).resourceSpans[0]!.scopeSpans[0]!.spans[0]!.attributes,
    )
    expect(plainAttrs['ihui.request.body']).toBeUndefined()
  })

  it('metrics 按 模型/厂商/状态 聚合调用数、token、费用与耗时直方图', () => {
    const payload = buildOtlpMetricsPayload(
      [
        record(),
        record({ latencyMs: 60000, totalTokens: 30, costCents: 5 }),
        record({ status: 'error' }),
      ],
      [1_700_000_000_000, 1_700_000_000_500, 1_700_000_001_000],
    ) as {
      resourceMetrics: Array<{ scopeMetrics: Array<{ metrics: Array<Record<string, unknown>> }> }>
    }
    const metrics = payload.resourceMetrics[0]!.scopeMetrics[0]!.metrics
    const names = metrics.map((m) => m['name'])
    expect(names).toEqual([
      'ihui.relay.calls',
      'ihui.relay.tokens',
      'ihui.relay.cost_cents',
      'ihui.relay.latency_ms',
    ])
    const calls = metrics[0]!['sum'] as { dataPoints: Array<Record<string, unknown>> }
    expect(calls.dataPoints).toHaveLength(2)
    const okPoint = calls.dataPoints.find((p) => {
      const a = attrMap(p['attributes'] as never)
      return a['ihui.status'] === 'success'
    })
    expect(okPoint?.['asInt']).toBe('2')
    const hist = (metrics[3]!['histogram'] as { dataPoints: Array<Record<string, unknown>> })
      .dataPoints
    const okHist = hist.find((p) => attrMap(p['attributes'] as never)['ihui.status'] === 'success')!
    expect(okHist['count']).toBe('2')
    expect(okHist['max']).toBe(60000)
    const counts = okHist['bucketCounts'] as string[]
    expect(counts.reduce((sum, n) => sum + Number(n), 0)).toBe(2)
  })
})

describe('OTLP 发送与队列', () => {
  it('批量发送到 /v1/traces 与 /v1/metrics 并带自定义请求头', async () => {
    const calls: Array<{ url: string; headers: Record<string, string>; body: unknown }> = []
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({
        url: String(url),
        headers: init?.headers as Record<string, string>,
        body: JSON.parse(String(init?.body)) as unknown,
      })
      return new Response('{}', { status: 200 })
    }) as typeof fetch
    const res = await sendRelayOtelBatch(
      [record()],
      settings({ headers: 'Authorization=Bearer%20abc', metrics: true }),
      fakeFetch,
    )
    expect(res).toMatchObject({ ok: true, tracesStatus: 200, metricsStatus: 200, traceCount: 1 })
    expect(calls.map((c) => c.url)).toEqual([
      'http://collector:4318/v1/traces',
      'http://collector:4318/v1/metrics',
    ])
    expect(calls[0]!.headers['Authorization']).toBe('Bearer abc')
    expect(calls[0]!.headers['Content-Type']).toBe('application/json')
  })

  it('队列上限 32、定时聚合与发送失败计数；测试事件走同一发送器', async () => {
    saveOtelSettings(settings({ endpoint: 'http://collector:4318' }))
    for (let i = 0; i < 33; i += 1) captureRelayOtelCall(record({ model: `m-${i}` }))
    let status = getRelayOtelStatus()
    expect(status.queueLength).toBe(32)
    expect(status.stats.dropped).toBe(1)
    const okFetch = (async () => new Response('{}', { status: 202 })) as typeof fetch
    const flushed = await flushRelayOtelQueue(okFetch)
    expect(flushed?.traceCount).toBe(32)
    status = getRelayOtelStatus()
    expect(status.queueLength).toBe(0)
    expect(status.stats.sent).toBe(32)
    expect(status.stats.lastError).toBeNull()

    captureRelayOtelCall(record())
    const badFetch = (async () => new Response('boom', { status: 500 })) as typeof fetch
    expect(await flushRelayOtelQueue(badFetch)).toBeNull()
    status = getRelayOtelStatus()
    expect(status.stats.failed).toBe(1)
    expect(status.stats.lastError).toContain('HTTP 500')

    const testResult = await testRelayOtelExport(
      { ...settings(), endpoint: 'http://collector:4318', metrics: true },
      okFetch,
    )
    expect(testResult.metricsStatus).toBe(202)
    saveOtelSettings({ ...settings(), enabled: false })
    captureRelayOtelCall(record())
    expect(getRelayOtelStatus().queueLength).toBe(0)
  })
})
