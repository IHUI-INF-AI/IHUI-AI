// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 大模型配置运行遥测 v2(2026-11-27 深化版)。
 *
 * v1 只给配置级 1h 快照。v2 补上管理面真正需要的维度:
 * - 时间窗可切换 1h / 24h / 7d,长尾模型不再因为 1h 样本不足永远不可评级;
 * - 配置级 + 模型级双层聚合,可展开看出是哪个模型在拖后腿;
 * - TTFT 与完成 P95 分开,避免长输出模型被生成耗时误伤;
 * - 错误分类(鉴权/限流/5xx/超时/客户端/其他)与 retryable 计数;
 * - cost_cents 聚合与成本覆盖率,缺价不冒充 0;
 * - 10 秒进程内缓存,避免多个管理员同时打开时反复扫 llm_call_logs。
 */
import { toFiniteNumberOrNull as toNullableNumber } from '@ihui/shared/utils/number-guard'
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels, llmCallLogs } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { toSafeCount } from '../utils/safe-count.js'
import { redactCredentialText } from '../utils/redact-credential-text.js'
import { gradeRuntime, perSecond, ratio, type RuntimeGrade } from './ai-model-telemetry.js'
import { toIso } from '../utils/iso-date.js'
import {
  externalLlmCallCondition,
  internalTestProbeCallCondition,
} from './external-business-scope.js'
import type { LiveProfitRange } from './model-pricing-admin.js'

type TelemetryWindow = '1h' | '24h' | '7d'

const TELEMETRY_WINDOWS: Record<
  TelemetryWindow,
  { minutes: number; bucketSeconds: number; label: string }
> = {
  '1h': { minutes: 60, bucketSeconds: 60, label: '1h' },
  '24h': { minutes: 1_440, bucketSeconds: 300, label: '24h' },
  '7d': { minutes: 10_080, bucketSeconds: 3_600, label: '7d' },
}

const TELEMETRY_REALTIME_MINUTES_V2 = 5
const CACHE_TTL_MS = 10_000
const MAX_SERIES_POINTS = 400

/**
 * 把调用流水里的 actualModel 归一化到配置模型 ID。
 * 只剥离与当前配置 provider_code 一致的首段,例如 agnes + "agnes/agnes-3.0-flash"
 * -> "agnes-3.0-flash"; provider 不同或没有斜杠时原样返回,避免误伤真实模型名。
 */
export function normalizeTelemetryModelName(raw: unknown, providerCode: string): string {
  const model = String(raw ?? '').trim()
  const provider = String(providerCode ?? '').trim()
  if (!provider) return model
  const prefix = `${provider.toLowerCase()}/`
  return model.toLowerCase().startsWith(prefix) ? model.slice(prefix.length) : model
}

/**
 * 调用明细会原样展示上游错误信息,而该端点已豁免整端点响应脱敏。
 * 错误串里可能夹带 Authorization / URL userinfo / sk- 前缀密钥,必须先脱敏再截断;
 * 保留前 2000 字符足以排障,又避免把超长上游响应整段回给管理端。
 */
export function sanitizeTelemetryErrorMessage(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null
  const text = String(raw).trim()
  if (!text) return null
  return redactCredentialText(text).slice(0, 2000)
}

/**
 * 决定一条调用流水归属到哪个配置模型 key:
 * 1) 配置里存在精确同名模型时优先精确匹配(保护 qwen/qwen3-32b 这类真实斜杠模型);
 * 2) 否则只在配置确实存在裸名时,剥离与当前 provider 一致的前缀;
 * 3) 两者都不命中则保留原始名。
 */
export function resolveTelemetryAttributionKey(
  raw: unknown,
  providerCode: string,
  configuredIds: ReadonlySet<string>,
): string {
  const exact = String(raw ?? '').trim()
  if (!exact) return ''
  if (configuredIds.has(exact)) return exact
  // 反向兼容:配置登记的是 "provider/模型"(真实斜杠模型),日志只记裸名时也不能漏配。
  if (providerCode && configuredIds.has(`${providerCode}/${exact}`)) {
    return `${providerCode}/${exact}`
  }
  const normalized = normalizeTelemetryModelName(exact, providerCode)
  return configuredIds.has(normalized) ? normalized : exact
}

interface TelemetryCallAggregate {
  calls?: unknown
  tokens?: unknown
  errors?: unknown
  retryableErrors?: unknown
  authErrors?: unknown
  rateLimitErrors?: unknown
  serverErrors?: unknown
  timeoutErrors?: unknown
  clientErrors?: unknown
  pricedCalls?: unknown
  costCents?: unknown
  p95LatencyMs?: unknown
  ttftP95Ms?: unknown
  lastCallAt?: unknown
}

/** 合并同模型多行日志:计数/成本求和,错误分项逐项求和,延迟取保守最大值。 */
export function mergeTelemetryCallAggregates<T extends TelemetryCallAggregate>(
  previous: T,
  row: TelemetryCallAggregate,
): T & { errorBreakdown: ErrorBreakdown } {
  const previousLast = previous.lastCallAt ? new Date(previous.lastCallAt as string).getTime() : 0
  const currentLast = row.lastCallAt ? new Date(row.lastCallAt as string).getTime() : 0
  const previousBreakdown = asBreakdown(previous)
  const currentBreakdown = asBreakdown(row)
  return {
    ...previous,
    calls: toSafeCount(previous.calls) + toSafeCount(row.calls),
    tokens: toSafeCount(previous.tokens) + toSafeCount(row.tokens),
    errors: toSafeCount(previous.errors) + toSafeCount(row.errors),
    retryableErrors: toSafeCount(previous.retryableErrors) + toSafeCount(row.retryableErrors),
    errorBreakdown: {
      auth: previousBreakdown.auth + currentBreakdown.auth,
      rateLimit: previousBreakdown.rateLimit + currentBreakdown.rateLimit,
      server: previousBreakdown.server + currentBreakdown.server,
      timeout: previousBreakdown.timeout + currentBreakdown.timeout,
      client: previousBreakdown.client + currentBreakdown.client,
      other: previousBreakdown.other + currentBreakdown.other,
    },
    pricedCalls: toSafeCount(previous.pricedCalls) + toSafeCount(row.pricedCalls),
    costCents:
      round1(
        (toNullableNumber(previous.costCents) ?? 0) + (toNullableNumber(row.costCents) ?? 0),
      ) ?? 0,
    p95LatencyMs: Math.max(
      toNullableNumber(previous.p95LatencyMs) ?? 0,
      toNullableNumber(row.p95LatencyMs) ?? 0,
    ),
    ttftP95Ms: Math.max(
      toNullableNumber(previous.ttftP95Ms) ?? 0,
      toNullableNumber(row.ttftP95Ms) ?? 0,
    ),
    lastCallAt: currentLast > previousLast ? row.lastCallAt : previous.lastCallAt,
  }
}

interface ErrorBreakdown {
  auth: number
  rateLimit: number
  server: number
  timeout: number
  client: number
  other: number
}

interface TelemetrySeriesPointV2 {
  t: number
  calls: number
  tokens: number
  errors: number
}

interface ModelTelemetryV2 {
  model: string
  displayName: string | null
  configured: boolean
  enabled: boolean
  isRelayPublic: boolean
  calls: number
  tokens: number
  errors: number
  errorRate: number | null
  p95LatencyMs: number | null
  ttftP95Ms: number | null
  costCents: number
  pricedCalls: number
  lastCallAt: string | null
  grade: RuntimeGrade
}

interface ConfigTelemetryV2 {
  calls: number
  tokens: number
  calls5m: number
  tokens5m: number
  errors: number
  errorRate: number | null
  p95LatencyMs: number | null
  ttftP95Ms: number | null
  costCents: number
  pricedCalls: number
  retryableErrors: number
  errorBreakdown: ErrorBreakdown
  lastCallAt: string | null
  grade: RuntimeGrade
}

interface AiModelTelemetryV2 {
  generatedAt: string
  window: TelemetryWindow
  windowMinutes: number
  realtimeMinutes: number
  totals: {
    calls: number
    tokens: number
    promptTokens: number
    completionTokens: number
    errors: number
    errorRate: number | null
    avgLatencyMs: number | null
    p95LatencyMs: number | null
    ttftP95Ms: number | null
    costCents: number
    pricedCalls: number
    costCoverage: number | null
    retryableErrors: number
    errorBreakdown: ErrorBreakdown
    activeConfigs: number
    unattributedCalls: number
    unattributedTokens: number
    attributedRate: number | null
    byTier: Record<string, number>
    grade: RuntimeGrade
  }
  realtime: {
    calls: number
    tokens: number
    qps: number
    tps: number
  }
  series: TelemetrySeriesPointV2[]
  byConfig: Record<string, ConfigTelemetryV2>
}

interface AiModelModelsTelemetryV2 {
  generatedAt: string
  window: TelemetryWindow
  windowMinutes: number
  configId: number
  models: ModelTelemetryV2[]
}

interface RecentAiModelCall {
  id: string
  createdAt: string
  model: string
  providerCode: string | null
  status: string
  httpStatus: number | null
  latencyMs: number
  ttftMs: number | null
  totalTokens: number
  costCents: number | null
  retryable: number
  errorMessage: string | null
  traceId: string | null
}

export function resolveTelemetryWindow(value: unknown): TelemetryWindow {
  return value === '24h' || value === '7d' ? value : '1h'
}

/** 窗口起点按桶对齐;桶数固定,避免图表因当前时刻产生空桶抖动。 */
export function alignTelemetryBucketStart(
  nowMs: number,
  bucketSeconds: number,
  bucketCount: number,
): number {
  const bucketMs = bucketSeconds * 1_000
  return Math.floor(nowMs / bucketMs) * bucketMs - (bucketCount - 1) * bucketMs
}

export function telemetryBucketCount(minutes: number, bucketSeconds: number): number {
  if (
    !Number.isFinite(minutes) ||
    !Number.isFinite(bucketSeconds) ||
    minutes <= 0 ||
    bucketSeconds <= 0
  ) {
    return 0
  }
  return Math.min(MAX_SERIES_POINTS, Math.max(1, Math.ceil((minutes * 60) / bucketSeconds)))
}

/** 把 SQL 的秒级桶铺成连续序列;缺桶补 0,窗口外丢弃。 */
export function fillTelemetrySeries(
  rows: Array<{ bucket: number; calls: number; tokens: number; errors: number }>,
  nowMs: number,
  minutes: number,
  bucketSeconds: number,
): TelemetrySeriesPointV2[] {
  const count = telemetryBucketCount(minutes, bucketSeconds)
  const start = alignTelemetryBucketStart(nowMs, bucketSeconds, count)
  const points: TelemetrySeriesPointV2[] = Array.from({ length: count }, (_, i) => ({
    t: start + i * bucketSeconds * 1_000,
    calls: 0,
    tokens: 0,
    errors: 0,
  }))
  for (const row of rows) {
    const bucketMs = toSafeCount(row.bucket) * 1_000
    const idx = Math.round((bucketMs - start) / (bucketSeconds * 1_000))
    if (idx < 0 || idx >= points.length) continue
    const point = points[idx]!
    point.calls += toSafeCount(row.calls)
    point.tokens += toSafeCount(row.tokens)
    point.errors += toSafeCount(row.errors)
  }
  return points
}

function round0(value: number | null): number | null {
  return value === null ? null : Math.round(value)
}

function round1(value: number | null): number | null {
  return value === null ? null : Number(value.toFixed(1))
}

function asBreakdown(row: {
  authErrors?: unknown
  rateLimitErrors?: unknown
  serverErrors?: unknown
  timeoutErrors?: unknown
  clientErrors?: unknown
  errors?: unknown
}): ErrorBreakdown {
  const auth = toSafeCount(row.authErrors)
  const rateLimit = toSafeCount(row.rateLimitErrors)
  const server = toSafeCount(row.serverErrors)
  const timeout = toSafeCount(row.timeoutErrors)
  const client = toSafeCount(row.clientErrors)
  const total = toSafeCount(row.errors)
  return {
    auth,
    rateLimit,
    server,
    timeout,
    client,
    other: Math.max(0, total - auth - rateLimit - server - timeout - client),
  }
}

type TelemetryCacheEntry = { expiresAt: number; data: AiModelTelemetryV2 }
const telemetryCache = new Map<TelemetryWindow, TelemetryCacheEntry>()

const errorCondition = sql`${llmCallLogs.status} = 'error'`
// 成本利润监控页的真实业务连通性：与经营账本同源排除管理员/开发测试账号及 internalTest 调用，
// 内部自用算力单独成账，不再混进对外调用量、成功率与经营转化漏斗。
const liveExternalCall = externalLlmCallCondition(llmCallLogs.metadata, llmCallLogs.userId)
const liveTestCall = internalTestProbeCallCondition(llmCallLogs.metadata, llmCallLogs.userId)
const liveRatedCall = sql`not (${liveTestCall})`
const PROBE_FRESH_MS = 24 * 60 * 60 * 1000
const timeoutCondition = sql`(
  ${llmCallLogs.httpStatus} = 504
  or coalesce(${llmCallLogs.errorMessage}, '') ilike '%timeout%'
  or coalesce(${llmCallLogs.errorMessage}, '') ilike '%timed out%'
  or coalesce(${llmCallLogs.errorMessage}, '') ilike '%超时%'
)`

const errorCounts = {
  errors: sql<number>`count(*) filter (where ${errorCondition})::int`,
  authErrors: sql<number>`count(*) filter (where ${llmCallLogs.httpStatus} in (401, 403))::int`,
  rateLimitErrors: sql<number>`count(*) filter (where ${llmCallLogs.httpStatus} = 429)::int`,
  serverErrors: sql<number>`count(*) filter (where ${llmCallLogs.httpStatus} >= 500)::int`,
  timeoutErrors: sql<number>`count(*) filter (where ${errorCondition} and ${timeoutCondition})::int`,
  clientErrors: sql<number>`count(*) filter (where ${llmCallLogs.httpStatus} between 400 and 499 and ${llmCallLogs.httpStatus} not in (401, 403, 429))::int`,
  retryableErrors: sql<number>`count(*) filter (where ${errorCondition} and ${llmCallLogs.retryable} = 1)::int`,
}

const latencyAgg = {
  p95LatencyMs: sql<
    number | null
  >`percentile_cont(0.95) within group (order by ${llmCallLogs.latencyMs}) filter (where ${llmCallLogs.latencyMs} > 0)`,
  ttftP95Ms: sql<
    number | null
  >`percentile_cont(0.95) within group (order by ${llmCallLogs.ttftMs}) filter (where ${llmCallLogs.ttftMs} > 0)`,
  avgLatencyMs: sql<
    number | null
  >`avg(${llmCallLogs.latencyMs}) filter (where ${llmCallLogs.latencyMs} > 0)`,
}

const tokenAgg = {
  tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
  promptTokens: sql<number>`coalesce(sum(${llmCallLogs.promptTokens}), 0)::bigint`,
  completionTokens: sql<number>`coalesce(sum(${llmCallLogs.completionTokens}), 0)::bigint`,
}

/**
 * 生成速度口径:只纳入成功/部分成功且有输出 Token 的调用,分母取
 * 「总耗时 − 首字耗时」(无首字耗时时用总耗时),排除首包等待对解码速度的干扰。
 */
const generationAgg = {
  generationTokens: sql<number>`coalesce(sum(${llmCallLogs.completionTokens}) filter (where ${llmCallLogs.status} in ('success', 'partial') and ${llmCallLogs.completionTokens} > 0 and ${llmCallLogs.latencyMs} > 0), 0)::bigint`,
  generationMs: sql<number>`coalesce(sum(greatest(${llmCallLogs.latencyMs} - coalesce(${llmCallLogs.ttftMs}, 0), 1)) filter (where ${llmCallLogs.status} in ('success', 'partial') and ${llmCallLogs.completionTokens} > 0 and ${llmCallLogs.latencyMs} > 0), 0)::bigint`,
}

function generationTpsOf(tokensRaw: unknown, durationMsRaw: unknown): number | null {
  const tokens = toSafeCount(tokensRaw)
  const durationMs = toSafeCount(durationMsRaw)
  if (tokens <= 0 || durationMs <= 0) return null
  return Number((tokens / (durationMs / 1000)).toFixed(1))
}

function shanghaiMinuteLabel(epochMs: number): string {
  const date = new Date(epochMs + 8 * 3600_000)
  const hh = String(date.getUTCHours()).padStart(2, '0')
  const mm = String(date.getUTCMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

const costAgg = {
  costCents: sql<number>`coalesce(sum(${llmCallLogs.costCents}), 0)::float8`,
  pricedCalls: sql<number>`count(*) filter (where ${llmCallLogs.costCents} is not null)::int`,
}

function windowRange(window: TelemetryWindow, now: Date) {
  const cfg = TELEMETRY_WINDOWS[window]
  const bucketCount = telemetryBucketCount(cfg.minutes, cfg.bucketSeconds)
  const startMs = alignTelemetryBucketStart(now.getTime(), cfg.bucketSeconds, bucketCount)
  return {
    cfg,
    bucketCount,
    start: new Date(startMs),
    realtimeStart: new Date(now.getTime() - TELEMETRY_REALTIME_MINUTES_V2 * 60_000),
  }
}

export async function collectAiModelTelemetryV2(
  window: TelemetryWindow = '1h',
  now: Date = new Date(),
  useCache = true,
): Promise<AiModelTelemetryV2> {
  const cached = telemetryCache.get(window)
  if (useCache && cached && cached.expiresAt > Date.now()) return cached.data

  const range = windowRange(window, now)
  const windowWhere = and(
    gte(llmCallLogs.createdAt, range.start),
    lte(llmCallLogs.createdAt, now),
    liveExternalCall,
  )
  const realtimeWhere = and(
    gte(llmCallLogs.createdAt, range.realtimeStart),
    lte(llmCallLogs.createdAt, now),
    liveExternalCall,
  )

  const [totalRows, configRows, realtimeRows, realtimeConfigRows, seriesRows] = await Promise.all([
    dbRead
      .select({
        calls: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
        promptTokens: sql<number>`coalesce(sum(${llmCallLogs.promptTokens}), 0)::bigint`,
        completionTokens: sql<number>`coalesce(sum(${llmCallLogs.completionTokens}), 0)::bigint`,
        ...errorCounts,
        ...latencyAgg,
        ...costAgg,
        unattributedCalls: sql<number>`count(*) filter (where ${llmCallLogs.configId} is null or ${llmCallLogs.configId} <= 0)::int`,
        unattributedTokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}) filter (where ${llmCallLogs.configId} is null or ${llmCallLogs.configId} <= 0), 0)::bigint`,
      })
      .from(llmCallLogs)
      .where(windowWhere),
    dbRead
      .select({
        configId: llmCallLogs.configId,
        calls: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
        ...errorCounts,
        ...latencyAgg,
        ...costAgg,
        lastCallAt: sql<Date | string | null>`max(${llmCallLogs.createdAt})`,
      })
      .from(llmCallLogs)
      .where(and(windowWhere, sql`${llmCallLogs.configId} > 0`))
      .groupBy(llmCallLogs.configId),
    dbRead
      .select({
        calls: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
      })
      .from(llmCallLogs)
      .where(realtimeWhere),
    dbRead
      .select({
        configId: llmCallLogs.configId,
        calls: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
      })
      .from(llmCallLogs)
      .where(and(realtimeWhere, sql`${llmCallLogs.configId} > 0`))
      .groupBy(llmCallLogs.configId),
    dbRead
      .select({
        bucket: sql<number>`floor(extract(epoch from ${llmCallLogs.createdAt}) / ${range.cfg.bucketSeconds})::bigint`,
        calls: sql<number>`count(*)::int`,
        tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
        errors: sql<number>`count(*) filter (where ${errorCondition})::int`,
      })
      .from(llmCallLogs)
      .where(windowWhere)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
  ])

  const total = totalRows[0]
  const calls = toSafeCount(total?.calls)
  const errors = toSafeCount(total?.errors)
  const tokens = toSafeCount(total?.tokens)
  const byConfig: Record<string, ConfigTelemetryV2> = {}
  for (const row of configRows) {
    const id = toSafeCount(row.configId)
    if (id <= 0) continue
    const rowCalls = toSafeCount(row.calls)
    const rowErrors = toSafeCount(row.errors)
    const p95LatencyMs = round0(toNullableNumber(row.p95LatencyMs))
    byConfig[String(id)] = {
      calls: rowCalls,
      tokens: toSafeCount(row.tokens),
      calls5m: 0,
      tokens5m: 0,
      errors: rowErrors,
      errorRate: ratio(rowErrors, rowCalls),
      p95LatencyMs,
      ttftP95Ms: round0(toNullableNumber(row.ttftP95Ms)),
      costCents: round1(toNullableNumber(row.costCents)) ?? 0,
      pricedCalls: toSafeCount(row.pricedCalls),
      retryableErrors: toSafeCount(row.retryableErrors),
      errorBreakdown: asBreakdown(row),
      lastCallAt: toIso(row.lastCallAt),
      grade: gradeRuntime({ calls: rowCalls, errors: rowErrors, p95LatencyMs }),
    }
  }
  for (const row of realtimeConfigRows) {
    const id = toSafeCount(row.configId)
    if (id <= 0) continue
    const entry = (byConfig[String(id)] ??= {
      calls: 0,
      tokens: 0,
      calls5m: 0,
      tokens5m: 0,
      errors: 0,
      errorRate: null,
      p95LatencyMs: null,
      ttftP95Ms: null,
      costCents: 0,
      pricedCalls: 0,
      retryableErrors: 0,
      errorBreakdown: { auth: 0, rateLimit: 0, server: 0, timeout: 0, client: 0, other: 0 },
      lastCallAt: null,
      grade: gradeRuntime({ calls: 0, errors: 0, p95LatencyMs: null }),
    })
    entry.calls5m = toSafeCount(row.calls)
    entry.tokens5m = toSafeCount(row.tokens)
  }

  const byTier: Record<string, number> = {
    excellent: 0,
    good: 0,
    fair: 0,
    poor: 0,
    insufficient: 0,
  }
  for (const entry of Object.values(byConfig)) {
    byTier[entry.grade.tier] = (byTier[entry.grade.tier] ?? 0) + 1
  }

  const breakdown = asBreakdown(total ?? {})
  const totalPriced = toSafeCount(total?.pricedCalls)
  const totalP95LatencyMs = round0(toNullableNumber(total?.p95LatencyMs))
  const data: AiModelTelemetryV2 = {
    generatedAt: now.toISOString(),
    window,
    windowMinutes: range.cfg.minutes,
    realtimeMinutes: TELEMETRY_REALTIME_MINUTES_V2,
    totals: {
      calls,
      tokens,
      promptTokens: toSafeCount(total?.promptTokens),
      completionTokens: toSafeCount(total?.completionTokens),
      errors,
      errorRate: ratio(errors, calls),
      avgLatencyMs: toNullableNumber(total?.avgLatencyMs),
      p95LatencyMs: round0(toNullableNumber(total?.p95LatencyMs)),
      ttftP95Ms: round0(toNullableNumber(total?.ttftP95Ms)),
      costCents: round1(toNullableNumber(total?.costCents)) ?? 0,
      pricedCalls: totalPriced,
      costCoverage: ratio(totalPriced, calls),
      retryableErrors: toSafeCount(total?.retryableErrors),
      errorBreakdown: breakdown,
      activeConfigs: Object.keys(byConfig).length,
      unattributedCalls: toSafeCount(total?.unattributedCalls),
      unattributedTokens: toSafeCount(total?.unattributedTokens),
      attributedRate:
        calls > 0 ? ratio(calls - toSafeCount(total?.unattributedCalls), calls) : null,
      byTier,
      grade: gradeRuntime({ calls, errors, p95LatencyMs: totalP95LatencyMs }),
    },
    realtime: {
      calls: toSafeCount(realtimeRows[0]?.calls),
      tokens: toSafeCount(realtimeRows[0]?.tokens),
      qps: perSecond(toSafeCount(realtimeRows[0]?.calls), TELEMETRY_REALTIME_MINUTES_V2),
      tps: perSecond(toSafeCount(realtimeRows[0]?.tokens), TELEMETRY_REALTIME_MINUTES_V2),
    },
    series: fillTelemetrySeries(
      seriesRows.map((row) => ({
        bucket: toSafeCount(row.bucket),
        calls: toSafeCount(row.calls),
        tokens: toSafeCount(row.tokens),
        errors: toSafeCount(row.errors),
      })),
      now.getTime(),
      range.cfg.minutes,
      range.cfg.bucketSeconds,
    ),
    byConfig,
  }

  telemetryCache.set(window, { data, expiresAt: Date.now() + CACHE_TTL_MS })
  return data
}

export async function collectAiModelModelsTelemetryV2(
  configId: number,
  window: TelemetryWindow = '1h',
  now: Date = new Date(),
): Promise<AiModelModelsTelemetryV2> {
  const range = windowRange(window, now)
  const where = and(
    gte(llmCallLogs.createdAt, range.start),
    lte(llmCallLogs.createdAt, now),
    eq(llmCallLogs.configId, configId),
    liveExternalCall,
  )
  const rows = await dbRead
    .select({
      model: llmCallLogs.model,
      calls: sql<number>`count(*)::int`,
      tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
      ...errorCounts,
      ...latencyAgg,
      ...costAgg,
      lastCallAt: sql<Date | string | null>`max(${llmCallLogs.createdAt})`,
    })
    .from(llmCallLogs)
    .where(where)
    .groupBy(llmCallLogs.model)
    .orderBy(desc(sql`count(*)`))

  const configMetaRows = await dbRead
    .select({ providerCode: aiModelConfig.providerCode })
    .from(aiModelConfig)
    .where(eq(aiModelConfig.id, configId))
    .limit(1)
  const providerCode = String(configMetaRows[0]?.providerCode ?? '').trim()
  // llm_call_logs.actualModel 常见形如 "agnes/agnes-3.0-flash" / "openai/gpt-4o",
  // 而 ai_model_config_models.model_id 只存裸模型名。若直接按字符串匹配,
  // 抽屉会显示"调用 16 次但每个模型都未调用"(8890 真机已复现)。
  // 只剥掉与当前配置 provider_code 完全一致的首段,避免误伤 qwen/qwen3 这类真实斜杠模型。

  // 模型行可能一个调用都没有。只查日志会让"已配置但未跑过"的模型从抽屉里消失,
  // 因此把配置的模型行作为左表,日志聚合作为右表;日志里多出来的别名保留在末尾。
  const configuredRows = await dbRead
    .select({
      modelId: aiModelConfigModels.modelId,
      displayName: aiModelConfigModels.displayName,
      enabled: aiModelConfigModels.enabled,
      isRelayPublic: aiModelConfigModels.isRelayPublic,
    })
    .from(aiModelConfigModels)
    .where(eq(aiModelConfigModels.configId, configId))
    .orderBy(aiModelConfigModels.sortOrder)

  // 只有配置里确实存在裸名时,才把 "provider/裸名" 归并过去;若配置本身就叫
  // "qwen/qwen3-32b",日志同名的精确匹配优先,避免把真实斜杠模型剥成裸名后
  // 与同一配置下的裸名行撞 key(展示翻倍)。
  const configuredIds = new Set(configuredRows.map((row) => String(row.modelId)))
  const attributionKey = (raw: unknown): string =>
    resolveTelemetryAttributionKey(raw, providerCode, configuredIds)

  type RawLogRow = (typeof rows)[number]
  type MergedLogRow = RawLogRow & { errorBreakdown: ErrorBreakdown }
  const mergeLogRows = (previous: MergedLogRow, row: RawLogRow): MergedLogRow =>
    mergeTelemetryCallAggregates(previous, row)

  const logByModel = new Map<string, MergedLogRow>()
  for (const row of rows) {
    const key = attributionKey(row.model)
    const previous = logByModel.get(key)
    logByModel.set(
      key,
      previous ? mergeLogRows(previous, row) : { ...row, errorBreakdown: asBreakdown(row) },
    )
  }
  const consumed = new Set<string>()
  const models: ModelTelemetryV2[] = configuredRows.map((row) => {
    const model = String(row.modelId)
    const key = attributionKey(model)
    consumed.add(key)
    const log = logByModel.get(key)
    const calls = toSafeCount(log?.calls)
    const errors = toSafeCount(log?.errors)
    const p95LatencyMs = round0(toNullableNumber(log?.p95LatencyMs))
    return {
      model,
      displayName: row.displayName ?? null,
      configured: true,
      enabled: row.enabled === true,
      isRelayPublic: row.isRelayPublic === true,
      calls,
      tokens: toSafeCount(log?.tokens),
      errors,
      errorRate: ratio(errors, calls),
      p95LatencyMs,
      ttftP95Ms: round0(toNullableNumber(log?.ttftP95Ms)),
      costCents: round1(toNullableNumber(log?.costCents)) ?? 0,
      pricedCalls: toSafeCount(log?.pricedCalls),
      lastCallAt: toIso(log?.lastCallAt),
      grade: gradeRuntime({ calls, errors, p95LatencyMs }),
    }
  })

  // 未匹配到配置的日志也要按同一个归一化 key 合并;否则同一模型的两个原始行
  // 会各带部分计数出现两次,总量不丢但展示会分裂。
  const unmatchedByKey = new Map<string, { model: string; row: MergedLogRow }>()
  for (const row of rows) {
    const key = attributionKey(row.model)
    if (consumed.has(key)) continue
    const current = unmatchedByKey.get(key)
    if (current) {
      current.row = mergeLogRows(current.row, row)
    } else {
      unmatchedByKey.set(key, {
        model: String(row.model),
        row: { ...row, errorBreakdown: asBreakdown(row) },
      })
    }
  }

  for (const { model, row } of unmatchedByKey.values()) {
    const calls = toSafeCount(row.calls)
    const errors = toSafeCount(row.errors)
    const p95LatencyMs = round0(toNullableNumber(row.p95LatencyMs))
    models.push({
      model,
      displayName: null,
      configured: false,
      enabled: true,
      isRelayPublic: false,
      calls,
      tokens: toSafeCount(row.tokens),
      errors,
      errorRate: ratio(errors, calls),
      p95LatencyMs,
      ttftP95Ms: round0(toNullableNumber(row.ttftP95Ms)),
      costCents: round1(toNullableNumber(row.costCents)) ?? 0,
      pricedCalls: toSafeCount(row.pricedCalls),
      lastCallAt: toIso(row.lastCallAt),
      grade: gradeRuntime({ calls, errors, p95LatencyMs }),
    })
  }

  return {
    generatedAt: now.toISOString(),
    window,
    windowMinutes: range.cfg.minutes,
    configId,
    models,
  }
}

export async function collectRecentAiModelCalls(
  configId: number,
  model: string | null,
  window: TelemetryWindow = '1h',
  limit = 20,
): Promise<RecentAiModelCall[]> {
  const now = new Date()
  const range = windowRange(window, now)
  const where = and(
    gte(llmCallLogs.createdAt, range.start),
    lte(llmCallLogs.createdAt, now),
    eq(llmCallLogs.configId, configId),
    liveExternalCall,
    model ? eq(llmCallLogs.model, model) : undefined,
  )
  const rows = await dbRead
    .select({
      id: llmCallLogs.id,
      createdAt: llmCallLogs.createdAt,
      model: llmCallLogs.model,
      providerCode: llmCallLogs.providerCode,
      status: llmCallLogs.status,
      httpStatus: llmCallLogs.httpStatus,
      latencyMs: llmCallLogs.latencyMs,
      ttftMs: llmCallLogs.ttftMs,
      totalTokens: llmCallLogs.totalTokens,
      costCents: llmCallLogs.costCents,
      retryable: llmCallLogs.retryable,
      errorMessage: llmCallLogs.errorMessage,
      traceId: llmCallLogs.traceId,
    })
    .from(llmCallLogs)
    .where(where)
    .orderBy(desc(llmCallLogs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 100))

  return rows.map((row) => ({
    id: row.id,
    createdAt: toIso(row.createdAt) ?? '',
    model: row.model,
    providerCode: row.providerCode,
    status: row.status,
    httpStatus: row.httpStatus,
    latencyMs: toSafeCount(row.latencyMs),
    ttftMs: row.ttftMs === null ? null : toSafeCount(row.ttftMs),
    totalTokens: toSafeCount(row.totalTokens),
    costCents: toNullableNumber(row.costCents),
    retryable: toSafeCount(row.retryable),
    errorMessage: sanitizeTelemetryErrorMessage(row.errorMessage),
    traceId: row.traceId,
  }))
}

// =============================================================================
// 实时模型连通性分析(2026-12-22 立,供成本利润监控同屏展示)
// 复用同一套错误分类(errorCounts)、延迟分位(latencyAgg)、质量分级(gradeRuntime)
// 与调用日志非测试过滤,不在页面侧另算第二套口径。
// =============================================================================

const LIVE_CONNECTIVITY_GATEWAY_WRITER = 'ai-service.llm_gateway'
type LiveConnectivityTestStatus = 'PASS' | 'FAIL' | 'never'

function normalizeTestStatus(raw: unknown): LiveConnectivityTestStatus {
  const text = String(raw ?? '')
    .trim()
    .toUpperCase()
  if (text === 'PASS' || text === 'OK' || text === 'SUCCESS') return 'PASS'
  if (text === 'FAIL' || text === 'FAILED' || text === 'ERROR') return 'FAIL'
  return 'never'
}

function testStatusPriority(status: LiveConnectivityTestStatus): number {
  return status === 'PASS' ? 3 : status === 'FAIL' ? 2 : 1
}

function mergeTestInfo(
  map: Map<string, { status: LiveConnectivityTestStatus; lastTestedAt: string | null }>,
  key: string,
  status: LiveConnectivityTestStatus,
  testedAt: string | null,
): void {
  if (!key) return
  const previous = map.get(key)
  if (!previous) {
    map.set(key, { status, lastTestedAt: testedAt })
    return
  }
  const prevTime = previous.lastTestedAt ? Date.parse(previous.lastTestedAt) : 0
  const nextTime = testedAt ? Date.parse(testedAt) : 0
  const latestTime = Math.max(
    Number.isFinite(prevTime) ? prevTime : 0,
    Number.isFinite(nextTime) ? nextTime : 0,
  )
  const latestIso =
    latestTime > 0 ? new Date(latestTime).toISOString() : (previous.lastTestedAt ?? testedAt)
  const statusWinner =
    testStatusPriority(status) > testStatusPriority(previous.status) ? status : previous.status
  map.set(key, { status: statusWinner, lastTestedAt: latestIso })
}

export interface LiveConnectivityScopeSplit {
  calls: number
  successCalls: number
  errors: number
  errorRate: number | null
  retryableErrors: number
  tokens: number
  promptTokens: number
  completionTokens: number
  errorBreakdown: ErrorBreakdown
}

export interface LiveConnectivityRow {
  model: string
  displayName: string | null
  providerCode: string | null
  source: 'relay' | 'gateway'
  calls: number
  externalCalls: number
  internalCalls: number
  successCalls: number
  errors: number
  errorRate: number | null
  testCalls: number
  ratedCalls: number
  ratedErrors: number
  ratedErrorRate: number | null
  ratedP95LatencyMs: number | null
  retryableErrors: number
  tokens: number
  promptTokens: number
  completionTokens: number
  /** 最近 5 分钟 Token 用量（字段名避开 token 子串，防止响应脱敏误打码）。 */
  fiveMinVolume: number
  tps5m: number
  generationTps: number | null
  errorBreakdown: ErrorBreakdown
  avgLatencyMs: number | null
  p95LatencyMs: number | null
  ttftP95Ms: number | null
  callShare: number
  lastCallAt: string | null
  lastHttpStatus: number | null
  lastError: string | null
  testStatus: LiveConnectivityTestStatus
  lastTestedAt: string | null
  testStale: boolean
  grade: RuntimeGrade
  degraded: boolean
}

export interface LiveConnectivityReport {
  generatedAt: string
  window: LiveProfitRange['window']
  since: string
  until: string
  summary: {
    calls: number
    externalCalls: number
    internalCalls: number
    successCalls: number
    errors: number
    errorRate: number | null
    testCalls: number
    testErrors: number
    ratedCalls: number
    ratedErrors: number
    ratedErrorRate: number | null
    ratedP95LatencyMs: number | null
    external: LiveConnectivityScopeSplit
    internal: LiveConnectivityScopeSplit
    retryableErrors: number
    tokens: number
    promptTokens: number
    completionTokens: number
    avgGenerationTps: number | null
    avgLatencyMs: number | null
    p95LatencyMs: number | null
    ttftP95Ms: number | null
    errorBreakdown: ErrorBreakdown
    activeModels: number
    degradedModels: number
    errorModels: number
    realtime1m: {
      calls: number
      errors: number
      errorRate: number | null
      tokens: number
      qps: number
      rpm: number
      tps: number
    }
    realtime5m: {
      calls: number
      errors: number
      errorRate: number | null
      tokens: number
      qps: number
      rpm: number
      tps: number
    }
    lastCallAt: string | null
    lastSuccessAt: string | null
    lastErrorAt: string | null
    last1h: {
      calls: number
      errors: number
      errorRate: number | null
      tokens: number
    }
    previous1h: { calls: number; errors: number; errorRate: number | null }
    errorRateDelta: number | null
    testSummary: {
      totalModels: number
      pass: number
      fail: number
      never: number
      stale: number
      lastTestedAt: string | null
    }
    grade: RuntimeGrade
  }
  series: Array<{
    bucket: string
    calls: number
    errors: number
    errorRate: number | null
  }>
  realtimeSeries: Array<{
    bucket: string
    calls: number
    errors: number
    errorRate: number | null
    tokens: number
    qps: number
    tps: number
  }>
  rows: LiveConnectivityRow[]
}

export async function collectLiveModelConnectivity(
  range: LiveProfitRange,
  options?: { includeInternal?: boolean },
): Promise<LiveConnectivityReport> {
  const since = range.since
  const until = range.until
  const scopeFilter = options?.includeInternal ? undefined : liveExternalCall
  const baseWhere = and(
    gte(llmCallLogs.createdAt, since),
    lte(llmCallLogs.createdAt, until),
    scopeFilter,
  )
  const sourceExpr = sql<string>`case when ${llmCallLogs.metadata} ->> 'writer' = ${LIVE_CONNECTIVITY_GATEWAY_WRITER} then 'gateway' else 'relay' end`
  const bucketExpr = sql<string>`to_char(date_trunc(${range.bucketTrunc}, ${llmCallLogs.createdAt} at time zone 'Asia/Shanghai'), ${range.bucketFmt})`

  const oneMinIso = new Date(until.getTime() - 60_000).toISOString()
  const fiveMinIso = new Date(until.getTime() - 5 * 60_000).toISOString()
  const oneHourIso = new Date(until.getTime() - 3600_000).toISOString()
  const twoHourIso = new Date(until.getTime() - 2 * 3600_000).toISOString()
  const realtimeStartIso = new Date(
    Math.floor(until.getTime() / 60_000) * 60_000 - 29 * 60_000,
  ).toISOString()

  const [
    overallRes,
    aggRes,
    seriesRes,
    recentErrorRes,
    cfgRes,
    realtimeRes,
    rtSeriesRes,
    scopeRes,
  ] = await Promise.all([
    dbRead
      .select({
        calls: sql<number>`count(*)::int`,
        externalCalls: sql<number>`count(*) filter (where ${liveExternalCall})::int`,
        internalCalls: sql<number>`count(*) filter (where not (${liveExternalCall}))::int`,
        successCalls: sql<number>`count(*) filter (where ${llmCallLogs.status} in ('success', 'partial'))::int`,
        testCalls: sql<number>`count(*) filter (where ${liveTestCall})::int`,
        testErrors: sql<number>`count(*) filter (where ${errorCondition} and ${liveTestCall})::int`,
        ratedCalls: sql<number>`count(*) filter (where ${liveRatedCall})::int`,
        ratedErrors: sql<number>`count(*) filter (where ${errorCondition} and ${liveRatedCall})::int`,
        ratedP95LatencyMs: sql<
          number | null
        >`percentile_cont(0.95) within group (order by ${llmCallLogs.latencyMs}) filter (where ${llmCallLogs.latencyMs} > 0 and ${liveRatedCall})`,
        lastCallAt: sql<Date | string | null>`max(${llmCallLogs.createdAt})`,
        lastSuccessAt: sql<
          Date | string | null
        >`max(${llmCallLogs.createdAt}) filter (where ${llmCallLogs.status} in ('success', 'partial'))`,
        lastErrorAt: sql<
          Date | string | null
        >`max(${llmCallLogs.createdAt}) filter (where ${errorCondition})`,
        ...errorCounts,
        ...latencyAgg,
        ...tokenAgg,
        ...generationAgg,
      })
      .from(llmCallLogs)
        .where(baseWhere),
      dbRead
        .select({
          model: llmCallLogs.model,
          providerCode: sql<string | null>`max(${llmCallLogs.providerCode})`,
          source: sourceExpr,
          calls: sql<number>`count(*)::int`,
          externalCalls: sql<number>`count(*) filter (where ${liveExternalCall})::int`,
          internalCalls: sql<number>`count(*) filter (where not (${liveExternalCall}))::int`,
          successCalls: sql<number>`count(*) filter (where ${llmCallLogs.status} in ('success', 'partial'))::int`,
          testCalls: sql<number>`count(*) filter (where ${liveTestCall})::int`,
          ratedCalls: sql<number>`count(*) filter (where ${liveRatedCall})::int`,
          ratedErrors: sql<number>`count(*) filter (where ${errorCondition} and ${liveRatedCall})::int`,
          ratedP95LatencyMs: sql<
            number | null
          >`percentile_cont(0.95) within group (order by ${llmCallLogs.latencyMs}) filter (where ${llmCallLogs.latencyMs} > 0 and ${liveRatedCall})`,
          ...errorCounts,
          ...latencyAgg,
          ...tokenAgg,
          ...generationAgg,
          tokens5m: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}) filter (where ${llmCallLogs.createdAt} >= ${fiveMinIso}::timestamptz), 0)::bigint`,
          lastCallAt: sql<Date | string | null>`max(${llmCallLogs.createdAt})`,
        })
        .from(llmCallLogs)
        .where(baseWhere)
        // 按选择列位置分组,避免同一表达式重复绑定参数导致 Postgres 认为不是同一表达式
        .groupBy(sql`1`, sql`3`),
      dbRead
        .select({
          bucket: bucketExpr,
          source: sourceExpr,
          calls: sql<number>`count(*)::int`,
          errors: sql<number>`count(*) filter (where ${errorCondition})::int`,
        })
        .from(llmCallLogs)
        .where(baseWhere)
        .groupBy(sql`1`, sql`2`),
      dbRead
        .select({
          model: llmCallLogs.model,
          source: sourceExpr,
          httpStatus: llmCallLogs.httpStatus,
          errorMessage: llmCallLogs.errorMessage,
          createdAt: llmCallLogs.createdAt,
        })
        .from(llmCallLogs)
        .where(and(baseWhere, eq(llmCallLogs.status, 'error')))
        .orderBy(desc(llmCallLogs.createdAt))
        .limit(2000),
      dbRead
        .select({
          modelId: aiModelConfigModels.modelId,
          displayName: aiModelConfigModels.displayName,
          providerCode: aiModelConfig.providerCode,
          isRelayPublic: aiModelConfigModels.isRelayPublic,
          enabled: aiModelConfigModels.enabled,
          lastTestStatus: aiModelConfigModels.lastTestStatus,
          lastTestedAt: aiModelConfigModels.lastTestedAt,
        })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.enabled, true))),
      dbRead
        .select({
          calls1m: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${oneMinIso}::timestamptz)::int`,
          errors1m: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${oneMinIso}::timestamptz and ${errorCondition})::int`,
          tokens1m: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}) filter (where ${llmCallLogs.createdAt} >= ${oneMinIso}::timestamptz), 0)::bigint`,
          calls5m: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${fiveMinIso}::timestamptz)::int`,
          errors5m: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${fiveMinIso}::timestamptz and ${errorCondition})::int`,
          tokens5m: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}) filter (where ${llmCallLogs.createdAt} >= ${fiveMinIso}::timestamptz), 0)::bigint`,
          calls1h: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${oneHourIso}::timestamptz)::int`,
          errors1h: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${oneHourIso}::timestamptz and ${errorCondition})::int`,
          tokens1h: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}) filter (where ${llmCallLogs.createdAt} >= ${oneHourIso}::timestamptz), 0)::bigint`,
          callsPrev1h: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${twoHourIso}::timestamptz and ${llmCallLogs.createdAt} < ${oneHourIso}::timestamptz)::int`,
          errorsPrev1h: sql<number>`count(*) filter (where ${llmCallLogs.createdAt} >= ${twoHourIso}::timestamptz and ${llmCallLogs.createdAt} < ${oneHourIso}::timestamptz and ${errorCondition})::int`,
        })
        .from(llmCallLogs)
        .where(
          and(
            gte(llmCallLogs.createdAt, new Date(twoHourIso)),
            lte(llmCallLogs.createdAt, until),
            scopeFilter,
          ),
        ),
      dbRead
        .select({
          minute: sql<number>`floor(extract(epoch from ${llmCallLogs.createdAt}) / 60)::bigint`,
          calls: sql<number>`count(*)::int`,
          errors: sql<number>`count(*) filter (where ${errorCondition})::int`,
          tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
        })
        .from(llmCallLogs)
        .where(
          and(
            gte(llmCallLogs.createdAt, new Date(realtimeStartIso)),
            lte(llmCallLogs.createdAt, until),
            scopeFilter,
          ),
        )
        .groupBy(sql`1`),
      dbRead
        .select({
          scope: sql<string>`case when ${liveExternalCall} then 'external' else 'internal' end`,
          calls: sql<number>`count(*)::int`,
          successCalls: sql<number>`count(*) filter (where ${llmCallLogs.status} in ('success', 'partial'))::int`,
          ...errorCounts,
          ...tokenAgg,
        })
        .from(llmCallLogs)
        .where(baseWhere)
        .groupBy(sql`1`),
    ])

  const testByModel = new Map<
    string,
    { status: LiveConnectivityTestStatus; lastTestedAt: string | null }
  >()
  const publicTestByModel = new Map<
    string,
    { status: LiveConnectivityTestStatus; lastTestedAt: string | null }
  >()
  const displayByModel = new Map<
    string,
    { displayName: string | null; providerCode: string | null }
  >()
  const configuredIds = new Set<string>()
  for (const cfg of cfgRes) {
    const modelId = String(cfg.modelId ?? '').trim()
    if (!modelId) continue
    configuredIds.add(modelId)
    const baseKey = modelId.toLowerCase()
    const testStatus = normalizeTestStatus(cfg.lastTestStatus)
    const testedAt = toIso(cfg.lastTestedAt)
    mergeTestInfo(testByModel, baseKey, testStatus, testedAt)
    if (cfg.providerCode) {
      mergeTestInfo(
        testByModel,
        `${cfg.providerCode.toLowerCase()}/${baseKey}`,
        testStatus,
        testedAt,
      )
    }
    if (!displayByModel.has(baseKey)) {
      displayByModel.set(baseKey, {
        displayName: cfg.displayName ?? null,
        providerCode: cfg.providerCode ?? null,
      })
    }
    if (cfg.isRelayPublic && cfg.enabled) {
      mergeTestInfo(publicTestByModel, baseKey, testStatus, testedAt)
    }
  }

  const recentErrorMap = new Map<string, { httpStatus: number | null; message: string | null }>()
  for (const row of recentErrorRes) {
    const source = String((row as { source?: string }).source ?? 'relay')
    const key = `${source}:${String(row.model ?? 'unknown')}`
    if (recentErrorMap.has(key)) continue
    recentErrorMap.set(key, {
      httpStatus: row.httpStatus ?? null,
      message: sanitizeTelemetryErrorMessage(row.errorMessage),
    })
  }

  const isProbeStale = (testedAt: string | null): boolean => {
    if (!testedAt) return false
    const time = Date.parse(testedAt)
    return Number.isFinite(time) && until.getTime() - time > PROBE_FRESH_MS
  }
  const totalAggCalls = aggRes.reduce((sum, row) => sum + toSafeCount(row.calls), 0)
  const mappedRows: LiveConnectivityRow[] = aggRes.map((row) => {
    const model = String(row.model ?? 'unknown')
    const source = row.source === 'gateway' ? 'gateway' : 'relay'
    const calls = toSafeCount(row.calls)
    const successCalls = toSafeCount(row.successCalls)
    const errors = toSafeCount(row.errors)
    const p95LatencyMs = round0(toNullableNumber(row.p95LatencyMs))
    const errorRate = ratio(errors, calls)
    const testCalls = toSafeCount(row.testCalls)
    const ratedCalls = toSafeCount(row.ratedCalls)
    const ratedErrors = toSafeCount(row.ratedErrors)
    const ratedErrorRate = ratio(ratedErrors, ratedCalls)
    const ratedP95LatencyMs = round0(toNullableNumber(row.ratedP95LatencyMs))
    const grade = gradeRuntime({
      calls: ratedCalls,
      errors: ratedErrors,
      p95LatencyMs: ratedP95LatencyMs,
    })
    const tokens5m = toSafeCount(row.tokens5m)
    const resolvedKey = resolveTelemetryAttributionKey(
      model,
      String(row.providerCode ?? ''),
      configuredIds,
    ).toLowerCase()
    const fallbackKey = model.toLowerCase()
    const tailKey = model.includes('/') ? model.slice(model.lastIndexOf('/') + 1).toLowerCase() : ''
    const testInfo =
      testByModel.get(resolvedKey) ??
      testByModel.get(fallbackKey) ??
      (tailKey ? testByModel.get(tailKey) : undefined)
    const testStale = isProbeStale(testInfo?.lastTestedAt ?? null)
    const displayInfo =
      displayByModel.get(resolvedKey) ??
      displayByModel.get(fallbackKey) ??
      (tailKey ? displayByModel.get(tailKey) : undefined)
    const recentError = recentErrorMap.get(`${source}:${model}`)
    return {
      model,
      displayName: displayInfo?.displayName ?? null,
      providerCode: row.providerCode ?? displayInfo?.providerCode ?? null,
      source,
      calls,
      externalCalls: toSafeCount(row.externalCalls),
      internalCalls: toSafeCount(row.internalCalls),
      successCalls,
      errors,
      errorRate,
      testCalls,
      ratedCalls,
      ratedErrors,
      ratedErrorRate,
      ratedP95LatencyMs,
      retryableErrors: toSafeCount(row.retryableErrors),
      tokens: toSafeCount(row.tokens),
      promptTokens: toSafeCount(row.promptTokens),
      completionTokens: toSafeCount(row.completionTokens),
      fiveMinVolume: tokens5m,
      tps5m: Number((tokens5m / 300).toFixed(3)),
      generationTps: generationTpsOf(row.generationTokens, row.generationMs),
      errorBreakdown: asBreakdown(row),
      avgLatencyMs: round0(toNullableNumber(row.avgLatencyMs)),
      p95LatencyMs,
      ttftP95Ms: round0(toNullableNumber(row.ttftP95Ms)),
      callShare: totalAggCalls > 0 ? calls / totalAggCalls : 0,
      lastCallAt: toIso(row.lastCallAt),
      lastHttpStatus: recentError?.httpStatus ?? null,
      lastError: recentError?.message ?? null,
      testStatus: testStale ? 'never' : (testInfo?.status ?? 'never'),
      lastTestedAt: testInfo?.lastTestedAt ?? null,
      testStale,
      grade,
      degraded: ratedCalls >= 3 && ((ratedErrorRate ?? 0) >= 0.2 || grade.tier === 'poor'),
    }
  })
  mappedRows.sort((a, b) => {
    if (a.degraded !== b.degraded) return a.degraded ? -1 : 1
    if (b.ratedErrors !== a.ratedErrors) return b.ratedErrors - a.ratedErrors
    if (b.ratedCalls !== a.ratedCalls) return b.ratedCalls - a.ratedCalls
    return a.model.localeCompare(b.model)
  })

  const overall = overallRes[0]
  const totalCalls = toSafeCount(overall?.calls)
  const totalErrors = toSafeCount(overall?.errors)
  const p95LatencyMs = round0(toNullableNumber(overall?.p95LatencyMs))
  const totalTestCalls = toSafeCount(overall?.testCalls)
  const totalTestErrors = toSafeCount(overall?.testErrors)
  const totalRatedCalls = toSafeCount(overall?.ratedCalls)
  const totalRatedErrors = toSafeCount(overall?.ratedErrors)
  const totalRatedErrorRate = ratio(totalRatedErrors, totalRatedCalls)
  const totalRatedP95LatencyMs = round0(toNullableNumber(overall?.ratedP95LatencyMs))
  const totalGrade = gradeRuntime({
    calls: totalRatedCalls,
    errors: totalRatedErrors,
    p95LatencyMs: totalRatedP95LatencyMs,
  })

  const seriesMap = new Map<string, { calls: number; errors: number }>()
  for (const row of seriesRes) {
    const label = String(row.bucket ?? '')
    if (!label) continue
    const acc = seriesMap.get(label) ?? { calls: 0, errors: 0 }
    acc.calls += toSafeCount(row.calls)
    acc.errors += toSafeCount(row.errors)
    seriesMap.set(label, acc)
  }
  const series = range.bucketLabels.map((bucket) => {
    const acc = seriesMap.get(bucket)
    const calls = acc?.calls ?? 0
    const errors = acc?.errors ?? 0
    return { bucket, calls, errors, errorRate: ratio(errors, calls) }
  })

  const rtSeriesMap = new Map<number, { calls: number; errors: number; tokens: number }>()
  for (const row of rtSeriesRes) {
    const minute = Math.trunc(toSafeCount(row.minute))
    const acc = rtSeriesMap.get(minute) ?? { calls: 0, errors: 0, tokens: 0 }
    acc.calls += toSafeCount(row.calls)
    acc.errors += toSafeCount(row.errors)
    acc.tokens += toSafeCount(row.tokens)
    rtSeriesMap.set(minute, acc)
  }
  const currentMinute = Math.floor(until.getTime() / 60_000)
  const realtimeSeries = Array.from({ length: 30 }, (_, index) => {
    const minute = currentMinute - 29 + index
    const acc = rtSeriesMap.get(minute)
    const calls = acc?.calls ?? 0
    const errors = acc?.errors ?? 0
    const tokens = acc?.tokens ?? 0
    return {
      bucket: shanghaiMinuteLabel(minute * 60_000),
      calls,
      errors,
      errorRate: ratio(errors, calls),
      tokens,
      qps: Number((calls / 60).toFixed(3)),
      tps: Number((tokens / 60).toFixed(3)),
    }
  })

  const rt = realtimeRes[0]
  const calls1m = toSafeCount(rt?.calls1m)
  const errors1m = toSafeCount(rt?.errors1m)
  const tokens1m = toSafeCount(rt?.tokens1m)
  const calls5m = toSafeCount(rt?.calls5m)
  const errors5m = toSafeCount(rt?.errors5m)
  const tokens5m = toSafeCount(rt?.tokens5m)
  const calls1h = toSafeCount(rt?.calls1h)
  const errors1h = toSafeCount(rt?.errors1h)
  const tokens1h = toSafeCount(rt?.tokens1h)
  const callsPrev1h = toSafeCount(rt?.callsPrev1h)
  const errorsPrev1h = toSafeCount(rt?.errorsPrev1h)
  const last1hRate = ratio(errors1h, calls1h)
  const prev1hRate = ratio(errorsPrev1h, callsPrev1h)

  const activeModels = new Set(mappedRows.map((r) => r.model)).size
  const degradedModels = new Set(mappedRows.filter((r) => r.degraded).map((r) => r.model)).size
  const errorModels = new Set(mappedRows.filter((r) => r.ratedErrors > 0).map((r) => r.model)).size
  const publicTests = [...publicTestByModel.values()]
  const freshTests = publicTests.map((v) => ({
    status: v.status,
    // 没有探测时间的旧状态不能算“当前失败”，否则历史脏状态会永久压住探测汇总。
    stale: !v.lastTestedAt || isProbeStale(v.lastTestedAt),
  }))
  const testStatuses = freshTests.filter((t) => !t.stale).map((t) => t.status)
  // “未测”与“历史结果过期”分开算：有历史 PASS/FAIL 但已超过有效期，不等于从未测过。
  const neverProbeCount = publicTests.filter((v) => v.status === 'never').length
  const staleProbeCount = publicTests.filter(
    (v) => v.status !== 'never' && (!v.lastTestedAt || isProbeStale(v.lastTestedAt)),
  ).length
  const latestTestedAt =
    [...publicTestByModel.values()]
      .map((v) => v.lastTestedAt)
      .filter((v): v is string => Boolean(v))
      .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null
  const buildScopeSplit = (scope: 'external' | 'internal'): LiveConnectivityScopeSplit => {
    const raw = (scopeRes.find((row) => String(row.scope) === scope) ?? {}) as Record<
      string,
      unknown
    >
    const scopeCalls = toSafeCount(raw.calls)
    const scopeErrors = toSafeCount(raw.errors)
    return {
      calls: scopeCalls,
      successCalls: toSafeCount(raw.successCalls),
      errors: scopeErrors,
      errorRate: ratio(scopeErrors, scopeCalls),
      retryableErrors: toSafeCount(raw.retryableErrors),
      tokens: toSafeCount(raw.tokens),
      promptTokens: toSafeCount(raw.promptTokens),
      completionTokens: toSafeCount(raw.completionTokens),
      errorBreakdown: asBreakdown(raw),
    }
  }
  const externalSplit = buildScopeSplit('external')
  const internalSplit = buildScopeSplit('internal')

  return {
    generatedAt: until.toISOString(),
    window: range.window,
    since: range.sinceIso,
    until: range.untilIso,
    summary: {
      calls: totalCalls,
      externalCalls: toSafeCount(overall?.externalCalls),
      internalCalls: toSafeCount(overall?.internalCalls),
      successCalls: toSafeCount(overall?.successCalls),
      errors: totalErrors,
      errorRate: ratio(totalErrors, totalCalls),
      testCalls: totalTestCalls,
      testErrors: totalTestErrors,
      ratedCalls: totalRatedCalls,
      ratedErrors: totalRatedErrors,
      ratedErrorRate: totalRatedErrorRate,
      ratedP95LatencyMs: totalRatedP95LatencyMs,
      external: externalSplit,
      internal: internalSplit,
      retryableErrors: toSafeCount(overall?.retryableErrors),
      tokens: toSafeCount(overall?.tokens),
      promptTokens: toSafeCount(overall?.promptTokens),
      completionTokens: toSafeCount(overall?.completionTokens),
      avgGenerationTps: generationTpsOf(overall?.generationTokens, overall?.generationMs),
      avgLatencyMs: round0(toNullableNumber(overall?.avgLatencyMs)),
      p95LatencyMs,
      ttftP95Ms: round0(toNullableNumber(overall?.ttftP95Ms)),
      errorBreakdown: asBreakdown(overall ?? {}),
      activeModels,
      degradedModels,
      errorModels,
      realtime1m: {
        calls: calls1m,
        errors: errors1m,
        errorRate: ratio(errors1m, calls1m),
        tokens: tokens1m,
        qps: Number((calls1m / 60).toFixed(3)),
        rpm: calls1m,
        tps: Number((tokens1m / 60).toFixed(3)),
      },
      realtime5m: {
        calls: calls5m,
        errors: errors5m,
        errorRate: ratio(errors5m, calls5m),
        tokens: tokens5m,
        qps: Number((calls5m / 300).toFixed(3)),
        rpm: Number((calls5m / 5).toFixed(2)),
        tps: Number((tokens5m / 300).toFixed(3)),
      },
      lastCallAt: toIso(overall?.lastCallAt),
      lastSuccessAt: toIso(overall?.lastSuccessAt),
      lastErrorAt: toIso(overall?.lastErrorAt),
      last1h: { calls: calls1h, errors: errors1h, errorRate: last1hRate, tokens: tokens1h },
      previous1h: { calls: callsPrev1h, errors: errorsPrev1h, errorRate: prev1hRate },
      errorRateDelta: last1hRate !== null && prev1hRate !== null ? last1hRate - prev1hRate : null,
      testSummary: {
        totalModels: publicTestByModel.size,
        pass: testStatuses.filter((status) => status === 'PASS').length,
        fail: testStatuses.filter((status) => status === 'FAIL').length,
        never: neverProbeCount,
        stale: staleProbeCount,
        lastTestedAt: latestTestedAt,
      },
      grade: totalGrade,
    },
    series,
    realtimeSeries,
    rows: mappedRows,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
