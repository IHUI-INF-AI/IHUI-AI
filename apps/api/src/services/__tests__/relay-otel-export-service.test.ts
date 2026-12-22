// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  applyLangfuseOtelPreset,
  buildOtlpMetricsPayload,
  buildOtlpTracePayload,
  captureRelayOtelCall,
  extractOtelReplyText,
  flushRelayOtelQueue,
  getRelayOtelStatus,
  inboundTraceparentFromHeaders,
  normalizeOtelSettings,
  otelEndpointUrls,
  parseOtelHeaders,
  parseOtelResourceAttributes,
  parseRetryAfterMs,
  parseW3cTraceparent,
  resetRelayOtelStateForTests,
  resolveOtelResourceAttributes,
  resolveOtelSettings,
  saveLangfuseOtelPreset,
  saveOtelSettings,
  sendRelayOtelBatch,
  testRelayOtelExport,
  traceIdForRoute,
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
  'OTEL_SERVICE_NAME',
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
      'gen_ai.client.operation.duration',
      'gen_ai.client.token.usage',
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

    expect(metrics[4]!['unit']).toBe('s')
    const duration = metrics[4]!['histogram'] as { dataPoints: Array<Record<string, unknown>> }
    expect(duration.dataPoints).toHaveLength(2)
    const okDuration = duration.dataPoints.find(
      (p) => attrMap(p['attributes'] as never)['magpie.agent'] === '',
    )!
    expect(okDuration['count']).toBe('2')
    expect(okDuration['sum']).toBeCloseTo(60.12, 5)
    const failedDuration = duration.dataPoints.find(
      (p) => attrMap(p['attributes'] as never)['error.type'] === 'stream_error',
    )!
    expect(failedDuration['count']).toBe('1')
    expect(failedDuration['explicitBounds']).toEqual([
      0.01, 0.02, 0.04, 0.08, 0.16, 0.32, 0.64, 1.28, 2.56, 5.12, 10.24, 20.48, 40.96, 81.92,
    ])
    expect(metrics[5]!['unit']).toBe('{token}')
    const tokenUsage = metrics[5]!['histogram'] as { dataPoints: Array<Record<string, unknown>> }
    const inputPoint = tokenUsage.dataPoints.find((p) => {
      const a = attrMap(p['attributes'] as never)
      return a['gen_ai.token.type'] === 'input' && a['error.type'] === undefined
    })!
    expect(inputPoint['count']).toBe('2')
    expect(inputPoint['sum']).toBe(24)
    expect(
      tokenUsage.dataPoints.some(
        (p) => attrMap(p['attributes'] as never)['gen_ai.token.type'] === 'output',
      ),
    ).toBe(true)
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

describe('OTLP 与 Magpie 行为对齐（第 208 批）', () => {
  it('资源属性严格解析：百分号解码 / 重复键覆盖 / 整串非法回落默认 / SERVICE_NAME 覆盖', () => {
    const parsed = parseOtelResourceAttributes(
      'deployment.environment=prod%20cn,a+b=x+y,service.name=first,service.name=second,k=%E4%B8%AD%E6%96%87',
    )
    expect(parsed).toEqual({
      ok: true,
      values: {
        'deployment.environment': 'prod cn',
        'a+b': 'x+y',
        'service.name': 'second',
        k: '中文',
      },
    })
    expect(parseOtelResourceAttributes('noequals').ok).toBe(false)
    expect(parseOtelResourceAttributes('=empty-key').ok).toBe(false)
    expect(parseOtelResourceAttributes('a=1,,b=2').ok).toBe(false)
    expect(parseOtelResourceAttributes('a=%ZZ').ok).toBe(false)
    expect(parseOtelResourceAttributes('a=%FF').ok).toBe(false)
    const fallback = resolveOtelResourceAttributes({
      OTEL_RESOURCE_ATTRIBUTES: 'a=1,bad',
      OTEL_SERVICE_NAME: 'gateway-prod',
    })
    expect(fallback).toEqual({ 'service.name': 'gateway-prod' })
    expect(
      resolveOtelResourceAttributes({
        OTEL_RESOURCE_ATTRIBUTES: 'service.name=custom,team=ai',
        OTEL_SERVICE_NAME: '  ',
      }),
    ).toEqual({ 'service.name': 'custom', team: 'ai' })
    expect(resolveOtelResourceAttributes({})).toEqual({ 'service.name': 'ihui-relay' })
    expect(
      resolveOtelResourceAttributes({
        OTEL_RESOURCE_ATTRIBUTES: 'service.name=,team=ai',
        OTEL_SERVICE_NAME: 'final',
      }),
    ).toEqual({ 'service.name': 'final', team: 'ai' })
  })

  it('设置校验拒绝带凭据/查询/片段的 endpoint 与非法/保留请求头', () => {
    expect(() => normalizeOtelSettings({ endpoint: 'https://u:p@host/v1' })).toThrow(/凭据/)
    expect(() => normalizeOtelSettings({ endpoint: 'https://host/v1?x=1' })).toThrow(/查询串/)
    expect(() => normalizeOtelSettings({ endpoint: 'https://host/v1#frag' })).toThrow(/片段/)
    expect(() => normalizeOtelSettings({ endpoint: 'http://', enabled: false })).toThrow()
    expect(() => normalizeOtelSettings({ enabled: true, endpoint: '' })).toThrow(/endpoint/)
    expect(() => normalizeOtelSettings({ headers: 'Bad Header=x' })).toThrow(/名称非法/)
    expect(() => normalizeOtelSettings({ headers: 'Content-Type=text/plain' })).toThrow(/保留头/)
    expect(() => normalizeOtelSettings({ headers: 'host=evil' })).toThrow(/保留头/)
    expect(() => normalizeOtelSettings({ headers: 'X-A=%ZZ' })).toThrow(/百分号/)
    expect(() => normalizeOtelSettings({ headers: 'X-A=a%00b' })).toThrow(/控制字符/)
    expect(() => normalizeOtelSettings({ headers: 'X-A=a%0Ab' })).toThrow(/控制字符/)
    expect(() => normalizeOtelSettings({ headers: 'X-A=1,noequals' })).toThrow(/name=value/)
    expect(normalizeOtelSettings({ headers: 'X-Tab=a%09b,Authorization=Bearer%20ok' }).headers).toBe(
      'X-Tab=a%09b,Authorization=Bearer%20ok',
    )
  })

  it('Langfuse 预设：首次配置补版本头/关指标/开导出，后续改 Key/主机保留其他设置', () => {
    const first = applyLangfuseOtelPreset(
      settings({
        enabled: false,
        endpoint: 'http://collector:4318',
        headers: 'X-Env=keep%20me',
        metrics: true,
        sessions: true,
      }),
      { host: 'https://cloud.langfuse.com/', publicKey: 'pk-1', secretKey: 'sk-1' },
    )
    expect(first.endpoint).toBe('https://cloud.langfuse.com/api/public/otel')
    expect(first.enabled).toBe(true)
    expect(first.metrics).toBe(false)
    expect(first.sessions).toBe(true)
    const firstHeaders = parseOtelHeaders(first.headers)
    expect(firstHeaders['Authorization']).toBe(
      `Basic ${Buffer.from('pk-1:sk-1', 'utf8').toString('base64')}`,
    )
    expect(firstHeaders['x-langfuse-ingestion-version']).toBe('4')
    expect(firstHeaders['X-Env']).toBe('keep me')

    const second = applyLangfuseOtelPreset(
      { ...first, metrics: true, headers: `${first.headers},X-New=1` },
      { host: 'https://other.langfuse.com/api/public/otel', publicKey: 'pk-2', secretKey: 'sk-2' },
    )
    expect(second.endpoint).toBe('https://other.langfuse.com/api/public/otel')
    expect(second.metrics).toBe(true)
    const secondHeaders = parseOtelHeaders(second.headers)
    expect(secondHeaders['Authorization']).toBe(
      `Basic ${Buffer.from('pk-2:sk-2', 'utf8').toString('base64')}`,
    )
    expect(secondHeaders['X-New']).toBe('1')
    expect(secondHeaders['X-Env']).toBe('keep me')
    expect(second.headers.match(/x-langfuse-ingestion-version/gi)).toHaveLength(1)
    expect(() =>
      applyLangfuseOtelPreset(first, { host: 'https://x', publicKey: '', secretKey: 'k' }),
    ).toThrow(/key/)

    const saved = saveLangfuseOtelPreset({
      host: 'https://cloud.langfuse.com',
      publicKey: 'pk-3',
      secretKey: 'sk-3',
    })
    expect(saved.endpoint).toBe('https://cloud.langfuse.com/api/public/otel')
    expect(resolveOtelSettings().headers).toContain('Authorization=')
  })

  it('trace 属性对齐：网关 Key 名称、智能体、served model、缓存/推理 token、错误类型、成本与 traceparent', () => {
    expect(parseW3cTraceparent('00-0123456789ABCDEF0123456789abcdef-0123456789abcdef-01')).toEqual({
      traceId: '0123456789abcdef0123456789abcdef',
      parentSpanId: '0123456789abcdef',
    })
    expect(parseW3cTraceparent('00-00000000000000000000000000000000-0123456789abcdef-01')).toBeNull()
    expect(parseW3cTraceparent('01-0123456789abcdef0123456789abcdef-0123456789abcdef-01')).toBeNull()
    expect(
      inboundTraceparentFromHeaders({
        traceparent: '00-0123456789ABCDEF0123456789abcdef-0123456789abcdef-01',
      }),
    ).toBe('00-0123456789abcdef0123456789abcdef-0123456789abcdef-01')
    expect(inboundTraceparentFromHeaders({ traceparent: 'bad' })).toBeUndefined()
    expect(inboundTraceparentFromHeaders({})).toBeUndefined()
    const payload = buildOtlpTracePayload(
      [
        record({
          agent: 'claude-code',
          gatewayKeyName: '李总的Key',
          servedModel: 'deepseek-v4-served',
          routeId: 42,
          requestedModel: 'deepseek',
          requestedEffort: 'high',
          cacheReadTokens: 100,
          cacheCreationTokens: 20,
          reasoningTokens: 5,
          ttftMs: 88.6,
          firstTextMs: 12.4,
          firstReasoningMs: 30,
          reasoningHidden: true,
          status: 'error',
          httpStatus: 503,
          traceparent: '00-0123456789abcdef0123456789abcdef-abcdef0123456789-01',
          costDetails: { input: 0.03, output: 0.02, total: 0.05 },
        }),
        record({ agent: 'library/demo' }),
      ],
      settings(),
      [1_700_000_000_000, 1_700_000_001_000],
    ) as {
      resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }>
    }
    const spans = payload.resourceSpans[0]!.scopeSpans[0]!.spans
    const attrs = attrMap(spans[0]!['attributes'] as never)
    expect(attrs['gen_ai.provider.name']).toBe('deepseek')
    expect(attrs['gen_ai.response.model']).toBe('deepseek-v4-served')
    expect(attrs['magpie.agent']).toBe('claude-code')
    expect(attrs['gen_ai.agent.name']).toBe('claude-code')
    expect(attrs['magpie.gateway_key.name']).toBe('李总的Key')
    expect(attrs['magpie.route.id']).toBe('42')
    expect(attrs['magpie.requested_model']).toBe('deepseek')
    expect(attrs['magpie.reasoning_effort']).toBe('high')
    expect(attrs['gen_ai.usage.input_tokens']).toBe('132')
    expect(attrs['gen_ai.usage.cache_read.input_tokens']).toBe('100')
    expect(attrs['gen_ai.usage.cache_creation.input_tokens']).toBe('20')
    expect(attrs['gen_ai.usage.reasoning.output_tokens']).toBe('5')
    expect(attrs['magpie.ttft_ms']).toBe('89')
    expect(attrs['magpie.first_text_ms']).toBe('12')
    expect(attrs['magpie.first_reasoning_ms']).toBe('30')
    expect(attrs['magpie.reasoning_hidden']).toBe('1')
    expect(attrs['error.type']).toBe('503')
    expect(attrs['http.response.status_code']).toBe('503')
    expect(JSON.parse(String(attrs['langfuse.observation.cost_details']))).toEqual({
      input: 0.03,
      output: 0.02,
      total: 0.05,
    })
    expect(spans[0]!['traceId']).toBe('0123456789abcdef0123456789abcdef')
    expect(spans[0]!['parentSpanId']).toBe('abcdef0123456789')
    expect(String(spans[0]!['spanId'])).toHaveLength(16)
    const libraryAttrs = attrMap(spans[1]!['attributes'] as never)
    expect(libraryAttrs['magpie.agent']).toBe('library/demo')
    expect(libraryAttrs['gen_ai.agent.name']).toBeUndefined()
    expect(libraryAttrs['langfuse.observation.cost_details']).toBeUndefined()
  })

  it('同 routeId 的多次尝试共享确定性 traceId，span 带 flags=1', () => {
    expect(traceIdForRoute(42)).toMatch(/^[0-9a-f]{32}$/)
    expect(traceIdForRoute(42)).toBe(traceIdForRoute(42))
    const payload = buildOtlpTracePayload(
      [record({ routeId: 777, model: 'm-a' }), record({ routeId: 777, model: 'm-b' }), record({ routeId: 778 })],
      settings(),
    ) as {
      resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }>
    }
    const spans = payload.resourceSpans[0]!.scopeSpans[0]!.spans
    expect(spans[0]!['traceId']).toBe(spans[1]!['traceId'])
    expect(spans[0]!['spanId']).not.toBe(spans[1]!['spanId'])
    expect(spans[2]!['traceId']).not.toBe(spans[0]!['traceId'])
    expect(spans[0]!['flags']).toBe(1)
  })

  it('父请求 span 下按尝试历史生成 generation 子 span 瀑布', () => {
    const payload = buildOtlpTracePayload(
      [
        record({
          routeId: 909,
          model: 'm-final',
          latencyMs: 500,
          attempts: [
            { providerCode: 'p1', accountRef: 'pool-1', model: 'm-a', status: 'failed', httpStatus: 429, latencyMs: 120, waitMs: 0, errorMessage: 'upstream 429' },
            { providerCode: 'p1', accountRef: 'pool-2', model: 'm-a', status: 'skipped', latencyMs: 0, waitMs: 1000 },
            { providerCode: 'p2', accountRef: 'pool-3', model: 'm-final', status: 'success', httpStatus: 200, latencyMs: 200, waitMs: 50 },
          ],
        }),
      ],
      settings(),
    ) as { resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<Record<string, unknown>> }> }> }
    const spans = payload.resourceSpans[0]!.scopeSpans[0]!.spans
    expect(spans).toHaveLength(4)
    const parent = spans[0]!
    expect(parent['name']).toBe('gateway m-final')
    expect(parent['kind']).toBe(2)
    expect(parent['spanId']).not.toBe(spans[1]!['spanId'])
    const attrs = (span: Record<string, unknown>): Record<string, unknown> =>
      Object.fromEntries(
        (span['attributes'] as Array<{ key: string; value: Record<string, unknown> }>).map((a) => [
          a.key,
          a.value['intValue'] ?? a.value['stringValue'] ?? a.value['boolValue'],
        ]),
      )
    expect(attrs(parent)['magpie.attempt.count']).toBe('3')
    expect(spans.slice(1).every((s) => s['parentSpanId'] === parent['spanId'])).toBe(true)
    expect(spans.slice(1).every((s) => s['traceId'] === parent['traceId'])).toBe(true)
    const failedAttrs = attrs(spans[1]!)
    expect(failedAttrs['magpie.attempt.status']).toBe('failed')
    expect(failedAttrs['magpie.attempt.account_ref']).toBe('pool-1')
    expect(failedAttrs['magpie.gateway_key.name']).toBeUndefined()
    expect(failedAttrs['http.response.status_code']).toBe('429')
    expect(failedAttrs['error.type']).toBe('429')
    expect(spans[1]!['status']).toEqual({ code: 2, message: 'upstream 429' })
    expect(attrs(spans[2]!)['error.type']).toBe('skipped')
    expect(attrs(spans[3]!)['magpie.attempt.status']).toBe('success')
    expect(spans[3]!['status']).toEqual({ code: 1 })
  })

  it('SSE 回复抽取可见文本，正文属性保留原文', () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"你"}}]}',
      'data: {"choices":[{"delta":{"content":"好"}}]}',
      'data: [DONE]',
    ].join('\n')
    expect(extractOtelReplyText(sse)).toBe('你好')
    expect(
      extractOtelReplyText('data: {"type":"response.output_text.delta","delta":"A"}'),
    ).toBe('A')
    expect(
      extractOtelReplyText(
        'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"B"}}',
      ),
    ).toBe('B')
    expect(extractOtelReplyText('plain')).toBe('plain')
    const payload = buildOtlpTracePayload(
      [record({ response: sse })],
      settings({ bodies: true, bodiesWhole: false }),
    ) as { resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<{ attributes: never }> }> }> }
    const attrs = attrMap(payload.resourceSpans[0]!.scopeSpans[0]!.spans[0]!['attributes'])
    expect(attrs['langfuse.observation.output']).toBe('你好')
    expect(String(attrs['ihui.response.body'])).toContain('data:')
  })

  it('重试仅限网络错误与 429/502/503/504、支持 Retry-After 与 partialSuccess，设置变更丢弃旧队列', async () => {
    expect(parseRetryAfterMs('2')).toBe(2000)
    expect(parseRetryAfterMs('999')).toBe(60_000)
    expect(parseRetryAfterMs(new Date(1_700_000_010_000).toUTCString(), 1_700_000_000_000)).toBe(10_000)
    expect(parseRetryAfterMs('not-a-date')).toBeNull()
    let calls = 0
    const retryFetch = (async () => {
      calls += 1
      if (calls === 1) return new Response('busy', { status: 503, headers: { 'Retry-After': '0' } })
      return new Response('{"partialSuccess":{"rejectedSpans":2}}', { status: 200 })
    }) as typeof fetch
    const res = await sendRelayOtelBatch([record()], settings(), retryFetch)
    expect(res.tracesStatus).toBe(200)
    expect(calls).toBe(2)
    expect(getRelayOtelStatus().stats.partialRejected).toBe(2)

    saveOtelSettings(settings({ endpoint: 'http://a.example:4318' }))
    captureRelayOtelCall(record())
    saveOtelSettings(settings({ endpoint: 'http://b.example:4318' }))
    let called = false
    const spyFetch = (async () => {
      called = true
      return new Response('{}', { status: 200 })
    }) as typeof fetch
    expect(await flushRelayOtelQueue(spyFetch)).toBeNull()
    expect(called).toBe(false)
    expect(getRelayOtelStatus().stats.dropped).toBe(1)
  })
})
