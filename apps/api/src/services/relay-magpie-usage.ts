// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 用量账本接口服务（2026-12-22 第 191 批，对标 `GET /v1/magpie/usage` 与
 * `GET /v1/magpie/usage/requests`）。
 *
 * 数据源为平台既有的 `llm_call_logs` 请求流水（只读，脱敏输出，不含 prompt/response）。
 * - 完整权限 Key：看到调用者名下全部调用；
 * - 受限 Key：`/v1/magpie/usage` 返回 403 `gateway_key_held`，`/usage/requests` 只看自己的行；
 * - 支持 period/day/agent/provider/model/account/callerKey/purpose/failed/retried/q/via/computer 筛选；
 * - 支持 offset/limit 分页（limit 上限 500），以及 cursor=start|now|next_cursor 增量账本；
 * - cursor 绑定过滤条件与 Key，损坏/变更/过期分别返回 400/400/410 的稳定错误码。
 */
import { and, asc, eq, gte, type SQL } from 'drizzle-orm'
import { llmCallLogs } from '@ihui/database'
import { dbRead } from '../db/index.js'
import {
  MagpieGatewayApiError,
  buildLimitPayload,
  getGatewayKeyRow,
  type MagpieGatewayCaller,
} from './relay-magpie-remote-serving.js'
import { loadExtraUsageRows } from './relay-magpie-usage-extras.js'
import {
  readUsageFeed,
  syncUsageFeedTombstones,
  usageFeedFilePath,
  usageFeedToken,
} from './relay-magpie-usage-feed.js'

type JsonRecord = Record<string, unknown>

const USAGE_PERIODS = ['today', '7d', '30d', 'all'] as const
type UsagePeriod = (typeof USAGE_PERIODS)[number]

export const USAGE_CURSOR_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
const USAGE_PAGE_MAX_LIMIT = 500
const USAGE_FETCH_HARD_CAP = 20_000
const CURSOR_VERSION = 1

interface UsageLogLike {
  id: string
  userId?: string | null
  model: string
  providerCode?: string | null
  apiKeyId?: string | null
  promptTokens?: number | null
  completionTokens?: number | null
  totalTokens?: number | null
  cacheReadTokens?: number | null
  cacheCreationTokens?: number | null
  latencyMs?: number | null
  ttftMs?: number | null
  status?: string | null
  httpStatus?: number | null
  costCents?: number | string | null
  callType?: string | null
  conversationId?: string | null
  clientIp?: string | null
  metadata?: unknown
  createdAt: Date | string
}

export interface UsageRow {
  id: string
  time: string
  agent: string
  provider: string
  model: string
  account: string
  callerKey: string
  purpose: string
  failed: boolean
  retried: boolean
  via: string
  computer: string
  in: number
  out: number
  tokens: number
  cache_read: number
  cache_write: number
  cost: number
  ms: number
  ttft_ms: number | null
  status: number | string | null
  origin: 'gateway' | 'session' | 'reported'
  source?: 'reported'
  providerKeyId?: string
  providerKeyName?: string
  tries?: number
  handed_on?: true
  tier_asked?: string
  tier_sent?: string
  tier_served?: string
  upstream_stop?: string
  sent_model?: string
  cache_write_1h?: number
  reasoning?: number
  first_text_ms?: number
  flow_ms?: number
  effort?: string
  req?: string
  served?: string
  err?: string
  usage_unknown?: true
  asked_effort?: string
  upstream_status?: number
  request_type?: 'stream' | 'sync'
  seq: number
  conversationId: string
  original_ids: Record<string, string>
  attempts?: UsageAttempt[]
}

/** 单次候选尝试（脱敏：只保留匿名账号引用、模型、状态、耗时与错误摘要）。 */
interface UsageAttempt {
  provider_code: string
  account_ref?: string
  model?: string
  status: 'success' | 'failed' | 'skipped' | 'unknown'
  http_status?: number
  latency_ms: number
  wait_ms?: number
  error?: string
}

const USAGE_ATTEMPTS_CAP = 50
const USAGE_ATTEMPT_ERROR_CAP = 500
const USAGE_ATTEMPT_STATUSES = new Set(['success', 'failed', 'skipped'])

/** 把调用日志 metadata 的 otel_attempts 归一成稳定尝试数组，丢弃非对象/超量项。 */
export function sanitizeUsageAttempts(value: unknown): UsageAttempt[] {
  if (!Array.isArray(value)) return []
  const out: UsageAttempt[] = []
  for (const item of value.slice(0, USAGE_ATTEMPTS_CAP)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = asRecord(item)
    const rawStatus = metaText(rec, ['status']).toLowerCase()
    const status = USAGE_ATTEMPT_STATUSES.has(rawStatus)
      ? (rawStatus as UsageAttempt['status'])
      : 'unknown'
    const httpRaw = metaNumber(rec, ['http_status', 'httpStatus'])
    const httpStatus =
      httpRaw !== null && Number.isInteger(httpRaw) && httpRaw >= 100 && httpRaw <= 599
        ? httpRaw
        : undefined
    const latency = Math.max(0, metaNumber(rec, ['latency_ms', 'latencyMs']) ?? 0)
    const waitRaw = metaNumber(rec, ['wait_ms', 'waitMs'])
    const wait = waitRaw !== null && waitRaw >= 0 ? waitRaw : undefined
    const provider = metaText(rec, ['provider_code', 'providerCode', 'provider'])
    const account = metaText(rec, ['account_ref', 'accountRef'])
    const model = metaText(rec, ['model'])
    const error = metaText(rec, ['error', 'reason']).slice(0, USAGE_ATTEMPT_ERROR_CAP)
    out.push({
      provider_code: provider,
      ...(account ? { account_ref: account } : {}),
      ...(model ? { model } : {}),
      status,
      ...(httpStatus !== undefined ? { http_status: httpStatus } : {}),
      latency_ms: latency,
      ...(wait !== undefined ? { wait_ms: wait } : {}),
      ...(error ? { error } : {}),
    })
  }
  return out
}

interface UsageFilters {
  agent?: string
  provider?: string
  model?: string
  account?: string
  callerKey?: string
  purpose?: string
  failed?: string
  retried?: string
  q?: string
  via?: string
  computer?: string
  day?: string
}

interface UsageCursorPayload {
  v: number
  f: string
  t: string
  i: string
  at: number
  snap: string
  /** 绑定 feed 的令牌（第 215 批）；旧游标可缺省 */
  k?: string
  /** 已下发到的最后一条删除指令（按 deletedAt + id 排序） */
  dt?: number
  di?: string
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {}
}

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

function metaText(meta: JsonRecord, keys: string[]): string {
  for (const key of keys) {
    const v = meta[key]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

export function parseUsagePeriod(raw: unknown): UsagePeriod {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return (USAGE_PERIODS as readonly string[]).includes(value) ? (value as UsagePeriod) : 'today'
}

export function usagePeriodSince(period: UsagePeriod, now = Date.now()): Date | null {
  if (period === 'all') return null
  if (period === '7d') return new Date(now - 7 * 24 * 60 * 60 * 1000)
  if (period === '30d') return new Date(now - 30 * 24 * 60 * 60 * 1000)
  const d = new Date(now)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

export function usageRowId(logId: string): string {
  return `u_${logId.replace(/[^a-zA-Z0-9]/g, '')}`
}

/** 从元数据取数值（兼容数字与数字字符串），缺省/非法返回 null。 */
function metaNumber(meta: JsonRecord, keys: string[]): number | null {
  for (const key of keys) {
    const v = meta[key]
    if (typeof v === 'number' && Number.isFinite(v)) return v
    if (typeof v === 'string' && v.trim()) {
      const n = Number(v.trim())
      if (Number.isFinite(n)) return n
    }
  }
  return null
}

/** 请求体当时要的推理强度（在路由组/模型档位改写之前），按其 API 原词保留。 */
function metaAskedEffort(meta: JsonRecord): string {
  const direct = metaText(meta, [
    'asked_effort',
    'askedEffort',
    'requested_reasoning_effort',
    'requestedReasoningEffort',
    'reasoning_effort',
  ])
  if (direct) return direct
  for (const nestedKey of ['reasoning', 'output_config', 'outputConfig']) {
    const nested = asRecord(meta[nestedKey])
    const effort = metaText(nested, ['effort', 'level'])
    if (effort) return effort
  }
  const budget = metaNumber(meta, ['thinking_budget', 'thinkingBudget'])
  if (budget !== null && budget > 0) {
    if (budget <= 2048) return 'low'
    if (budget <= 8192) return 'medium'
    return 'high'
  }
  return ''
}

/** 客户端是否要求流式回复：stream / sync，无法判定时留空。 */
function metaRequestType(
  meta: JsonRecord,
  callType: string | null | undefined,
): 'stream' | 'sync' | undefined {
  const direct = metaText(meta, ['request_type', 'requestType', 'stream_mode']).toLowerCase()
  if (direct === 'stream') return 'stream'
  if (direct === 'sync') return 'sync'
  if (meta.stream === true || meta.streaming === true || meta.streamed === true) return 'stream'
  if (meta.stream === false || meta.streaming === false || meta.streamed === false) return 'sync'
  if (typeof meta.stream === 'string') {
    const s = meta.stream.trim().toLowerCase()
    if (s === 'true' || s === 'stream') return 'stream'
    if (s === 'false' || s === 'sync') return 'sync'
  }
  const ct = (callType ?? '').trim().toLowerCase()
  if (ct === 'stream') return 'stream'
  if (ct === 'sync' || ct === 'non-stream' || ct === 'nonstream') return 'sync'
  return undefined
}

/**
 * 从网关请求体提取 Magpie 用量行四附加字段中的请求侧两项（`asked_effort` / `request_type`），
 * 并可附带响应侧结果（`upstream_status` / `usage_unknown`）；只在有值时输出，写进调用日志 metadata。
 */
export function deriveGatewayUsageMetadata(
  bodyRaw: unknown,
  opts: { stream?: boolean; upstreamStatus?: unknown; usageUnknown?: boolean } = {},
): Record<string, unknown> {
  const body = asRecord(bodyRaw)
  const probe: JsonRecord = { ...body }
  const thinking = asRecord(body.thinking)
  if (probe.thinking_budget === undefined && thinking.budget_tokens !== undefined) {
    probe.thinking_budget = thinking.budget_tokens
  }
  if (probe.thinking_budget === undefined && thinking.budgetTokens !== undefined) {
    probe.thinking_budget = thinking.budgetTokens
  }
  const out: Record<string, unknown> = {}
  const asked = metaAskedEffort(probe)
  if (asked) out.asked_effort = asked
  // 请求侧服务档位（Magpie 用量行 tier_asked）：显式 service_tier 优先，其次 Claude fast speed。
  const directTier = metaText(probe, ['service_tier', 'serviceTier'])
  const speedRaw = metaText(probe, ['speed']).toLowerCase()
  const tierAsked = directTier || (speedRaw === 'fast' || speedRaw === 'ultrafast' ? speedRaw : '')
  if (tierAsked) out.tier_asked = tierAsked
  const requestType =
    opts.stream !== undefined
      ? opts.stream
        ? 'stream'
        : 'sync'
      : metaRequestType(probe, undefined)
  if (requestType) out.request_type = requestType
  const up = opts.upstreamStatus
  if (typeof up === 'number' && Number.isInteger(up) && up >= 100 && up <= 599)
    out.upstream_status = up
  if (opts.usageUnknown === true) out.usage_unknown = true
  return out
}

/** 上游凭据归因元数据：只写 Key 池行 id 与保存的名称，绝不写 Key 密文/明文。 */
export function channelProviderKeyMeta(
  channel?: { keyPoolId?: unknown; keyName?: unknown } | null,
): Record<string, string> {
  const out: Record<string, string> = {}
  const id = typeof channel?.keyPoolId === 'string' ? channel.keyPoolId.trim() : ''
  const name = typeof channel?.keyName === 'string' ? channel.keyName.trim() : ''
  if (id) out.provider_key_id = id
  if (name) out.provider_key_name = name
  return out
}

export function mapCallLogToUsageRow(log: UsageLogLike): UsageRow {
  const meta = asRecord(log.metadata)
  const time = log.createdAt instanceof Date ? log.createdAt.toISOString() : String(log.createdAt)
  const statusText = String(log.status ?? 'success').toLowerCase()
  const httpStatus = typeof log.httpStatus === 'number' ? log.httpStatus : null
  const failed =
    statusText !== 'success' && statusText !== 'ok'
      ? true
      : httpStatus !== null && httpStatus >= 400
  const inTokens = num(log.promptTokens)
  const outTokens = num(log.completionTokens)
  const conversationId = (log.conversationId ?? metaText(meta, ['session_id', 'sessionId'])).trim()
  const originalIds: Record<string, string> = { request_id: log.id }
  const metaResponseId = metaText(meta, ['response_id', 'responseId'])
  if (metaResponseId) originalIds.response_id = metaResponseId
  const metaClientResponseId = metaText(meta, ['client_response_id', 'clientResponseId'])
  if (metaClientResponseId) originalIds.client_response_id = metaClientResponseId
  const metaMessageId = metaText(meta, ['message_id', 'messageId'])
  if (metaMessageId) originalIds.message_id = metaMessageId
  const metaNativeSessionId = metaText(meta, ['native_session_id', 'nativeSessionId'])
  if (metaNativeSessionId) originalIds.native_session_id = metaNativeSessionId
  if (conversationId) originalIds.session_id = conversationId
  const usageUnknown =
    meta.usage_unknown === true ||
    meta.usageUnknown === true ||
    meta.no_usage === true ||
    meta.noUsage === true
  const askedEffort = metaAskedEffort(meta)
  const reasoningTokens = metaNumber(meta, ['reasoning_tokens', 'reasoningTokens'])
  const firstTextMs = metaNumber(meta, ['first_text_ms', 'firstTextMs'])
  const flowMs = metaNumber(meta, ['flow_ms', 'flowMs'])
  const servedEffort = metaText(meta, ['effort', 'served_effort', 'servedEffort'])
  const otelAttempts = meta.otel_attempts ?? meta.otelAttempts
  const attempts = sanitizeUsageAttempts(otelAttempts)
  const retried =
    meta.retried === true ||
    meta.retry === true ||
    (Array.isArray(otelAttempts) && otelAttempts.length > 1)
  const rawTries = metaNumber(meta, ['tries', 'attempt_count', 'attemptCount'])
  const tries = Math.max(Array.isArray(otelAttempts) ? otelAttempts.length : 0, rawTries ?? 0)
  const handedOn = meta.handed_on === true || meta.handedOn === true
  const tierAsked = metaText(meta, ['tier_asked', 'tierAsked'])
  const tierSent = metaText(meta, ['tier_sent', 'tierSent'])
  const tierServed = metaText(meta, ['tier_served', 'tierServed'])
  const upstreamStop = metaText(meta, [
    'upstream_stop',
    'upstreamStop',
    'upstream_stop_reason',
    'stop_reason',
    'finish_reason',
  ])
  const sentModelRaw = metaText(meta, ['sent_model', 'sentModel', 'served_model', 'upstream_model'])
  const sentModel = sentModelRaw && sentModelRaw !== (log.model ?? '').trim() ? sentModelRaw : ''
  const providerKeyId = metaText(meta, ['provider_key_id', 'providerKeyId'])
  const providerKeyName = metaText(meta, ['provider_key_name', 'providerKeyName'])
  const upstreamStatusRaw = metaNumber(meta, [
    'upstream_status',
    'upstreamStatus',
    'upstream_http_status',
    'upstreamHttpStatus',
  ])
  const upstreamStatus =
    upstreamStatusRaw !== null &&
    Number.isInteger(upstreamStatusRaw) &&
    upstreamStatusRaw >= 100 &&
    upstreamStatusRaw <= 599
      ? upstreamStatusRaw
      : undefined
  const requestType = metaRequestType(meta, log.callType)
  return {
    id: usageRowId(log.id),
    time,
    agent: metaText(meta, ['agent', 'agentId', 'callerAgent']) || 'unknown',
    provider: (log.providerCode ?? '').trim(),
    model: (log.model ?? '').trim(),
    account: metaText(meta, ['account', 'accountId', 'keyPoolId']) || (log.apiKeyId ?? ''),
    callerKey: log.apiKeyId ?? 'none',
    purpose: metaText(meta, ['purpose']) || (log.callType ?? 'chat'),
    failed,
    retried,
    via: metaText(meta, ['via']),
    computer: metaText(meta, ['computer', 'machine', 'host']),
    in: inTokens,
    out: outTokens,
    tokens: num(log.totalTokens) || inTokens + outTokens,
    cache_read: num(log.cacheReadTokens),
    cache_write: num(log.cacheCreationTokens),
    cost: num(log.costCents),
    ms: num(log.latencyMs),
    ttft_ms: typeof log.ttftMs === 'number' ? log.ttftMs : null,
    status: httpStatus ?? log.status ?? null,
    origin: 'gateway',
    ...(usageUnknown ? { usage_unknown: true as const } : {}),
    ...(askedEffort ? { asked_effort: askedEffort } : {}),
    ...(reasoningTokens !== null && reasoningTokens > 0 ? { reasoning: reasoningTokens } : {}),
    ...(firstTextMs !== null && firstTextMs >= 0 ? { first_text_ms: firstTextMs } : {}),
    ...(flowMs !== null && flowMs > 0 ? { flow_ms: flowMs } : {}),
    ...(servedEffort ? { effort: servedEffort } : {}),
    ...(upstreamStatus !== undefined ? { upstream_status: upstreamStatus } : {}),
    ...(requestType ? { request_type: requestType } : {}),
    ...(providerKeyId ? { providerKeyId } : {}),
    ...(providerKeyName ? { providerKeyName } : {}),
    ...(attempts.length > 0 ? { attempts } : {}),
    ...(tries > 1 ? { tries } : {}),
    ...(handedOn ? { handed_on: true as const } : {}),
    ...(tierAsked ? { tier_asked: tierAsked } : {}),
    ...(tierSent ? { tier_sent: tierSent } : {}),
    ...(tierServed ? { tier_served: tierServed } : {}),
    ...(upstreamStop ? { upstream_stop: upstreamStop } : {}),
    ...(sentModel ? { sent_model: sentModel } : {}),
    seq: 1,
    conversationId,
    original_ids: originalIds,
  }
}

function truthyFlag(raw: string | undefined): boolean | null {
  if (raw === undefined || raw === '') return null
  const v = raw.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(v)) return true
  if (['0', 'false', 'no', 'off'].includes(v)) return false
  return null
}

export function filterUsageRows(rows: UsageRow[], filters: UsageFilters): UsageRow[] {
  const failed = truthyFlag(filters.failed)
  const retried = truthyFlag(filters.retried)
  const q = (filters.q ?? '').trim().toLowerCase()
  const via = (filters.via ?? '').trim().toLowerCase()
  const day = (filters.day ?? '').trim()
  return rows.filter((row) => {
    if (filters.agent && row.agent.toLowerCase() !== filters.agent.toLowerCase()) return false
    if (filters.provider && row.provider.toLowerCase() !== filters.provider.toLowerCase())
      return false
    if (filters.model && row.model.toLowerCase() !== filters.model.toLowerCase()) return false
    if (filters.account && row.account.toLowerCase() !== filters.account.toLowerCase()) return false
    if (filters.callerKey) {
      const want = filters.callerKey.toLowerCase()
      if (want === 'none') {
        if (row.callerKey !== 'none') return false
      } else if (row.callerKey.toLowerCase() !== want) return false
    }
    if (filters.purpose && row.purpose.toLowerCase() !== filters.purpose.toLowerCase()) return false
    if (filters.computer && row.computer.toLowerCase() !== filters.computer.toLowerCase())
      return false
    if (failed !== null && row.failed !== failed) return false
    if (retried !== null && row.retried !== retried) return false
    if (
      via &&
      !row.via
        .toLowerCase()
        .split(',')
        .map((s) => s.trim())
        .includes(via)
    )
      return false
    if (day && !row.time.startsWith(day)) return false
    if (q) {
      const haystack =
        `${row.model} ${row.provider} ${row.agent} ${row.account} ${row.purpose}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

function bucketAdd(
  bucket: Record<string, { requests: number; tokens: number }>,
  key: string,
  tokens: number,
  countRequest = true,
): void {
  const k = key || 'unknown'
  const cur = bucket[k] ?? { requests: 0, tokens: 0 }
  if (countRequest) cur.requests += 1
  cur.tokens += tokens
  bucket[k] = cur
}

/** Magpie 语义：被厂商拒绝/退回的 try 保留独立行（handed_on），计费与 token 计入，但不计为一次请求。 */
function isHandedOnRow(row: UsageRow): boolean {
  return row.handed_on === true
}

export function summarizeUsageRows(rows: UsageRow[]): {
  total: JsonRecord
  by: {
    agent: Record<string, { requests: number; tokens: number }>
    model: Record<string, { requests: number; tokens: number }>
    provider: Record<string, { requests: number; tokens: number }>
    callerKey: Record<string, { requests: number; tokens: number }>
  }
  sessions: JsonRecord[]
  sessionCount: number
} {
  const by = {
    agent: {} as Record<string, { requests: number; tokens: number }>,
    model: {} as Record<string, { requests: number; tokens: number }>,
    provider: {} as Record<string, { requests: number; tokens: number }>,
    callerKey: {} as Record<string, { requests: number; tokens: number }>,
  }
  let inTokens = 0
  let outTokens = 0
  let tokens = 0
  let cacheRead = 0
  let cacheWrite = 0
  let cost = 0
  let failed = 0
  let requests = 0
  const sessionMap = new Map<
    string,
    {
      id: string
      agent: string
      tokens: number
      requests: number
      models: Set<string>
      started: string
      last: string
    }
  >()
  for (const row of rows) {
    const counted = !isHandedOnRow(row)
    if (counted) requests += 1
    inTokens += row.in
    outTokens += row.out
    tokens += row.tokens
    cacheRead += row.cache_read
    cacheWrite += row.cache_write
    cost += row.cost
    if (row.failed && counted) failed += 1
    bucketAdd(by.agent, row.agent, row.tokens, counted)
    bucketAdd(by.model, row.model, row.tokens, counted)
    bucketAdd(by.provider, row.provider, row.tokens, counted)
    bucketAdd(by.callerKey, row.callerKey, row.tokens, counted)
    const sessionId = row.conversationId || row.id
    const existing = sessionMap.get(sessionId)
    if (existing) {
      existing.tokens += row.tokens
      if (counted) existing.requests += 1
      existing.models.add(row.model)
      if (row.time < existing.started) existing.started = row.time
      if (row.time > existing.last) existing.last = row.time
    } else if (counted) {
      sessionMap.set(sessionId, {
        id: sessionId,
        agent: row.agent,
        tokens: row.tokens,
        requests: 1,
        models: new Set([row.model]),
        started: row.time,
        last: row.time,
      })
    }
  }
  const allSessions = [...sessionMap.values()].sort((a, b) => b.tokens - a.tokens)
  return {
    total: {
      requests,
      failed,
      tokens,
      in: inTokens,
      out: outTokens,
      cacheRead,
      cacheWrite,
      cost: Math.round(cost * 1e6) / 1e6,
    },
    by,
    sessions: allSessions.slice(0, 100).map((s) => ({
      id: s.id,
      agent: s.agent,
      tokens: s.tokens,
      requests: s.requests,
      models: [...s.models],
      started: s.started,
      last: s.last,
    })),
    sessionCount: allSessions.length,
  }
}

function usageThroughAndDirect(rows: UsageRow[]): {
  through: { requests: number; tokens: number }
  direct: { requests: number; tokens: number }
  reported: { requests: number; tokens: number }
} {
  let throughRequests = 0
  let throughTokens = 0
  let directRequests = 0
  let directTokens = 0
  let reportedRequests = 0
  let reportedTokens = 0
  for (const row of rows) {
    const counted = !isHandedOnRow(row)
    if (row.origin === 'gateway') {
      if (counted) throughRequests += 1
      throughTokens += row.tokens
    } else {
      if (counted) directRequests += 1
      directTokens += row.tokens
      if (row.origin === 'reported') {
        if (counted) reportedRequests += 1
        reportedTokens += row.tokens
      }
    }
  }
  return {
    through: { requests: throughRequests, tokens: throughTokens },
    direct: { requests: directRequests, tokens: directTokens },
    reported: { requests: reportedRequests, tokens: reportedTokens },
  }
}

export function buildUsageSummary(rows: UsageRow[], period: UsagePeriod): JsonRecord {
  const summary = summarizeUsageRows(rows)
  const split = usageThroughAndDirect(rows)
  return {
    period,
    total: summary.total,
    by: summary.by,
    sessions: summary.sessions,
    sessionCount: summary.sessionCount,
    through: split.through,
    direct: split.direct,
  }
}

function usageFilterFingerprint(filters: UsageFilters): string {
  const keys: (keyof UsageFilters)[] = [
    'agent',
    'provider',
    'model',
    'account',
    'callerKey',
    'purpose',
    'failed',
    'retried',
    'q',
    'via',
    'computer',
  ]
  return keys
    .map((k) => `${k}=${(filters[k] ?? '').trim().toLowerCase()}`)
    .filter((s) => !s.endsWith('='))
    .join('&')
}

export function encodeUsageCursor(payload: UsageCursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
}

export function decodeUsageCursor(raw: string): UsageCursorPayload {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not object')
    }
    const p = parsed as JsonRecord
    if (
      p.v !== CURSOR_VERSION ||
      typeof p.f !== 'string' ||
      typeof p.t !== 'string' ||
      typeof p.i !== 'string' ||
      typeof p.at !== 'number' ||
      typeof p.snap !== 'string' ||
      !Number.isFinite(p.at)
    ) {
      if (p.v !== CURSOR_VERSION) {
        throw new MagpieGatewayApiError('账本游标已重置', 410, 'cursor_reset')
      }
      throw new Error('bad shape')
    }
    return {
      v: p.v,
      f: p.f,
      t: p.t,
      i: p.i,
      at: p.at,
      snap: p.snap,
      ...(typeof p.k === 'string' && p.k ? { k: p.k } : {}),
      ...(typeof p.dt === 'number' && Number.isFinite(p.dt) ? { dt: p.dt } : {}),
      ...(typeof p.di === 'string' && p.di ? { di: p.di } : {}),
    }
  } catch (err) {
    if (err instanceof MagpieGatewayApiError) throw err
    throw new MagpieGatewayApiError('账本游标无效', 400, 'cursor_invalid')
  }
}

interface ResolvedCursor {
  mode: 'start' | 'now' | 'after'
  afterTime?: string
  afterId?: string
  snap: string
  fingerprint: string
  at: number
  /** 当前 feed 的绑定令牌（用于写入下一枚游标） */
  feedToken?: string
  /** 已下发到的最后一条删除指令位置 */
  deletedAfter?: { time: number; id: string }
}

export function resolveUsageCursor(
  rawCursor: string,
  filters: UsageFilters,
  now = Date.now(),
  feedId?: string,
): ResolvedCursor {
  const fingerprint = usageFilterFingerprint(filters)
  const cursor = rawCursor.trim()
  const feedToken = feedId ? usageFeedToken(feedId) : undefined
  const feedFields = feedToken ? { feedToken } : {}
  if (cursor === 'start') {
    return { mode: 'start', snap: new Date(now).toISOString(), fingerprint, at: now, ...feedFields }
  }
  if (cursor === 'now') {
    return { mode: 'now', snap: new Date(now).toISOString(), fingerprint, at: now, ...feedFields }
  }
  const payload = decodeUsageCursor(cursor)
  if (payload.f !== fingerprint) {
    throw new MagpieGatewayApiError(
      '游标过滤条件已变化，请用 cursor=start 重新读取',
      400,
      'cursor_filter_changed',
    )
  }
  if (feedToken && payload.k && payload.k !== feedToken) {
    throw new MagpieGatewayApiError(
      '账本 feed 已重置，请用 cursor=start 重新读取',
      410,
      'cursor_reset',
    )
  }
  if (now - payload.at > USAGE_CURSOR_MAX_AGE_MS) {
    throw new MagpieGatewayApiError('游标已过期，请用 cursor=start 重新读取', 410, 'cursor_expired')
  }
  return {
    mode: 'after',
    afterTime: payload.t,
    afterId: payload.i,
    snap: payload.snap,
    fingerprint,
    at: payload.at,
    ...feedFields,
    ...(payload.dt !== undefined && payload.di
      ? { deletedAfter: { time: payload.dt, id: payload.di } }
      : {}),
  }
}

/** 游标时间早于已被压缩/滑出保留窗口的最大删除时间 → cursor_expired。 */
export function assertUsageCursorFeedWindow(
  cursor: ResolvedCursor,
  prunedBefore: number | null,
): void {
  if (
    cursor.mode === 'after' &&
    typeof prunedBefore === 'number' &&
    Number.isFinite(prunedBefore) &&
    cursor.at < prunedBefore
  ) {
    throw new MagpieGatewayApiError('游标已过期，请用 cursor=start 重新读取', 410, 'cursor_expired')
  }
}

function compareUsageKey(a: { time: string; id: string }, b: { time: string; id: string }): number {
  return a.time.localeCompare(b.time) || a.id.localeCompare(b.id)
}

export interface UsageRequestQuery extends UsageFilters {
  period?: string
  limit?: string
  offset?: string
  cursor?: string
}

const USAGE_REQUEST_QUERY_KEYS = [
  'period',
  'day',
  'agent',
  'provider',
  'model',
  'account',
  'callerKey',
  'purpose',
  'failed',
  'retried',
  'q',
  'via',
  'computer',
  'limit',
  'offset',
  'cursor',
] as const

/** 管理端与用户自助端共用的请求查询解析（只接收白名单字段）。 */
export function parseUsageRequestQuery(raw: unknown): UsageRequestQuery {
  const q = (raw ?? {}) as Record<string, unknown>
  const out: Record<string, string> = {}
  for (const key of USAGE_REQUEST_QUERY_KEYS) {
    const v = q[key]
    if (typeof v === 'string' && v.trim()) out[key] = v.trim()
  }
  return out as UsageRequestQuery
}

interface UsageRequestsPage {
  rows: UsageRow[]
  deleted: { id: string; seq: number }[]
  next_cursor?: string
  has_more?: boolean
  total: number
  by: ReturnType<typeof summarizeUsageRows>['by']
  through: JsonRecord
  direct: JsonRecord
  reported: JsonRecord
  limit: number
  offset: number
}

async function callerHeld(caller: MagpieGatewayCaller): Promise<boolean> {
  const row = await getGatewayKeyRow(caller.id)
  if (!row) return true
  const payload = buildLimitPayload(row, [])
  return payload.full !== true
}

async function loadCallerLogs(
  caller: MagpieGatewayCaller,
  held: boolean,
  since: Date | null,
  maxRows = USAGE_FETCH_HARD_CAP,
): Promise<UsageRow[]> {
  const conds: SQL[] = [eq(llmCallLogs.userId, caller.userId)]
  if (held) conds.push(eq(llmCallLogs.apiKeyId, caller.id))
  if (since) conds.push(gte(llmCallLogs.createdAt, since))
  const rows = await dbRead
    .select({
      id: llmCallLogs.id,
      model: llmCallLogs.model,
      providerCode: llmCallLogs.providerCode,
      apiKeyId: llmCallLogs.apiKeyId,
      promptTokens: llmCallLogs.promptTokens,
      completionTokens: llmCallLogs.completionTokens,
      totalTokens: llmCallLogs.totalTokens,
      cacheReadTokens: llmCallLogs.cacheReadTokens,
      cacheCreationTokens: llmCallLogs.cacheCreationTokens,
      latencyMs: llmCallLogs.latencyMs,
      ttftMs: llmCallLogs.ttftMs,
      status: llmCallLogs.status,
      httpStatus: llmCallLogs.httpStatus,
      costCents: llmCallLogs.costCents,
      callType: llmCallLogs.callType,
      conversationId: llmCallLogs.conversationId,
      metadata: llmCallLogs.metadata,
      createdAt: llmCallLogs.createdAt,
    })
    .from(llmCallLogs)
    .where(and(...conds))
    .orderBy(asc(llmCallLogs.createdAt), asc(llmCallLogs.id))
    .limit(maxRows)
  return rows.map((r) => mapCallLogToUsageRow(r as UsageLogLike))
}

/**
 * 账本去重：Agent 会话文件里的 `session` 行若已被网关实际服务（网关行以另一个 id 在
 * 账本中），从当前行里移除并产出 `{id, seq}` 删除指令，避免客户端重复记账。
 * 只按强请求级原始 id（request/response/client_response/message）匹配，
 * 不使用 session_id / native_session_id（会话级 id 会误删同会话其它独立调用）。
 */
export function dedupeServedSessionRows(rows: UsageRow[]): {
  rows: UsageRow[]
  deleted: { id: string; seq: number }[]
  shadowRows: UsageRow[]
} {
  const strongKeys = ['request_id', 'response_id', 'client_response_id', 'message_id'] as const
  const served = new Set<string>()
  for (const row of rows) {
    if (row.origin !== 'gateway') continue
    for (const key of strongKeys) {
      const value = row.original_ids[key]
      if (value) served.add(`${key}:${value}`)
    }
  }
  const kept: UsageRow[] = []
  const shadowRows: UsageRow[] = []
  for (const row of rows) {
    const isShadow =
      row.origin === 'session' &&
      strongKeys.some((key) => {
        const value = row.original_ids[key]
        return !!value && served.has(`${key}:${value}`)
      })
    if (isShadow) shadowRows.push(row)
    else kept.push(row)
  }
  return {
    rows: kept,
    shadowRows,
    deleted: shadowRows.map((row) => ({ id: row.id, seq: row.seq })),
  }
}

async function loadAllCallerUsageRows(
  caller: MagpieGatewayCaller,
  held: boolean,
  since: Date | null,
  options: { requireOwnedExtras?: boolean } = {},
): Promise<UsageRow[]> {
  const [gatewayRows, extraRows] = await Promise.all([
    loadCallerLogs(caller, held, since),
    loadExtraUsageRows(caller, held, since, process.env, {
      requireOwner: options.requireOwnedExtras === true,
    }),
  ])
  return [...gatewayRows, ...extraRows].sort(compareUsageKey)
}

export async function getMagpieUsageSummaryForCaller(
  caller: MagpieGatewayCaller,
  opts: { period?: unknown; now?: number; fullAccess?: boolean } = {},
): Promise<JsonRecord> {
  const held = opts.fullAccess === true ? false : await callerHeld(caller)
  if (held) {
    throw new MagpieGatewayApiError(
      '该网关 Key 受限，无法读取网关整体用量',
      403,
      'gateway_key_held',
    )
  }
  const now = opts.now ?? Date.now()
  const period = parseUsagePeriod(opts.period)
  const since = usagePeriodSince(period, now)
  // 参考文档明确：`/v1/magpie/usage` 只统计经过网关的调用，不含 Agent 会话文件
  // 直读与 reported 行；会话/上报行只在 `/v1/magpie/usage/requests` 账本与拆分里出现。
  const rows = await loadCallerLogs(caller, false, since)
  return buildUsageSummary(rows, period)
}

function toFilters(q: UsageRequestQuery): UsageFilters {
  const pick = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  return {
    agent: pick(q.agent),
    provider: pick(q.provider),
    model: pick(q.model),
    account: pick(q.account),
    callerKey: pick(q.callerKey),
    purpose: pick(q.purpose),
    failed: pick(q.failed),
    retried: pick(q.retried),
    q: pick(q.q),
    via: pick(q.via),
    computer: pick(q.computer),
    day: pick(q.day),
  }
}

function clampLimit(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return 100
  return Math.min(USAGE_PAGE_MAX_LIMIT, Math.floor(n))
}

function clampOffset(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.floor(n)
}

export function buildAdminUsageCaller(userId: string): MagpieGatewayCaller {
  return {
    id: `admin-ui:${userId}`,
    userId,
    key: '',
    permissions: ['magpie:admin:local'],
  }
}

/** 用户自助端复用同一调用者构造，仅作语义别名。 */
export const buildUserUsageCaller = buildAdminUsageCaller

export async function getMagpieUsageRequestsForCaller(
  caller: MagpieGatewayCaller,
  query: UsageRequestQuery = {},
  now = Date.now(),
  opts: { fullAccess?: boolean; requireOwnedExtras?: boolean } = {},
): Promise<UsageRequestsPage> {
  const held = opts.fullAccess === true ? false : await callerHeld(caller)
  const filters = toFilters(query)
  const rawCursor = typeof query.cursor === 'string' ? query.cursor.trim() : ''
  const feedPath = usageFeedFilePath()
  const feedBefore = await readUsageFeed(feedPath, now).catch(() => null)
  const cursor = rawCursor ? resolveUsageCursor(rawCursor, filters, now, feedBefore?.feedId) : null
  if (cursor) assertUsageCursorFeedWindow(cursor, feedBefore?.prunedBefore ?? null)
  // 游标增量模式不按 period/day 截断（迟到的旧时间记录也要下发），过滤条件仍生效。
  const period = parseUsagePeriod(query.period)
  const since = cursor ? null : usagePeriodSince(period, now)
  const loadedRows = await loadAllCallerUsageRows(caller, held, since, {
    requireOwnedExtras: opts.requireOwnedExtras === true,
  })
  const ledger = dedupeServedSessionRows(loadedRows)
  const allRows = ledger.rows
  const feedState = await syncUsageFeedTombstones(
    feedPath,
    ledger.shadowRows.map((r) => ({ id: r.id, seq: r.seq })),
    now,
  ).catch(() => ({
    ...(feedBefore ?? { feedId: '', tombstones: [], expiredCount: 0, oldestDeletedAt: null }),
  }))
  let cursorDeletedLast: { time: number; id: string } | undefined
  const cursorDeleted = (() => {
    if (!cursor || cursor.mode === 'start' || cursor.mode === 'now') return []
    const after = cursor.deletedAfter
    const delivered = feedState.tombstones.filter((t) =>
      after
        ? t.deletedAt > after.time || (t.deletedAt === after.time && t.id > after.id)
        : t.deletedAt > cursor.at,
    )
    const last = delivered[delivered.length - 1]
    if (last) cursorDeletedLast = { time: last.deletedAt, id: last.id }
    return delivered.map((t) => ({ id: t.id, seq: t.seq }))
  })()
  const scoped = cursor
    ? filterUsageRows(allRows, { ...filters, day: undefined })
    : filterUsageRows(allRows, filters)
  const limit = clampLimit(query.limit)
  const offset = clampOffset(query.offset)

  if (cursor) {
    let after: UsageRow[]
    if (cursor.mode === 'now') {
      after = []
    } else if (cursor.mode === 'start') {
      after = scoped.filter((r) => r.time <= cursor.snap)
    } else {
      const key = { time: cursor.afterTime ?? '', id: cursor.afterId ?? '' }
      after = scoped.filter((r) => compareUsageKey(r, key) > 0 && r.time <= cursor.snap)
    }
    const pageRows = after.slice(0, limit)
    const hasMore = after.length > pageRows.length
    const last = pageRows[pageRows.length - 1]
    const nextPayload: UsageCursorPayload = {
      v: CURSOR_VERSION,
      f: cursor.fingerprint,
      t: last ? last.time : (cursor.afterTime ?? ''),
      i: last ? last.id : (cursor.afterId ?? ''),
      at: cursor.at,
      snap: cursor.snap,
      ...(cursor.feedToken ? { k: cursor.feedToken } : {}),
      ...(cursorDeletedLast
        ? { dt: cursorDeletedLast.time, di: cursorDeletedLast.id }
        : cursor.deletedAfter
          ? { dt: cursor.deletedAfter.time, di: cursor.deletedAfter.id }
          : {}),
    }
    const summary = summarizeUsageRows(pageRows)
    const split = usageThroughAndDirect(scoped)
    return {
      rows: pageRows,
      deleted: cursorDeleted,
      next_cursor: encodeUsageCursor(nextPayload),
      has_more: hasMore,
      total: scoped.length,
      by: summary.by,
      through: split.through,
      direct: split.direct,
      reported: split.reported,
      limit,
      offset: 0,
    }
  }

  const split = usageThroughAndDirect(scoped)
  const pageRows = scoped.slice(offset, offset + limit)
  const pageSummary = summarizeUsageRows(pageRows)
  return {
    rows: pageRows,
    deleted: feedState.tombstones.map((t) => ({ id: t.id, seq: t.seq })),
    total: scoped.length,
    by: pageSummary.by,
    through: split.through,
    direct: split.direct,
    reported: split.reported,
    limit,
    offset,
  }
}

export function usageSseFrame(
  event: 'rows' | 'heartbeat' | 'reset',
  data: unknown,
  id?: string,
): string {
  const lines: string[] = [`event: ${event}`]
  if (id) lines.push(`id: ${id}`)
  lines.push(`data: ${JSON.stringify(data)}`)
  return `${lines.join('\n')}\n\n`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
