// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​‌​​‌​​​‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍​​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌​‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌‌​​‌‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​​‌‌‌​‍​​‌‌​​‌‌‍‍​​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌‌​​‌‌‌​‍‍‌​‌‌​‌‌​⁠
/**
 * Relay 网关 OTLP 导出（对标 Magpie Settings → Observability，2026-12-21）。
 *
 * 与通用应用级 OpenTelemetry 自动插桩（plugins/otel.ts）分工不同：本服务只导出
 * IHUI 网关每次模型调用的业务元数据（模型、厂商、token、耗时、状态、费用），
 * 可选附带请求/响应正文与会话号，兼容 Langfuse / 任意 OTLP HTTP collector。
 * 设置可通过管理 API 热更新（无需重启），也支持 MAGPIE_OTEL_* 环境变量。
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export interface RelayOtelSettings {
  enabled: boolean
  endpoint: string
  headers: string
  metrics: boolean
  sessions: boolean
  bodies: boolean
  bodiesWhole: boolean
}

export interface RelayOtelCapture {
  apiKeyId?: string
  userId?: string
  model: string
  providerCode?: string
  prompt?: string
  response?: string
  promptTokens: number
  completionTokens: number
  totalTokens: number
  latencyMs: number
  status: string
  errorMessage?: string
  conversationId?: string
  mode?: string
  costCents?: number
  httpStatus?: number
  traceId?: string
  callType?: string
  cacheReadTokens?: number
  cacheCreationTokens?: number
  metadata?: Record<string, unknown>
}

export interface RelayOtelExportStats {
  sent: number
  failed: number
  dropped: number
  lastFlushAt: string | null
  lastError: string | null
}

export interface RelayOtelSendResult {
  ok: true
  tracesStatus: number
  metricsStatus: number | null
  traceCount: number
  metricCount: number
}

const QUEUE_LIMIT = 32
const FLUSH_INTERVAL_MS = 5_000
const FETCH_TIMEOUT_MS = 10_000
const BODY_LIMIT_BYTES = 256 * 1024
const WHOLE_BODY_LIMIT_BYTES = 2 * 1024 * 1024

let queue: RelayOtelCapture[] = []
let flushTimer: NodeJS.Timeout | null = null
let stats: RelayOtelExportStats = {
  sent: 0,
  failed: 0,
  dropped: 0,
  lastFlushAt: null,
  lastError: null,
}

function envBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name]
  if (raw === undefined) return fallback
  return raw === '1' || raw.toLowerCase() === 'true' || raw.toLowerCase() === 'on'
}

function envDefaults(): RelayOtelSettings {
  return {
    enabled: envBool('MAGPIE_OTEL_ENABLED', false),
    endpoint: (process.env['MAGPIE_OTEL_ENDPOINT'] ?? '').trim() || 'http://localhost:4318',
    headers: (process.env['MAGPIE_OTEL_HEADERS'] ?? '').trim(),
    metrics: envBool('MAGPIE_OTEL_METRICS', false),
    sessions: envBool('MAGPIE_OTEL_SESSIONS', false),
    bodies: envBool('MAGPIE_OTEL_BODIES', false),
    bodiesWhole: envBool('MAGPIE_OTEL_BODIES_WHOLE', false),
  }
}

export function otelConfigPath(): string {
  if (process.env['RELAY_OTEL_CONFIG']) return process.env['RELAY_OTEL_CONFIG']
  return join(homedir(), '.ihui-relay', 'observability.json')
}

export function normalizeOtelSettings(raw: unknown): RelayOtelSettings {
  const base = envDefaults()
  const input =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const boolOf = (key: keyof RelayOtelSettings, fallback: boolean): boolean =>
    typeof input[key] === 'boolean' ? (input[key] as boolean) : fallback
  const endpoint = typeof input['endpoint'] === 'string' ? input['endpoint'].trim() : base.endpoint
  if (endpoint && !/^https?:\/\//i.test(endpoint)) {
    throw new Error('OTLP endpoint 必须以 http:// 或 https:// 开头')
  }
  return {
    enabled: boolOf('enabled', base.enabled),
    endpoint,
    headers: typeof input['headers'] === 'string' ? input['headers'].trim() : base.headers,
    metrics: boolOf('metrics', base.metrics),
    sessions: boolOf('sessions', base.sessions),
    bodies: boolOf('bodies', base.bodies),
    bodiesWhole: boolOf('bodiesWhole', base.bodiesWhole),
  }
}

export function resolveOtelSettings(env: NodeJS.ProcessEnv = process.env): RelayOtelSettings {
  const savedPath = env['RELAY_OTEL_CONFIG'] || otelConfigPath()
  if (existsSync(savedPath)) {
    try {
      const parsed = JSON.parse(readFileSync(savedPath, 'utf8')) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const base = envDefaults()
        const input = parsed as Record<string, unknown>
        return normalizeOtelSettings({ ...base, ...input })
      }
    } catch {
      // 损坏的设置文件回落环境变量默认值，不阻断网关主链路
    }
  }
  return envDefaults()
}

export function saveOtelSettings(raw: unknown): RelayOtelSettings {
  const next = normalizeOtelSettings(raw)
  const file = otelConfigPath()
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  renameSync(tmp, file)
  return next
}

export function parseOtelHeaders(raw: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of raw.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const name = trimmed.slice(0, eq).trim()
    const rawValue = trimmed.slice(eq + 1).trim()
    let value = rawValue
    try {
      value = decodeURIComponent(rawValue)
    } catch {
      value = rawValue
    }
    if (name) out[name] = value
  }
  return out
}

export function otelEndpointUrls(endpoint: string): { traces: string; metrics: string } {
  const base = endpoint
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/v1\/(traces|metrics)$/i, '')
  return {
    traces: `${base}/v1/traces`,
    metrics: `${base}/v1/metrics`,
  }
}

type AnyValue =
  { stringValue: string } | { intValue: string } | { doubleValue: number } | { boolValue: boolean }

type KeyValue = { key: string; value: AnyValue }

function kv(key: string, value: string | number | boolean): KeyValue {
  if (typeof value === 'boolean') return { key, value: { boolValue: value } }
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { key, value: { intValue: String(value) } }
      : { key, value: { doubleValue: value } }
  }
  return { key, value: { stringValue: value } }
}

function parseResourceAttributes(raw: string | undefined): Record<string, string> {
  const out: Record<string, string> = { 'service.name': 'ihui-relay' }
  if (!raw) return out
  for (const part of raw.split(',')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const k = part.slice(0, eq).trim()
    if (k) out[k] = part.slice(eq + 1).trim()
  }
  return out
}

function resourceSpansAttributes(): KeyValue[] {
  const attrs = parseResourceAttributes(process.env['OTEL_RESOURCE_ATTRIBUTES'])
  return Object.entries(attrs).map(([k, v]) => kv(k, v))
}

function sanitizeTraceId(raw: string | undefined): string {
  const hex = (raw ?? '').replace(/[^a-fA-F0-9]/g, '').toLowerCase()
  if (hex.length === 32) return hex
  if (hex.length === 16) return `0000000000000000${hex}`
  return randomBytes(16).toString('hex')
}

function truncateText(text: string, whole: boolean): string {
  const max = whole ? WHOLE_BODY_LIMIT_BYTES : BODY_LIMIT_BYTES
  if (Buffer.byteLength(text, 'utf8') <= max) return text
  const suffix = '\n…[已截断]'
  const budget = Math.max(0, max - Buffer.byteLength(suffix, 'utf8'))
  return Buffer.from(text, 'utf8').subarray(0, budget).toString('utf8') + suffix
}

function stringifyBody(value: unknown): string {
  if (typeof value === 'string') return value
  if (value === undefined || value === null) return ''
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function spanAttributes(
  record: RelayOtelCapture,
  settings: RelayOtelSettings,
  capturedAt: number,
): KeyValue[] {
  const callType = record.callType || 'chat'
  const attrs: KeyValue[] = [
    kv('gen_ai.system', record.providerCode || 'ihui-relay'),
    kv('gen_ai.operation.name', callType),
    kv('gen_ai.request.model', record.model),
    kv('gen_ai.usage.input_tokens', record.promptTokens || 0),
    kv('gen_ai.usage.output_tokens', record.completionTokens || 0),
    kv('gen_ai.usage.total_tokens', record.totalTokens || 0),
    kv('ihui.status', record.status),
    kv('ihui.latency_ms', record.latencyMs || 0),
    kv('ihui.cost_cents', record.costCents ?? 0),
    kv('ihui.mode', record.mode || 'relay'),
    kv('ihui.recorded_at_ms', capturedAt),
  ]
  if (record.httpStatus) attrs.push(kv('ihui.http.status_code', record.httpStatus))
  if (record.apiKeyId) attrs.push(kv('ihui.api_key_id', record.apiKeyId))
  if (record.userId) attrs.push(kv('ihui.user_id', record.userId))
  if (record.cacheReadTokens) attrs.push(kv('ihui.cache_read_tokens', record.cacheReadTokens))
  if (record.cacheCreationTokens)
    attrs.push(kv('ihui.cache_creation_tokens', record.cacheCreationTokens))
  if (settings.sessions && record.conversationId) {
    attrs.push(kv('gen_ai.conversation.id', record.conversationId))
  }
  if (settings.bodies) {
    const input = truncateText(stringifyBody(record.prompt), settings.bodiesWhole)
    const output = truncateText(stringifyBody(record.response), settings.bodiesWhole)
    attrs.push(kv('langfuse.observation.type', 'generation'))
    if (input) {
      attrs.push(kv('ihui.request.body', input))
      attrs.push(kv('langfuse.observation.input', input))
    }
    if (output) {
      attrs.push(kv('ihui.response.body', output))
      attrs.push(kv('langfuse.observation.output', output))
    }
  }
  return attrs
}

export function buildOtlpTracePayload(
  records: RelayOtelCapture[],
  settings: RelayOtelSettings,
  capturedAtByIndex?: number[],
): Record<string, unknown> {
  const now = Date.now()
  const spans = records.map((record, index) => {
    const capturedAt = capturedAtByIndex?.[index] ?? now
    const endMs = capturedAt
    const latencyMs = Math.max(0, Math.round(record.latencyMs || 0))
    const startMs = Math.max(0, endMs - latencyMs)
    const isError = record.status === 'error'
    const events = isError
      ? [
          {
            timeUnixNano: `${BigInt(endMs) * 1_000_000n}`,
            name: 'exception',
            attributes: [
              kv('exception.type', 'error'),
              kv('exception.message', truncateText(record.errorMessage || '调用失败', false)),
            ],
          },
        ]
      : []
    return {
      traceId: sanitizeTraceId(record.traceId),
      spanId: randomBytes(8).toString('hex'),
      name: `${record.callType || 'chat'} ${record.model}`.trim(),
      kind: 3,
      startTimeUnixNano: `${BigInt(startMs) * 1_000_000n}`,
      endTimeUnixNano: `${BigInt(endMs) * 1_000_000n}`,
      attributes: spanAttributes(record, settings, capturedAt),
      events,
      status: isError ? { code: 2, message: record.errorMessage || 'error' } : { code: 1 },
    }
  })
  return {
    resourceSpans: [
      {
        resource: { attributes: resourceSpansAttributes() },
        scopeSpans: [
          {
            scope: { name: 'ihui.relay', version: '1.0.0' },
            spans,
          },
        ],
      },
    ],
  }
}

const LATENCY_BOUNDS = [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000]

interface MetricBucket {
  calls: number
  tokens: number
  costCents: number
  latencies: number[]
}

export function buildOtlpMetricsPayload(
  records: RelayOtelCapture[],
  capturedAtByIndex?: number[],
): Record<string, unknown> {
  const now = Date.now()
  const buckets = new Map<string, MetricBucket>()
  let earliest = now
  records.forEach((record, index) => {
    const key = [
      record.model,
      record.providerCode || 'ihui-relay',
      record.status,
      record.callType || 'chat',
    ].join('|')
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { calls: 0, tokens: 0, costCents: 0, latencies: [] }
      buckets.set(key, bucket)
    }
    bucket.calls += 1
    bucket.tokens += record.totalTokens || 0
    bucket.costCents += record.costCents ?? 0
    bucket.latencies.push(Math.max(0, record.latencyMs || 0))
    const captured = capturedAtByIndex?.[index] ?? now
    earliest = Math.min(earliest, Math.max(0, captured - Math.round(record.latencyMs || 0)))
  })

  type DataPoint = Record<string, unknown>
  const attrsFor = (key: string): KeyValue[] => {
    const [model, provider, status, callType] = key.split('|')
    return [
      kv('gen_ai.request.model', model || ''),
      kv('gen_ai.system', provider || ''),
      kv('ihui.status', status || ''),
      kv('gen_ai.operation.name', callType || 'chat'),
    ]
  }
  const startNs = `${BigInt(earliest) * 1_000_000n}`
  const timeNs = `${BigInt(now) * 1_000_000n}`
  const callsPoints: DataPoint[] = []
  const tokenPoints: DataPoint[] = []
  const costPoints: DataPoint[] = []
  const latencyPoints: DataPoint[] = []
  for (const [key, bucket] of buckets) {
    const attributes = attrsFor(key)
    callsPoints.push({
      attributes,
      startTimeUnixNano: startNs,
      timeUnixNano: timeNs,
      asInt: String(bucket.calls),
    })
    tokenPoints.push({
      attributes,
      startTimeUnixNano: startNs,
      timeUnixNano: timeNs,
      asInt: String(bucket.tokens),
    })
    costPoints.push({
      attributes,
      startTimeUnixNano: startNs,
      timeUnixNano: timeNs,
      asDouble: bucket.costCents,
    })
    const bucketCounts = new Array<number>(LATENCY_BOUNDS.length + 1).fill(0)
    let sum = 0
    let min = Number.POSITIVE_INFINITY
    let max = 0
    for (const value of bucket.latencies) {
      sum += value
      min = Math.min(min, value)
      max = Math.max(max, value)
      const idx = LATENCY_BOUNDS.findIndex((bound) => value <= bound)
      bucketCounts[idx === -1 ? LATENCY_BOUNDS.length : idx] += 1
    }
    latencyPoints.push({
      attributes,
      startTimeUnixNano: startNs,
      timeUnixNano: timeNs,
      count: String(bucket.latencies.length),
      sum,
      bucketCounts: bucketCounts.map((n) => String(n)),
      explicitBounds: LATENCY_BOUNDS,
      min: min === Number.POSITIVE_INFINITY ? 0 : min,
      max,
    })
  }
  const sumMetric = (name: string, unit: string, points: DataPoint[], int: boolean) => ({
    name,
    unit,
    sum: {
      aggregationTemporality: 1,
      isMonotonic: true,
      dataPoints: int
        ? points
        : points.map((p) => ({ ...p, asDouble: p['asInt'] ?? p['asDouble'] })),
    },
  })
  const metrics: Record<string, unknown>[] = [
    sumMetric('ihui.relay.calls', '{call}', callsPoints, true),
    sumMetric('ihui.relay.tokens', '{token}', tokenPoints, true),
    {
      name: 'ihui.relay.cost_cents',
      unit: '{cent}',
      sum: { aggregationTemporality: 1, isMonotonic: true, dataPoints: costPoints },
    },
    {
      name: 'ihui.relay.latency_ms',
      unit: 'ms',
      histogram: {
        aggregationTemporality: 1,
        dataPoints: latencyPoints,
      },
    },
  ]
  return {
    resourceMetrics: [
      {
        resource: { attributes: resourceSpansAttributes() },
        scopeMetrics: [
          {
            scope: { name: 'ihui.relay', version: '1.0.0' },
            metrics,
          },
        ],
      },
    ],
  }
}

async function postOtlpJson(
  url: string,
  payload: Record<string, unknown>,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<number> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!res.ok) {
    let detail = ''
    try {
      detail = (await res.text()).slice(0, 300)
    } catch {
      detail = ''
    }
    throw new Error(`OTLP 导出失败：HTTP ${res.status}${detail ? ` ${detail}` : ''}`)
  }
  return res.status
}

export async function sendRelayOtelBatch(
  records: RelayOtelCapture[],
  settings: RelayOtelSettings,
  fetchImpl: typeof fetch = fetch,
  capturedAtByIndex?: number[],
): Promise<RelayOtelSendResult> {
  if (!settings.endpoint) throw new Error('OTLP endpoint 未配置')
  if (records.length === 0) {
    return { ok: true, tracesStatus: 0, metricsStatus: null, traceCount: 0, metricCount: 0 }
  }
  const urls = otelEndpointUrls(settings.endpoint)
  const headers = parseOtelHeaders(settings.headers)
  const tracePayload = buildOtlpTracePayload(records, settings, capturedAtByIndex)
  const tracesStatus = await postOtlpJson(urls.traces, tracePayload, headers, fetchImpl)
  let metricsStatus: number | null = null
  if (settings.metrics) {
    const metricsPayload = buildOtlpMetricsPayload(records, capturedAtByIndex)
    metricsStatus = await postOtlpJson(urls.metrics, metricsPayload, headers, fetchImpl)
  }
  return {
    ok: true,
    tracesStatus,
    metricsStatus,
    traceCount: records.length,
    metricCount: settings.metrics ? records.length : 0,
  }
}

function scheduleOtelFlush(): void {
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    void flushRelayOtelQueue().catch(() => {})
  }, FLUSH_INTERVAL_MS)
  flushTimer.unref?.()
}

export function captureRelayOtelCall(input: RelayOtelCapture): void {
  const settings = resolveOtelSettings()
  if (!settings.enabled || !settings.endpoint) return
  if (queue.length >= QUEUE_LIMIT) {
    queue.shift()
    stats.dropped += 1
  }
  queue.push({ ...input })
  scheduleOtelFlush()
}

export async function flushRelayOtelQueue(
  fetchImpl: typeof fetch = fetch,
): Promise<RelayOtelSendResult | null> {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  if (queue.length === 0) return null
  const settings = resolveOtelSettings()
  const records = queue.splice(0, queue.length)
  if (!settings.enabled || !settings.endpoint) {
    stats.dropped += records.length
    return null
  }
  try {
    const result = await sendRelayOtelBatch(records, settings, fetchImpl)
    stats.sent += records.length
    stats.lastFlushAt = new Date().toISOString()
    stats.lastError = null
    return result
  } catch (e) {
    stats.failed += records.length
    stats.lastFlushAt = new Date().toISOString()
    stats.lastError = e instanceof Error ? e.message : String(e)
    return null
  }
}

export async function testRelayOtelExport(
  rawSettings: unknown,
  fetchImpl: typeof fetch = fetch,
): Promise<RelayOtelSendResult> {
  const settings = normalizeOtelSettings(rawSettings)
  if (!settings.endpoint) throw new Error('请先填写 OTLP endpoint（例如 http://localhost:4318）')
  const testRecord: RelayOtelCapture = {
    apiKeyId: 'diagnostic',
    userId: 'diagnostic',
    model: 'ihui-relay-test',
    providerCode: 'ihui',
    prompt: 'IHUI 网关 OTLP 测试请求',
    response: 'IHUI 网关 OTLP 测试响应',
    promptTokens: 7,
    completionTokens: 5,
    totalTokens: 12,
    latencyMs: 12,
    status: 'ok',
    mode: 'relay',
    costCents: 0,
    httpStatus: 200,
    callType: 'chat',
  }
  return sendRelayOtelBatch([testRecord], settings, fetchImpl)
}

export function getRelayOtelStatus(): {
  settings: RelayOtelSettings
  queueLength: number
  stats: RelayOtelExportStats
} {
  return { settings: resolveOtelSettings(), queueLength: queue.length, stats: { ...stats } }
}

export function resetRelayOtelStateForTests(): void {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  queue = []
  stats = { sent: 0, failed: 0, dropped: 0, lastFlushAt: null, lastError: null }
}
