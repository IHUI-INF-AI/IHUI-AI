// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

export interface RelayOtelCostDetails {
  input: number
  output: number
  total: number
}

/** 单次路由尝试（网关内部一次上游候选/账号尝试）的追踪信息 */
export interface RelayOtelAttempt {
  providerCode?: string
  /** 账号/渠道池标识（只写引用，不写凭据） */
  accountRef?: string
  model?: string
  status: 'success' | 'failed' | 'skipped'
  httpStatus?: number
  latencyMs: number
  /** 进入该次尝试前的排队/退避等待毫秒数 */
  waitMs?: number
  errorMessage?: string
}

export interface RelayOtelCapture {
  apiKeyId?: string
  userId?: string
  /** 调用方智能体标识（如 claude-code/codex），写入 magpie.agent；仅注册内置/插件智能体再写 gen_ai.agent.name */
  agent?: string
  /** 网关 Key 名称（只写名称，不写 Key id/明文），对应 magpie.gateway_key.name */
  gatewayKeyName?: string
  model: string
  /** 实际服务模型（若与请求模型不同） */
  servedModel?: string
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
  /** Langfuse 成本明细（input/output/total，单位随账本币种，由调用方换算） */
  costDetails?: RelayOtelCostDetails
  httpStatus?: number
  traceId?: string
  /** 入站 W3C traceparent（version 00），用于把网关 span 接到调用方 trace */
  traceparent?: string
  callType?: string
  cacheReadTokens?: number
  cacheCreationTokens?: number
  reasoningTokens?: number
  ttftMs?: number
  /** 首个可见文本 / 首个推理 token 的毫秒耗时，以及推理是否被上游隐藏 */
  firstTextMs?: number
  firstReasoningMs?: number
  reasoningHidden?: boolean
  /** 路由 ID（同一次用户请求的多次尝试共享） */
  routeId?: number
  /** 改写前客户端请求模型 / 原始推理强度 */
  requestedModel?: string
  requestedEffort?: string
  /** 路由尝试历史（父请求 span 下的子 generation span） */
  attempts?: RelayOtelAttempt[]
  metadata?: Record<string, unknown>
  /** 本地 Agent 会话 trace：导出确定性 spanId 与会话归属属性（第 235 批）。 */
  sessionTrace?: boolean
  /** 确定性 16 位十六进制 spanId；仅 sessionTrace 下生效，非法值回落随机生成。 */
  spanId?: string
  /** 显式父 spanId；仅 sessionTrace 下生效，须与 spanId 不同。 */
  parentSpanId?: string
  /** Langfuse trace 名称；sessionTrace 下写入 langfuse.trace.name。 */
  traceName?: string
  /** 计时来源：recorded=真实起止时间，inferred=由记录时间推断。 */
  timingSource?: 'recorded' | 'inferred'
}

interface RelayOtelExportStats {
  sent: number
  failed: number
  dropped: number
  partialRejected: number
  lastFlushAt: string | null
  lastError: string | null
}

interface RelayOtelSendResult {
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
let queuedSettingsKey: string | null = null
let flushTimer: NodeJS.Timeout | null = null
let stats: RelayOtelExportStats = {
  sent: 0,
  failed: 0,
  dropped: 0,
  partialRejected: 0,
  lastFlushAt: null,
  lastError: null,
}

function otelSettingsKey(settings: RelayOtelSettings): string {
  return JSON.stringify([settings.endpoint, settings.headers, settings.metrics])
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

function otelConfigPath(): string {
  if (process.env['RELAY_OTEL_CONFIG']) return process.env['RELAY_OTEL_CONFIG']
  return join(homedir(), '.ihui-relay', 'observability.json')
}

const OTEL_HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const OTEL_RESERVED_HEADERS = new Set(['content-type', 'content-length', 'host'])

function decodeOtelHeaderValue(raw: string): string {
  // 与解析端一致：空格/逗号等通过百分号编码传入；坏转义拒绝整个设置值。
  const trimmed = raw.trim()
  try {
    return decodeURIComponent(trimmed)
  } catch {
    throw new Error('OTLP 请求头包含非法的百分号编码')
  }
}

/** 严格校验 OTLP endpoint：http(s) 基础地址，不带凭据、查询串或片段。 */
function validateOtelEndpoint(endpoint: string): void {
  if (!endpoint) return
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    throw new Error('OTLP endpoint 必须是 http:// 或 https:// 开头的合法地址')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('OTLP endpoint 必须以 http:// 或 https:// 开头')
  }
  if (!url.hostname) throw new Error('OTLP endpoint 缺少主机名')
  if (url.username || url.password) throw new Error('OTLP endpoint 不得包含凭据')
  if (url.search) throw new Error('OTLP endpoint 不得包含查询串')
  if (url.hash) throw new Error('OTLP endpoint 不得包含片段')
}

/** 严格校验逗号分隔的 name=value 请求头串（保存/环境变量入口用）；解析时保持容错。 */
function validateOtelHeaderString(raw: string): void {
  if (!raw.trim()) return
  for (const part of raw.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) throw new Error('OTLP 请求头含空条目')
    const eq = trimmed.indexOf('=')
    if (eq <= 0) throw new Error('OTLP 请求头必须是逗号分隔的 name=value')
    const name = trimmed.slice(0, eq).trim()
    if (!OTEL_HEADER_NAME_RE.test(name)) throw new Error(`OTLP 请求头名称非法：${name.slice(0, 40)}`)
    if (OTEL_RESERVED_HEADERS.has(name.toLowerCase())) {
      throw new Error(`OTLP 请求头不得覆盖保留头：${name}`)
    }
    const value = decodeOtelHeaderValue(trimmed.slice(eq + 1))
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i)
      if ((code < 32 && code !== 9) || code === 127) {
        throw new Error(`OTLP 请求头 ${name} 的值包含控制字符`)
      }
    }
  }
}

export function normalizeOtelSettings(raw: unknown): RelayOtelSettings {
  const base = envDefaults()
  const input =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const boolOf = (key: keyof RelayOtelSettings, fallback: boolean): boolean =>
    typeof input[key] === 'boolean' ? (input[key] as boolean) : fallback
  const endpoint = typeof input['endpoint'] === 'string' ? input['endpoint'].trim() : base.endpoint
  validateOtelEndpoint(endpoint)
  const headers = typeof input['headers'] === 'string' ? input['headers'].trim() : base.headers
  validateOtelHeaderString(headers)
  const enabled = boolOf('enabled', base.enabled)
  if (enabled && !endpoint) throw new Error('启用 OTLP 导出时必须填写 OTLP endpoint')
  return {
    enabled,
    endpoint,
    headers,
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

interface LangfuseOtelPresetInput {
  host: string
  publicKey: string
  secretKey: string
}

interface OtelHeaderEntry {
  name: string
  value: string
}

function forgivingHeaderEntries(raw: string): OtelHeaderEntry[] {
  const out: OtelHeaderEntry[] = []
  for (const part of raw.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const name = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    try {
      value = decodeURIComponent(value)
    } catch {
      // 容错读取旧设置：保留原值，交给严格校验在保存时拒绝
    }
    if (name) out.push({ name, value })
  }
  return out
}

function serializeHeaderEntries(entries: OtelHeaderEntry[]): string {
  return entries.map((e) => `${e.name}=${encodeURIComponent(e.value)}`).join(',')
}

/**
 * 按 Magpie 的 Langfuse 一键预设生成 OTLP 设置（纯函数，不落盘）：
 * - endpoint 规范为 `<host>/api/public/otel`，Authorization 写入 Basic(base64(public:secret))；
 * - 首次设置（原 endpoint 不是 Langfuse）补 `x-langfuse-ingestion-version: 4`、关闭指标并开启导出；
 * - 已有 Langfuse 配置上改 Key/主机时保留其它请求头与指标/导出选择；切自其它 collector 时保留其留下的其它头；
 * - 任何时刻不落盘打印 secret。
 */
export function applyLangfuseOtelPreset(
  currentRaw: unknown,
  input: LangfuseOtelPresetInput,
): RelayOtelSettings {
  const current = normalizeOtelSettings(currentRaw ?? {})
  const publicKey = String(input.publicKey ?? '').trim()
  const secretKey = String(input.secretKey ?? '').trim()
  if (!publicKey || !secretKey) throw new Error('Langfuse public key 与 secret key 都必须填写')
  const rawHost = String(input.host ?? '').trim()
  if (!rawHost) throw new Error('请填写 Langfuse host（例如 https://cloud.langfuse.com）')
  const host = rawHost.replace(/\/+$/, '').replace(/\/api\/public\/otel$/i, '')
  validateOtelEndpoint(host)
  if (!/^https?:\/\//i.test(host)) throw new Error('Langfuse host 必须以 http:// 或 https:// 开头')
  const endpoint = `${host}/api/public/otel`
  const wasLangfuse = /\/api\/public\/otel\/?$/i.test(current.endpoint)
  const existing = forgivingHeaderEntries(current.headers)
  const auth = `Basic ${Buffer.from(`${publicKey}:${secretKey}`, 'utf8').toString('base64')}`
  const others = existing.filter((e) => {
    const lower = e.name.toLowerCase()
    if (lower === 'authorization') return false
    if (!wasLangfuse && lower === 'x-langfuse-ingestion-version') return false
    return true
  })
  if (!wasLangfuse && !others.some((e) => e.name.toLowerCase() === 'x-langfuse-ingestion-version')) {
    others.push({ name: 'x-langfuse-ingestion-version', value: '4' })
  }
  const headers = serializeHeaderEntries([{ name: 'Authorization', value: auth }, ...others])
  return normalizeOtelSettings({
    ...current,
    enabled: true,
    endpoint,
    headers,
    metrics: wasLangfuse ? current.metrics : false,
  })
}

export function saveLangfuseOtelPreset(input: LangfuseOtelPresetInput): RelayOtelSettings {
  const next = applyLangfuseOtelPreset(resolveOtelSettings(), input)
  return saveOtelSettings(next)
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

function decodeResourcePart(raw: string): string {
  const trimmed = raw.trim()
  try {
    // decodeURIComponent 保留 '+'（非表单编码），坏转义/非 UTF-8 会抛错，与 OTel SDK 规范一致。
    return decodeURIComponent(trimmed)
  } catch {
    throw new Error('bad percent escape or invalid UTF-8')
  }
}

/**
 * 按 OpenTelemetry 规范解析 OTEL_RESOURCE_ATTRIBUTES：逗号分隔 key=value，键值 trim 后百分号解码，
 * 重复键后者覆盖；任何非法条目（缺 '='、空键、坏转义、非 UTF-8、空条目）都丢弃整个变量值。
 * 错误信息只报位置，绝不回显变量内容。
 */
export function parseOtelResourceAttributes(
  raw: string | undefined,
): { ok: true; values: Record<string, string> } | { ok: false; error: string } {
  const values: Record<string, string> = {}
  if (raw === undefined || raw.trim() === '') return { ok: true, values }
  const parts = raw.split(',')
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i]!
    const eq = entry.indexOf('=')
    if (eq < 0) return { ok: false, error: `entry ${i + 1} has no '='` }
    let key: string
    let value: string
    try {
      key = decodeResourcePart(entry.slice(0, eq))
    } catch {
      return { ok: false, error: `entry ${i + 1} key has bad percent escape or invalid UTF-8` }
    }
    if (!key) return { ok: false, error: `entry ${i + 1} has an empty key` }
    try {
      value = decodeResourcePart(entry.slice(eq + 1))
    } catch {
      return { ok: false, error: `entry ${i + 1} value has bad percent escape or invalid UTF-8` }
    }
    values[key] = value
  }
  return { ok: true, values }
}

/**
 * 导出资源属性：默认 service.name=ihui-relay；并入 OTEL_RESOURCE_ATTRIBUTES；
 * 非空 OTEL_SERVICE_NAME 再覆盖 service.name（空 service.name 当未设置）。
 * 非法 OTEL_RESOURCE_ATTRIBUTES 整串丢弃并回落默认资源，只记录位置不记录内容。
 */
export function resolveOtelResourceAttributes(
  env: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const parsed = parseOtelResourceAttributes(env['OTEL_RESOURCE_ATTRIBUTES'])
  const values: Record<string, string> = parsed.ok ? { ...parsed.values } : {}
  if (!parsed.ok) {
    console.warn(`otel: OTEL_RESOURCE_ATTRIBUTES ignored: ${parsed.error}`)
  }
  if (!values['service.name']) values['service.name'] = 'ihui-relay'
  const serviceName = (env['OTEL_SERVICE_NAME'] ?? '').trim()
  if (serviceName) values['service.name'] = serviceName
  return values
}

function resourceSpansAttributes(): KeyValue[] {
  const attrs = resolveOtelResourceAttributes()
  return Object.keys(attrs)
    .sort()
    .map((k) => kv(k, attrs[k]!))
}

export function parseW3cTraceparent(
  raw: string | undefined,
): { traceId: string; parentSpanId: string } | null {
  if (!raw) return null
  const m = /^00-([0-9a-fA-F]{32})-([0-9a-fA-F]{16})-([0-9a-fA-F]{2})$/.exec(raw.trim())
  if (!m) return null
  const traceId = m[1]!.toLowerCase()
  const parentSpanId = m[2]!.toLowerCase()
  if (/^0+$/.test(traceId) || /^0+$/.test(parentSpanId)) return null
  return { traceId, parentSpanId }
}

/** 从入站 HTTP 请求头取合法 W3C traceparent；非法/缺失返回 undefined（不阻断请求）。 */
export function inboundTraceparentFromHeaders(
  headers: Record<string, unknown> | undefined,
): string | undefined {
  if (!headers) return undefined
  const raw = headers['traceparent']
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string') return undefined
  return parseW3cTraceparent(value) ? value.trim().toLowerCase() : undefined
}

const REGISTERED_OTEL_AGENTS = new Set([
  'claude-code',
  'codex',
  'gemini-cli',
  'qwen-code',
  'opencode',
  'pi',
  'oh-my-pi',
  'cursor',
  'windsurf',
  'cline',
  'roo-code',
  'aider',
  'goose',
  'amp',
])

/** 仅已注册的内置/插件智能体名写标准 gen_ai.agent.name；magpie 路由标签与库名/未知客户端标签不写。 */
function isRegisteredOtelAgentName(agent: string | undefined): boolean {
  const name = (agent ?? '').trim().toLowerCase()
  return !!name && name !== 'magpie' && !name.startsWith('library/') && REGISTERED_OTEL_AGENTS.has(name)
}

function sanitizeTraceId(raw: string | undefined): string {
  const hex = (raw ?? '').replace(/[^a-fA-F0-9]/g, '').toLowerCase()
  if (hex.length === 32) return hex
  if (hex.length === 16) return `0000000000000000${hex}`
  return randomBytes(16).toString('hex')
}

function sanitizeSpanId(raw: string | undefined): string | null {
  const hex = (raw ?? '').trim().toLowerCase()
  if (!/^[a-f0-9]{16}$/.test(hex) || /^0+$/.test(hex)) return null
  return hex
}

const OTEL_TRACE_SALT = randomBytes(8)

/** 同一 routeId 共享同一 traceId（8 字节进程盐 + 8 字节大端 routeId），让多次尝试落入同一瀑布图。 */
export function traceIdForRoute(routeId: number): string {
  const id = Math.max(1, Math.trunc(routeId))
  return OTEL_TRACE_SALT.toString('hex') + BigInt(id).toString(16).padStart(16, '0').slice(-16)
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

function isFailedOtelStatus(record: RelayOtelCapture): boolean {
  return (
    record.status === 'error' ||
    record.status === 'failed' ||
    record.status === 'stream_error' ||
    (typeof record.httpStatus === 'number' && record.httpStatus >= 400)
  )
}

/** 从 SSE 回复里抽取可见文本（Chat delta.content / Responses output_text.delta / Anthropic text_delta）。 */
export function extractOtelReplyText(raw: string): string {
  if (!raw || !raw.includes('data:')) return raw
  const pieces: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) continue
    const payload = trimmed.slice(5).trim()
    if (!payload || payload === '[DONE]') continue
    let obj: unknown
    try {
      obj = JSON.parse(payload)
    } catch {
      continue
    }
    if (!obj || typeof obj !== 'object') continue
    const rec = obj as Record<string, unknown>
    const choices = rec['choices']
    if (Array.isArray(choices) && choices.length > 0) {
      const first = choices[0] as Record<string, unknown> | undefined
      const delta = first?.['delta'] as Record<string, unknown> | undefined
      if (typeof delta?.['content'] === 'string') pieces.push(delta['content'] as string)
    }
    if (rec['type'] === 'response.output_text.delta' && typeof rec['delta'] === 'string') {
      pieces.push(rec['delta'] as string)
    }
    const delta = rec['delta'] as Record<string, unknown> | undefined
    if (
      delta &&
      (rec['type'] === 'content_block_delta' || typeof delta['text'] === 'string') &&
      typeof delta['text'] === 'string'
    ) {
      pieces.push(delta['text'] as string)
    }
  }
  return pieces.length > 0 ? pieces.join('') : raw
}

function spanAttributes(
  record: RelayOtelCapture,
  settings: RelayOtelSettings,
  capturedAt: number,
): KeyValue[] {
  const callType = record.callType || 'chat'
  const cacheRead = record.cacheReadTokens || 0
  const cacheWrite = record.cacheCreationTokens || 0
  const inputTokens = (record.promptTokens || 0) + cacheRead + cacheWrite
  const outputTokens = record.completionTokens || 0
  const attrs: KeyValue[] = [
    kv('gen_ai.system', record.providerCode || 'ihui-relay'),
    kv('gen_ai.provider.name', record.providerCode || 'ihui-relay'),
    kv('gen_ai.operation.name', callType),
    kv('gen_ai.request.model', record.model),
    kv('gen_ai.usage.input_tokens', inputTokens),
    kv('gen_ai.usage.output_tokens', outputTokens),
    kv('gen_ai.usage.total_tokens', record.totalTokens || inputTokens + outputTokens),
    kv('langfuse.observation.type', 'generation'),
    kv('ihui.status', record.status),
    kv('ihui.latency_ms', record.latencyMs || 0),
    kv('ihui.cost_cents', record.costCents ?? 0),
    kv('ihui.mode', record.mode || 'relay'),
    kv('ihui.recorded_at_ms', capturedAt),
  ]
  if (record.servedModel) attrs.push(kv('gen_ai.response.model', record.servedModel))
  if (record.agent) attrs.push(kv('magpie.agent', record.agent))
  if (isRegisteredOtelAgentName(record.agent)) attrs.push(kv('gen_ai.agent.name', record.agent!.trim()))
  if (record.gatewayKeyName) attrs.push(kv('magpie.gateway_key.name', record.gatewayKeyName))
  if (record.routeId !== undefined) attrs.push(kv('magpie.route.id', record.routeId))
  if (record.requestedModel) attrs.push(kv('magpie.requested_model', record.requestedModel))
  if (record.requestedEffort) attrs.push(kv('magpie.reasoning_effort', record.requestedEffort))
  if (record.httpStatus) {
    attrs.push(kv('ihui.http.status_code', record.httpStatus))
    attrs.push(kv('http.response.status_code', record.httpStatus))
  }
  if (isFailedOtelStatus(record)) {
    const errorType =
      typeof record.httpStatus === 'number' && record.httpStatus >= 400
        ? String(record.httpStatus)
        : 'stream_error'
    attrs.push(kv('error.type', errorType))
  }
  if (record.apiKeyId) attrs.push(kv('ihui.api_key_id', record.apiKeyId))
  if (record.userId) attrs.push(kv('ihui.user_id', record.userId))
  if (cacheRead) {
    attrs.push(kv('ihui.cache_read_tokens', cacheRead))
    attrs.push(kv('gen_ai.usage.cache_read.input_tokens', cacheRead))
  }
  if (cacheWrite) {
    attrs.push(kv('ihui.cache_creation_tokens', cacheWrite))
    attrs.push(kv('gen_ai.usage.cache_creation.input_tokens', cacheWrite))
  }
  if (record.reasoningTokens) {
    attrs.push(kv('gen_ai.usage.reasoning.output_tokens', record.reasoningTokens))
  }
  if (typeof record.ttftMs === 'number' && Number.isFinite(record.ttftMs) && record.ttftMs > 0) {
    attrs.push(kv('magpie.ttft_ms', Math.round(record.ttftMs)))
  }
  if (
    typeof record.firstTextMs === 'number' &&
    Number.isFinite(record.firstTextMs) &&
    record.firstTextMs > 0
  ) {
    attrs.push(kv('magpie.first_text_ms', Math.round(record.firstTextMs)))
  }
  if (
    typeof record.firstReasoningMs === 'number' &&
    Number.isFinite(record.firstReasoningMs) &&
    record.firstReasoningMs > 0
  ) {
    attrs.push(kv('magpie.first_reasoning_ms', Math.round(record.firstReasoningMs)))
  }
  if (record.reasoningHidden) attrs.push(kv('magpie.reasoning_hidden', 1))
  if (record.costDetails) {
    const { input, output, total } = record.costDetails
    if ([input, output, total].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      attrs.push(
        kv('langfuse.observation.cost_details', JSON.stringify({ input, output, total })),
      )
    }
  }
  if ((settings.sessions || record.sessionTrace) && record.conversationId) {
    attrs.push(kv('gen_ai.conversation.id', record.conversationId))
  }
  if (record.sessionTrace) {
    if (record.conversationId) attrs.push(kv('langfuse.session.id', record.conversationId))
    attrs.push(
      kv('langfuse.trace.name', record.traceName || `${record.agent || 'agent'} interaction`),
    )
    attrs.push(kv('magpie.timing.source', record.timingSource || 'inferred'))
  }
  if (settings.bodies) {
    const rawInput = stringifyBody(record.prompt)
    const rawOutput = truncateText(stringifyBody(record.response), settings.bodiesWhole)
    const input = truncateText(rawInput, settings.bodiesWhole)
    const output = truncateText(extractOtelReplyText(rawOutput), settings.bodiesWhole)
    if (input) {
      attrs.push(kv('ihui.request.body', input))
      attrs.push(kv('langfuse.observation.input', input))
    }
    if (output) {
      attrs.push(kv('ihui.response.body', rawOutput))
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
  const spans: Record<string, unknown>[] = []
  records.forEach((record, index) => {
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
    const routeTraceId =
      typeof record.routeId === 'number' && Number.isFinite(record.routeId) && record.routeId > 0
        ? traceIdForRoute(record.routeId)
        : null
    const parent = parseW3cTraceparent(record.traceparent)
    const traceId = parent?.traceId ?? routeTraceId ?? sanitizeTraceId(record.traceId)
    const attempts = Array.isArray(record.attempts)
      ? record.attempts.filter((a) => a && typeof a === 'object')
      : []
    if (attempts.length > 0) {
      // 父请求 span：一次用户请求的入口网关段（Magpie 口径 gateway <model>）
      const parentSpanId = randomBytes(8).toString('hex')
      const parentSpan: Record<string, unknown> = {
        traceId,
        spanId: parentSpanId,
        name: `gateway ${record.requestedModel || record.model}`.trim(),
        kind: 2,
        flags: 1,
        startTimeUnixNano: `${BigInt(startMs) * 1_000_000n}`,
        endTimeUnixNano: `${BigInt(endMs) * 1_000_000n}`,
        attributes: [
          ...spanAttributes(record, settings, capturedAt),
          kv('langfuse.observation.type', 'span'),
          kv('magpie.gateway.request', 1),
          kv('magpie.attempt.count', attempts.length),
        ],
        events,
        status: isError ? { code: 2, message: record.errorMessage || 'error' } : { code: 1 },
      }
      if (parent) parentSpan['parentSpanId'] = parent.parentSpanId
      spans.push(parentSpan)
      // 每次路由尝试各自一个 generation 子 span；时间从尝试结束点倒推耗时，等待时间单列属性
      let cursorEndMs = endMs
      const childSpans: Record<string, unknown>[] = []
      for (let i = attempts.length - 1; i >= 0; i -= 1) {
        const attempt = attempts[i]!
        const attemptLatency = Math.max(0, Math.round(Number(attempt.latencyMs) || 0))
        const attemptWait = Math.max(0, Math.round(Number(attempt.waitMs) || 0))
        const attemptEndMs = cursorEndMs
        const attemptStartMs = Math.max(startMs, attemptEndMs - attemptLatency)
        cursorEndMs = Math.max(startMs, attemptStartMs - attemptWait)
        const failed = attempt.status !== 'success'
        const attrs: KeyValue[] = [
          kv('gen_ai.operation.name', record.callType || 'chat'),
          kv('gen_ai.request.model', attempt.model || record.model),
          kv('magpie.agent', record.agent ?? ''),
          kv('magpie.attempt.index', i + 1),
          kv('magpie.attempt.status', attempt.status || 'failed'),
          kv('langfuse.observation.type', 'generation'),
        ]
        if (attempt.providerCode || record.providerCode) {
          attrs.push(kv('gen_ai.provider.name', attempt.providerCode || record.providerCode || ''))
        }
        if (attempt.accountRef) attrs.push(kv('magpie.attempt.account_ref', attempt.accountRef))
        if (attempt.errorMessage) attrs.push(kv('error.message', attempt.errorMessage))
        if (typeof attempt.httpStatus === 'number') {
          attrs.push(kv('http.response.status_code', attempt.httpStatus))
        }
        if (attemptWait > 0) attrs.push(kv('magpie.attempt.wait_ms', attemptWait))
        if (failed) {
          attrs.push(
            kv(
              'error.type',
              typeof attempt.httpStatus === 'number' && attempt.httpStatus >= 400
                ? String(attempt.httpStatus)
                : attempt.status === 'skipped'
                  ? 'skipped'
                  : 'upstream_error',
            ),
          )
        }
        childSpans.unshift({
          traceId,
          spanId: randomBytes(8).toString('hex'),
          parentSpanId,
          name: `attempt ${attempt.model || record.model} ${attempt.status || 'failed'}`.trim(),
          kind: 3,
          flags: 1,
          startTimeUnixNano: `${BigInt(attemptStartMs) * 1_000_000n}`,
          endTimeUnixNano: `${BigInt(attemptEndMs) * 1_000_000n}`,
          attributes: attrs,
          status: failed ? { code: 2, message: attempt.errorMessage || 'attempt failed' } : { code: 1 },
        })
      }
      spans.push(...childSpans)
      return
    }
    const explicitSpanId = record.sessionTrace ? sanitizeSpanId(record.spanId) : null
    const spanId = explicitSpanId ?? randomBytes(8).toString('hex')
    const explicitParentSpanId = record.sessionTrace ? sanitizeSpanId(record.parentSpanId) : null
    const span: Record<string, unknown> = {
      traceId,
      spanId,
      name: `${record.callType || 'chat'} ${record.model}`.trim(),
      kind: 3,
      flags: 1,
      startTimeUnixNano: `${BigInt(startMs) * 1_000_000n}`,
      endTimeUnixNano: `${BigInt(endMs) * 1_000_000n}`,
      attributes: spanAttributes(record, settings, capturedAt),
      events,
      status: isError ? { code: 2, message: record.errorMessage || 'error' } : { code: 1 },
    }
    if (parent) span['parentSpanId'] = parent.parentSpanId
    else if (explicitParentSpanId && explicitParentSpanId !== spanId) {
      span['parentSpanId'] = explicitParentSpanId
    }
    spans.push(span)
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
const SEMCONV_DURATION_BOUNDS = [
  0.01, 0.02, 0.04, 0.08, 0.16, 0.32, 0.64, 1.28, 2.56, 5.12, 10.24, 20.48, 40.96, 81.92,
]
const SEMCONV_TOKEN_BOUNDS = [1, 4, 16, 64, 256, 1024, 4096, 16384, 65536, 262144, 1048576]

function metricBaseAttrs(record: RelayOtelCapture): KeyValue[] {
  const attrs: KeyValue[] = [
    kv('gen_ai.operation.name', record.callType || 'chat'),
    kv('gen_ai.provider.name', record.providerCode || 'ihui-relay'),
    kv('gen_ai.request.model', record.model),
    kv('magpie.agent', record.agent ?? ''),
  ]
  if (record.gatewayKeyName) attrs.push(kv('magpie.gateway_key.name', record.gatewayKeyName))
  if (record.servedModel) attrs.push(kv('gen_ai.response.model', record.servedModel))
  if (isFailedOtelStatus(record)) {
    const errorType =
      typeof record.httpStatus === 'number' && record.httpStatus >= 400
        ? String(record.httpStatus)
        : 'stream_error'
    attrs.push(kv('error.type', errorType))
  }
  return attrs
}

function histogramDataPoint(
  attributes: KeyValue[],
  values: number[],
  bounds: number[],
  startNs: string,
  timeNs: string,
): Record<string, unknown> {
  const bucketCounts = new Array<number>(bounds.length + 1).fill(0)
  let sum = 0
  let min = Number.POSITIVE_INFINITY
  let max = 0
  for (const value of values) {
    sum += value
    min = Math.min(min, value)
    max = Math.max(max, value)
    const idx = bounds.findIndex((bound) => value <= bound)
    const bucketIndex = idx === -1 ? bounds.length : idx
    bucketCounts[bucketIndex] = (bucketCounts[bucketIndex] ?? 0) + 1
  }
  return {
    attributes,
    startTimeUnixNano: startNs,
    timeUnixNano: timeNs,
    count: String(values.length),
    sum,
    bucketCounts: bucketCounts.map((n) => String(n)),
    explicitBounds: bounds,
    min: min === Number.POSITIVE_INFINITY ? 0 : min,
    max,
  }
}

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
      const bucketIndex = idx === -1 ? LATENCY_BOUNDS.length : idx
      bucketCounts[bucketIndex] = (bucketCounts[bucketIndex] ?? 0) + 1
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
  const semGroups = new Map<
    string,
    {
      attrs: KeyValue[]
      latencyMs: number[]
      inputTokens: number[]
      outputTokens: number[]
    }
  >()
  for (const record of records) {
    const attrs = metricBaseAttrs(record)
    const key = JSON.stringify(attrs)
    let group = semGroups.get(key)
    if (!group) {
      group = { attrs, latencyMs: [], inputTokens: [], outputTokens: [] }
      semGroups.set(key, group)
    }
    group.latencyMs.push(Math.max(0, record.latencyMs || 0))
    group.inputTokens.push(
      (record.promptTokens || 0) + (record.cacheReadTokens || 0) + (record.cacheCreationTokens || 0),
    )
    group.outputTokens.push(record.completionTokens || 0)
  }
  const durationPoints: DataPoint[] = []
  const tokenUsagePoints: DataPoint[] = []
  for (const group of semGroups.values()) {
    durationPoints.push(
      histogramDataPoint(
        group.attrs,
        group.latencyMs.map((ms) => ms / 1000),
        SEMCONV_DURATION_BOUNDS,
        startNs,
        timeNs,
      ),
    )
    for (const [kind, values] of [
      ['input', group.inputTokens],
      ['output', group.outputTokens],
    ] as const) {
      tokenUsagePoints.push(
        histogramDataPoint(
          [...group.attrs, kv('gen_ai.token.type', kind)],
          values,
          SEMCONV_TOKEN_BOUNDS,
          startNs,
          timeNs,
        ),
      )
    }
  }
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
    {
      name: 'gen_ai.client.operation.duration',
      unit: 's',
      histogram: {
        aggregationTemporality: 1,
        dataPoints: durationPoints,
      },
    },
    {
      name: 'gen_ai.client.token.usage',
      unit: '{token}',
      histogram: {
        aggregationTemporality: 1,
        dataPoints: tokenUsagePoints,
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

const OTEL_RETRYABLE_STATUS = new Set([429, 502, 503, 504])
const OTEL_MAX_RETRIES = 3
const OTEL_RETRY_CAP_MS = 60_000

function sleepMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 解析 Retry-After（秒数或 HTTP 日期），结果封顶 60 秒；无法解析返回 null。 */
export function parseRetryAfterMs(raw: string | null | undefined, now = Date.now()): number | null {
  const value = (raw ?? '').trim()
  if (!value) return null
  if (/^\d+$/.test(value)) return Math.min(OTEL_RETRY_CAP_MS, Number(value) * 1000)
  const at = Date.parse(value)
  if (Number.isNaN(at)) return null
  return Math.max(0, Math.min(OTEL_RETRY_CAP_MS, at - now))
}

async function postOtlpJson(
  url: string,
  payload: Record<string, unknown>,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<{ status: number; rejected: number }> {
  for (let attempt = 0; attempt <= OTEL_MAX_RETRIES; attempt += 1) {
    let res: Response
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
    } catch (e) {
      if (attempt >= OTEL_MAX_RETRIES) throw e
      await sleepMs(Math.min(5_000, 500 * 2 ** attempt))
      continue
    }
    if (res.ok) {
      let rejected = 0
      try {
        const text = await res.text()
        if (text) {
          const body = JSON.parse(text) as {
            partialSuccess?: { rejectedSpans?: number; rejectedDataPoints?: number }
          }
          rejected =
            Number(body.partialSuccess?.rejectedSpans ?? 0) +
            Number(body.partialSuccess?.rejectedDataPoints ?? 0)
        }
      } catch {
        rejected = 0
      }
      return { status: res.status, rejected: Number.isFinite(rejected) ? rejected : 0 }
    }
    let detail = ''
    try {
      detail = (await res.text()).slice(0, 300)
    } catch {
      detail = ''
    }
    const error = new Error(`OTLP 导出失败：HTTP ${res.status}${detail ? ` ${detail}` : ''}`)
    if (!OTEL_RETRYABLE_STATUS.has(res.status) || attempt >= OTEL_MAX_RETRIES) throw error
    const retryAfter = parseRetryAfterMs(res.headers?.get?.('retry-after') ?? null)
    await sleepMs(retryAfter ?? Math.min(5_000, 500 * 2 ** attempt))
  }
  throw new Error('OTLP 导出失败')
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
  const traces = await postOtlpJson(urls.traces, tracePayload, headers, fetchImpl)
  let metricsStatus: number | null = null
  let rejected = traces.rejected
  if (settings.metrics) {
    const metricsPayload = buildOtlpMetricsPayload(records, capturedAtByIndex)
    const metrics = await postOtlpJson(urls.metrics, metricsPayload, headers, fetchImpl)
    metricsStatus = metrics.status
    rejected += metrics.rejected
  }
  if (rejected > 0) {
    stats.partialRejected += rejected
  }
  return {
    ok: true,
    tracesStatus: traces.status,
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
  const settingsKey = otelSettingsKey(settings)
  if (queue.length > 0 && queuedSettingsKey !== settingsKey) {
    // 目标/凭据/指标开关已变：不把旧队列记录发往新目标。
    stats.dropped += queue.length
    queue = []
  }
  queuedSettingsKey = settingsKey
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
  const queuedKey = queuedSettingsKey
  queuedSettingsKey = null
  if (!settings.enabled || !settings.endpoint) {
    stats.dropped += records.length
    return null
  }
  if (queuedKey !== otelSettingsKey(settings)) {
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
  queuedSettingsKey = null
  stats = { sent: 0, failed: 0, dropped: 0, partialRejected: 0, lastFlushAt: null, lastError: null }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
