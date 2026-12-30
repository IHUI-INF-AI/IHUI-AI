// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/ops-wallboard/* 生产在线端监控大屏数据聚合(2026-10-16 立)。
 *
 * 端点清单(注册前缀 /api/admin):
 * 1. GET /ops-wallboard/overview — 一次快照:主机/服务矩阵/HTTP 流量/PG/Redis/AI/业务/告警/事件
 * 2. GET /ops-wallboard/trend?minutes=90&step=30 — 区间序列(QPS/错误率/P95/CPU/内存 + 今日分时调用)
 *
 * 数据源三路,每路独立降级(单路失败只留 null,不拖垮整块 payload):
 *  - Prometheus(默认 http://127.0.0.1:8815,PROMETHEUS_URL 可覆盖,与 prometheus.yml 的
 *    原生部署端口一致)
 *  - Alertmanager(默认 http://127.0.0.1:9093,ALERTMANAGER_URL 可覆盖)
 *  - 业务库 dbRead(users/orders/api_logs/llm_call_logs/monitor_alerts/system_events)
 *
 * 复用模式参考 apps/api/src/routes/admin/relay-stats.ts(Asia/Shanghai 日界 + percentile_cont
 * 聚合)与 deploy/saas/admin-api/src/routes/metrics.ts(promQuery 封装 + 超时降级 null)。
 */
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { bizDayKey, bizDayStartUtc } from '../utils/biz-day.js'
import { z } from 'zod'
import { desc, eq, gte, lte, sql, and } from 'drizzle-orm'
import { dbRead } from '../db/index.js'
import {
  apiLogs,
  llmCallLogs,
  monitorAlerts,
  orders,
  signInRecords,
  systemEvents,
  users,
} from '@ihui/database'
import { shiftDate, todayString } from '../utils/checkin-helpers.js'
import { PAYMENT_METHOD_LABELS } from '@ihui/shared/constants/payment'
import { success, error } from '../utils/response.js'
import { requireAdminWithoutTotp } from '../plugins/require-permission.js'
import { sumRelayCostCentsSql } from '../services/relay-cost.js'
import {
  externalLlmCallCondition,
  notInternalUserSql,
} from '../services/external-business-scope.js'
import type { EdgeLegKey, EdgeLegSample, EdgeStats } from '../services/edge-access.js'
import { edgeSeries, latestEdgeSnapshot } from '../services/edge-access.js'
import { getTrafficLiveSnapshot } from '../services/traffic-stats-service.js'
import {
  getPageUsageLiveSnapshot,
  type PageHourlyRow,
  type PageUsageLiveRow,
  type PlatformUsageLiveRow,
  type ScopeUsageLiveRow,
} from '../db/visit-tracking-queries.js'
import { getEngagementLiveSnapshot } from '../services/engagement-stats-service.js'
import { getAudienceLiveSnapshot } from '../services/audience-stats-service.js'
import {
  getSessionQualityLiveSnapshot,
  type SessionQualitySnapshot,
} from '../services/session-quality-stats-service.js'
import {
  getVisitSourceLiveSnapshot,
  type VisitSourceSnapshot,
} from '../services/visit-source-stats-service.js'
import {
  getVisitTransitionLiveSnapshot,
  type VisitTransitionSnapshot,
} from '../services/visit-transition-stats-service.js'
import { getRelayPoolLiveSnapshot } from '../services/relay-pool-stats-service.js'
import { keepaliveIdleDays } from '../services/relay-account-pool-scheduler.js'
import {
  getPageDwellLiveSnapshot,
  type PageDwellLiveRow,
} from '../services/page-dwell-stats-service.js'
import {
  collectDirectHostSnapshot,
  directHostHistoryRange,
  recordDirectHostSample,
} from '../services/direct-host-metrics.js'
import { collectServiceHealth } from '../services/monitoring-health.js'
import { parseRedisInfo, redisInfoNumber } from '../utils/redis-info.js'

const EXTERNAL_LLM_CALL = externalLlmCallCondition(llmCallLogs.metadata, llmCallLogs.userId)

// ===== 可观测数据源端点(环境变量可覆盖;默认值 = Windows 原生部署实况)=====
const PROMETHEUS_URL = (process.env.PROMETHEUS_URL ?? 'http://127.0.0.1:8815').replace(/\/$/, '')
const ALERTMANAGER_URL = (process.env.ALERTMANAGER_URL ?? 'http://127.0.0.1:9093').replace(
  /\/$/,
  '',
)
/** 告警桥自身暴露的 Prometheus 文本指标;Prometheus 停机时直接读取它,不把有数据的格子留空。 */
const BRIDGE_METRICS_URL = process.env.ALERT_BRIDGE_METRICS_URL ?? 'http://127.0.0.1:9096/metrics'
/** 单次探测超时:大屏每 5s 轮询,任一数据源卡住都不得拖到下一轮。 */
const FETCH_TIMEOUT_MS = 5000
/** 业务库聚合口径的主库名(PG exporter 的 datname 标签值)。 */
const PRIMARY_DB_LABEL = 'ihui_dev'

/**
 * 已退役停用的 IHUI 服务名单(逗号分隔,大小写不敏感)。
 * 2026-10 僵尸服务清理时 IHUI-OLLAMA 已 Disabled,但 windows_exporter 的
 * windows_service_state 只反映运行状态(停用服务同样上报 stopped),无法从指标
 * 区分「主动停用」与「异常停止」。若不排除,健康度分母恒含停用服务 ⇒ 大屏状态灯
 * 与「存在告警」判定恒黄。名单按实际拓扑经环境变量覆盖。
 */
const RETIRED_SERVICES = new Set(
  (process.env.OPS_WALLBOARD_RETIRED_SERVICES ?? 'IHUI-OLLAMA')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean),
)

// ===== Prometheus 读取封装(取不到一律 null,禁止抛出拖垮整块)=====
interface PromSample {
  metric: Record<string, string>
  value: [number, string]
}
interface PromRangeSample {
  metric: Record<string, string>
  values: Array<[number, string]>
}

async function promQuery(query: string): Promise<PromSample[] | null> {
  try {
    const url = `${PROMETHEUS_URL}/api/v1/query?query=${encodeURIComponent(query)}`
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
    if (!res.ok) return null
    const body = (await res.json()) as { status?: string; data?: { result?: PromSample[] } }
    if (body.status !== 'success' || !Array.isArray(body.data?.result)) return null
    return body.data.result
  } catch {
    return null
  }
}

async function promRange(
  query: string,
  start: number,
  end: number,
  step: number,
): Promise<PromRangeSample[] | null> {
  try {
    const params = new URLSearchParams({
      query,
      start: String(start),
      end: String(end),
      step: String(step),
    })
    const res = await fetch(`${PROMETHEUS_URL}/api/v1/query_range?${params}`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!res.ok) return null
    const body = (await res.json()) as {
      status?: string
      data?: { result?: PromRangeSample[] }
    }
    if (body.status !== 'success' || !Array.isArray(body.data?.result)) return null
    return body.data.result
  } catch {
    return null
  }
}

function sampleNum(s: PromSample | undefined): number | null {
  if (!s) return null
  const v = Number(s.value?.[1])
  return Number.isFinite(v) ? v : null
}

function firstNum(list: PromSample[] | null): number | null {
  return sampleNum(list?.[0])
}

/** 百分比保留两位;无样本(SQL 聚合出 NULL)一律落 null ——
 *  「今天还没有请求」写成 0.00% 会被大屏读成「零错误率」,那是 §0.3 禁止的顶替。 */
function pct2(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(2)) : null
}

/** int8 聚合(pg 驱动按字符串回传)统一收口成响应契约的 number;缺失 → 0。
 *  聚合列一律 `::bigint`(不落 `::int`),避免当日 token/金额超 2^31 时整块 500。 */
function aggNum(v: number | string | null | undefined): number {
  return Number(v ?? 0)
}

/** 原始 SQL 行是 unknown,收口后再走 aggNum,避免 any。 */
function aggUnknown(v: unknown): number {
  return typeof v === 'string' || typeof v === 'number' ? aggNum(v) : 0
}

/** 同上,但「没量到」保持 null(错误率/延迟/7 日活跃的未判定语义)。 */
function aggNumOrNull(v: number | string | null | undefined): number | null {
  return v === null || v === undefined ? null : Number(v)
}

/** range 序列 → [[epochMs, value], …],值不合法的点直接丢弃。 */
function rangeToSeries(list: PromRangeSample[] | null): Array<[number, number]> {
  const s = list?.[0]
  if (!s?.values) return []
  const out: Array<[number, number]> = []
  for (const [ts, raw] of s.values) {
    const v = Number(raw)
    if (Number.isFinite(v)) out.push([Math.round(ts * 1000), v])
  }
  return out
}

// 业务日界唯一出口在 utils/biz-day.ts(守门 246 拦第二份副本)

/** 上海日界的 YYYY-MM-DD 日期串(daysAgo=0 即上海今天)。与 usersTodayNew 同口径:
 *  新增用户按上海日界切分,增长曲线若按 UTC 切日,16:00 后的注册会被算进"明天",
 *  与同一张屏上的「今日新增」读数自相矛盾。算法本体在 utils/biz-day.ts(守门 246 拦第二份)。 */
function bizDayKeyAgo(daysAgo = 0): string {
  return bizDayKey(bizDayStartUtc(daysAgo))
}

// ===== 各数据面聚合(每块独立 try/catch ⇒ 失败置 null)=====

interface HostSnapshot {
  cpuPct: number | null
  memTotalBytes: number | null
  memFreeBytes: number | null
  memPct: number | null
  disks: Array<{ volume: string; sizeBytes: number; freeBytes: number; usedPct: number }>
  netRxBytesPerSec: number | null
  netTxBytesPerSec: number | null
  bootTimeEpochSec: number | null
}

async function buildHost(): Promise<HostSnapshot | null> {
  let prom: HostSnapshot | null = null
  try {
    const [cpu, memTotal, memFree, diskSize, diskFree, netRx, netTx, boot] = await Promise.all([
      promQuery(
        '100 * (1 - sum(rate(windows_cpu_time_total{mode="idle"}[2m])) / clamp_min(sum(rate(windows_cpu_time_total[2m])), 0.000001))',
      ),
      promQuery('windows_cs_physical_memory_bytes'),
      promQuery('windows_memory_physical_free_bytes'),
      promQuery('windows_logical_disk_size_bytes'),
      promQuery('windows_logical_disk_free_bytes'),
      promQuery('sum(rate(windows_net_bytes_received_total[2m]))'),
      promQuery('sum(rate(windows_net_bytes_sent_total[2m]))'),
      promQuery('windows_system_boot_time_timestamp_seconds'),
    ])
    const memTotalBytes = firstNum(memTotal)
    const memFreeBytes = firstNum(memFree)
    // 卷标合成:size/free 两族按 volume 标签对齐,只保留 `C:` 形态的真分区
    const freeByVolume = new Map<string, number>()
    for (const s of diskFree ?? []) {
      const vol = s.metric?.volume
      const v = sampleNum(s)
      if (vol && v !== null) freeByVolume.set(vol, v)
    }
    const disks: HostSnapshot['disks'] = []
    for (const s of diskSize ?? []) {
      const vol = s.metric?.volume ?? ''
      const sizeBytes = sampleNum(s)
      if (!/^[A-Za-z]:$/.test(vol) || sizeBytes === null || sizeBytes <= 0) continue
      const freeBytes = freeByVolume.get(vol) ?? 0
      disks.push({
        volume: vol,
        sizeBytes,
        freeBytes,
        usedPct: Number((((sizeBytes - freeBytes) / sizeBytes) * 100).toFixed(2)),
      })
    }
    disks.sort((a, b) => a.volume.localeCompare(b.volume))
    prom = {
      cpuPct: firstNum(cpu) !== null ? Number(firstNum(cpu)!.toFixed(2)) : null,
      memTotalBytes,
      memFreeBytes,
      memPct:
        memTotalBytes && memFreeBytes !== null
          ? Number((((memTotalBytes - memFreeBytes) / memTotalBytes) * 100).toFixed(2))
          : null,
      disks,
      netRxBytesPerSec: firstNum(netRx),
      netTxBytesPerSec: firstNum(netTx),
      bootTimeEpochSec: firstNum(boot),
    }
  } catch {
    prom = null
  }
  if (prom && (prom.cpuPct !== null || prom.memTotalBytes !== null || prom.disks.length > 0)) {
    return prom
  }
  return buildHostDirect()
}

/** Prometheus 停机时直接向本机系统接口采样,并记入进程内历史供趋势回放。 */
async function buildHostDirect(): Promise<HostSnapshot | null> {
  try {
    const snap = await collectDirectHostSnapshot()
    recordDirectHostSample({ ts: Date.now(), cpuPct: snap.cpuPct, memPct: snap.memPct })
    return snap
  } catch {
    return null
  }
}

interface ServicesSnapshot {
  windows: Array<{ name: string; state: string; retired: boolean }>
  targets: Array<{ job: string; instance: string; up: number | null }>
  windowsTotal: number
  windowsRunning: number
  /** 非退役服务总数(健康度分母;退役服务见 RETIRED_SERVICES) */
  windowsExpectedTotal: number
  targetsTotal: number
  targetsUp: number
}

async function buildServices(server: FastifyInstance): Promise<ServicesSnapshot | null> {
  let prom: ServicesSnapshot | null = null
  try {
    // `== 1` 只保留"当前处于该状态"的样本(exporter 对每个状态各发一条 0/1)
    const [svc, targets] = await Promise.all([
      promQuery('windows_service_state{name=~"(?i).*ihui.*"} == 1'),
      promQuery('up'),
    ])
    const windows = (svc ?? [])
      .map((s) => ({
        name: s.metric?.name ?? '',
        state: s.metric?.state ?? 'unknown',
        retired: RETIRED_SERVICES.has((s.metric?.name ?? '').toUpperCase()),
      }))
      .filter((s) => s.name)
      .sort((a, b) => a.name.localeCompare(b.name))
    const targetList = (targets ?? [])
      .map((s) => ({
        job: s.metric?.job ?? '',
        instance: s.metric?.instance ?? '',
        // 取不到样本 ⇒ null(未判定),不得 `?? 0`:0 在大屏上会把「从没上报过的目标」
        // 画成红色「down」,那是把「没量到」冒充成「量到了坏结论」。
        up: sampleNum(s),
      }))
      .filter((t) => t.job)
      .sort((a, b) => a.job.localeCompare(b.job))
    prom = {
      windows,
      targets: targetList,
      windowsTotal: windows.length,
      windowsRunning: windows.filter((w) => w.state === 'running' && !w.retired).length,
      windowsExpectedTotal: windows.filter((w) => !w.retired).length,
      targetsTotal: targetList.length,
      targetsUp: targetList.filter((t) => t.up === 1).length,
    }
  } catch {
    prom = null
  }
  if (prom && (prom.windows.length > 0 || prom.targets.length > 0)) return prom
  return buildServicesDirect(server)
}

/** Prometheus 停机时用进程内健康探活填充服务矩阵,不伪造 0/0。 */
async function buildServicesDirect(server: FastifyInstance): Promise<ServicesSnapshot | null> {
  try {
    const health = await collectServiceHealth(server)
    const windows = health
      .map((h) => ({
        name: h.name,
        state: h.status === 'running' || h.status === 'healthy' ? 'running' : 'stopped',
        retired: false,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
    const targets = health
      .map((h) => ({
        job: h.name,
        instance: '127.0.0.1',
        up: h.status === 'running' || h.status === 'healthy' ? 1 : 0,
      }))
      .sort((a, b) => a.job.localeCompare(b.job))
    return {
      windows,
      targets,
      windowsTotal: windows.length,
      windowsRunning: windows.filter((w) => w.state === 'running').length,
      windowsExpectedTotal: windows.length,
      targetsTotal: targets.length,
      targetsUp: targets.filter((t) => t.up === 1).length,
    }
  } catch {
    return null
  }
}

interface HttpSnapshot {
  qps: number | null
  errRate: number | null
  p95ApiMs: number | null
  p95AiMs: number | null
  statusRates: Array<{ klass: string; rate: number }>
  uptimeSeconds: Array<{ job: string; seconds: number }>
  wsConnections: number | null
  activeConnections: number | null
}

async function buildHttp(server: FastifyInstance): Promise<HttpSnapshot | null> {
  let prom: HttpSnapshot | null = null
  try {
    // 2026-10-25:原先这里还查 `ihui_llm_active_sessions`。该 gauge 在 ai-service 侧
    // 已随"死 gauge 摘除"退役(生产零调用,面板恒空),墙板是最后一处残留消费点 ⇒
    // 一并摘掉,否则大屏把"指标已不存在"画成"会话数为零"。号池健康已由
    // `ihui_llm_pool_leg_*` 族承载,见 /admin/monitor/panels 的「号池冷却中的腿数」。
    const [qps, errRate, p95Api, p95Ai, statusDist, uptime, ws, active] = await Promise.all([
      promQuery('sum(rate(http_requests_total[5m]))'),
      promQuery(
        'sum(rate(http_requests_by_status{status=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_by_status[5m])), 0.000001)',
      ),
      promQuery(
        'histogram_quantile(0.95, sum by (le) (rate(http_response_time_ms_bucket{job="api"}[5m])))',
      ),
      promQuery(
        'histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="ai-service"}[5m]))) * 1000',
      ),
      promQuery('sum by (status) (rate(http_requests_by_status[5m]))'),
      promQuery('process_uptime_seconds'),
      promQuery('websocket_connections'),
      promQuery('active_connections'),
    ])
    // 状态码 → 2xx/3xx/4xx/5xx 分桶
    const buckets = new Map<string, number>()
    for (const s of statusDist ?? []) {
      const code = s.metric?.status ?? ''
      const rate = sampleNum(s) ?? 0
      const klass = /^\d{3}$/.test(code) ? `${code[0]}xx` : 'other'
      buckets.set(klass, (buckets.get(klass) ?? 0) + rate)
    }
    prom = {
      qps: firstNum(qps),
      errRate: firstNum(errRate),
      p95ApiMs: firstNum(p95Api),
      p95AiMs: firstNum(p95Ai),
      statusRates: [...buckets.entries()]
        .map(([klass, rate]) => ({ klass, rate: Number(rate.toFixed(4)) }))
        .sort((a, b) => a.klass.localeCompare(b.klass)),
      uptimeSeconds: (uptime ?? [])
        .filter((s) => s.metric?.job)
        .map((s) => ({ job: s.metric.job!, seconds: sampleNum(s) ?? 0 })),
      wsConnections: firstNum(ws),
      activeConnections: firstNum(active),
    }
  } catch {
    prom = null
  }
  if (prom && (prom.qps !== null || prom.errRate !== null || prom.p95ApiMs !== null)) return prom
  return buildHttpDirect(server)
}

/** Prometheus 不可达时的接口流量直连兜底:api_logs 最近 5 分钟 + 进程内连接 gauge。 */
async function buildHttpDirect(server: FastifyInstance): Promise<HttpSnapshot | null> {
  try {
    const windowSeconds = 5 * 60
    const rows = (await dbRead.execute(sql`
      select
        count(*)::bigint as total,
        (count(*) filter (where status_code >= 500))::bigint as err,
        percentile_cont(0.95) within group (order by duration) as p95
      from api_logs
      where created_at >= now() - interval '5 minutes'
    `)) as unknown as Array<Record<string, unknown>>
    const row = Array.isArray(rows) ? rows[0] : undefined
    const total = aggUnknown(row?.total)
    const err = aggUnknown(row?.err)
    const p95Raw = row?.p95
    const p95ApiMs =
      p95Raw === null || p95Raw === undefined
        ? null
        : Number.isFinite(Number(p95Raw))
          ? Number(p95Raw)
          : null

    let statusRates: HttpSnapshot['statusRates'] = []
    try {
      const statusRows = (await dbRead.execute(sql`
        select status_code, count(*)::bigint as c
        from api_logs
        where created_at >= now() - interval '5 minutes'
        group by status_code
      `)) as unknown as Array<Record<string, unknown>>
      const buckets = new Map<string, number>()
      for (const r of Array.isArray(statusRows) ? statusRows : []) {
        const code = Number(r.status_code)
        if (!Number.isFinite(code)) continue
        const klass = `${Math.trunc(code / 100)}xx`
        buckets.set(klass, (buckets.get(klass) ?? 0) + aggUnknown(r.c) / windowSeconds)
      }
      statusRates = [...buckets.entries()]
        .map(([klass, rate]) => ({ klass, rate: Number(rate.toFixed(4)) }))
        .sort((a, b) => a.klass.localeCompare(b.klass))
    } catch {
      statusRates = []
    }

    let p95AiMs: number | null = null
    try {
      const aiRows = (await dbRead.execute(sql`
        select percentile_cont(0.95) within group (order by latency_ms) as p95
        from llm_call_logs
        where created_at >= now() - interval '5 minutes'
      `)) as unknown as Array<Record<string, unknown>>
      const aiRow = Array.isArray(aiRows) ? aiRows[0] : undefined
      const raw = aiRow?.p95
      if (raw !== null && raw !== undefined && Number.isFinite(Number(raw))) {
        p95AiMs = Number(raw)
      }
    } catch {
      p95AiMs = null
    }

    const metrics = (
      server as unknown as {
        metrics?: { activeConnections?: number; websocketConnections?: number }
      }
    ).metrics
    return {
      qps: Number((total / windowSeconds).toFixed(4)),
      errRate: total > 0 ? Number((err / total).toFixed(4)) : null,
      p95ApiMs,
      p95AiMs,
      statusRates,
      uptimeSeconds: [{ job: 'api', seconds: Math.round(process.uptime()) }],
      wsConnections:
        typeof metrics?.websocketConnections === 'number' ? metrics.websocketConnections : null,
      activeConnections:
        typeof metrics?.activeConnections === 'number' ? metrics.activeConnections : null,
    }
  } catch {
    return null
  }
}

interface RedisSnapshot {
  clients: number | null
  memUsedBytes: number | null
  memMaxBytes: number | null
  keys: number | null
  hitRatio: number | null
  opsPerSec: number | null
  evicted: number | null
  uptimeSeconds: number | null
}

async function buildRedis(server: FastifyInstance): Promise<RedisSnapshot | null> {
  let prom: RedisSnapshot | null = null
  try {
    const [clients, memUsed, memMax, keys, hits, misses, ops, evicted, uptime] = await Promise.all([
      promQuery('redis_connected_clients'),
      promQuery('redis_memory_used_bytes'),
      promQuery('redis_memory_max_bytes'),
      promQuery('sum(redis_db_keys)'),
      promQuery('redis_keyspace_hits_total'),
      promQuery('redis_keyspace_misses_total'),
      promQuery('rate(redis_commands_processed_total[5m])'),
      promQuery('redis_evicted_keys_total'),
      promQuery('redis_uptime_in_seconds'),
    ])
    const h = firstNum(hits)
    const m = firstNum(misses)
    prom = {
      clients: firstNum(clients),
      memUsedBytes: firstNum(memUsed),
      memMaxBytes: firstNum(memMax),
      keys: firstNum(keys),
      hitRatio: h !== null && m !== null ? Number((h / Math.max(h + m, 1)).toFixed(4)) : null,
      opsPerSec: firstNum(ops),
      evicted: firstNum(evicted),
      uptimeSeconds: firstNum(uptime),
    }
  } catch {
    prom = null
  }
  if (prom && (prom.clients !== null || prom.memUsedBytes !== null || prom.keys !== null)) {
    return prom
  }
  return buildRedisDirect(server)
}

/** Prometheus 不可达时直接读 Redis INFO,与 /admin/monitor/redis 同口径。 */
async function buildRedisDirect(server: FastifyInstance): Promise<RedisSnapshot | null> {
  try {
    const client = (
      server as FastifyInstance & {
        redis?: { info: (section?: string) => Promise<string> }
      }
    ).redis
    if (!client || typeof client.info !== 'function') return null
    const parsed = parseRedisInfo(String(await client.info('all')))
    const n = (section: string, key: string): number | null => redisInfoNumber(parsed, section, key)
    const hits = n('Stats', 'keyspace_hits')
    const misses = n('Stats', 'keyspace_misses')
    const keyspace = parsed['Keyspace'] ?? {}
    let keys: number | null = null
    for (const line of Object.values(keyspace)) {
      const m = line.match(/keys=(\d+)/)
      if (!m) continue
      keys = (keys ?? 0) + (Number.parseInt(m[1] ?? '', 10) || 0)
    }
    return {
      clients: n('Clients', 'connected_clients'),
      memUsedBytes: n('Memory', 'used_memory'),
      memMaxBytes: n('Memory', 'maxmemory'),
      keys,
      hitRatio:
        hits !== null && misses !== null
          ? Number((hits / Math.max(hits + misses, 1)).toFixed(4))
          : null,
      opsPerSec: n('Stats', 'instantaneous_ops_per_sec'),
      evicted: n('Stats', 'evicted_keys'),
      uptimeSeconds: n('Server', 'uptime_in_seconds'),
    }
  } catch {
    return null
  }
}

interface PgSnapshot {
  backends: number | null
  sizeBytes: number | null
  hitRatio: number | null
  commitPerSec: number | null
  tupReturnedPerSec: number | null
  tupFetchedPerSec: number | null
}

async function buildPg(): Promise<PgSnapshot | null> {
  let prom: PgSnapshot | null = null
  try {
    const sel = `datname="${PRIMARY_DB_LABEL}"`
    const [backends, size, hits, reads, commit, returned, fetched] = await Promise.all([
      promQuery(`pg_stat_database_numbackends{${sel}}`),
      promQuery(`pg_database_size_bytes{${sel}}`),
      promQuery(`pg_stat_database_blks_hit{${sel}}`),
      promQuery(`pg_stat_database_blks_read{${sel}}`),
      promQuery(`rate(pg_stat_database_xact_commit{${sel}}[5m])`),
      promQuery(`rate(pg_stat_database_tup_returned{${sel}}[5m])`),
      promQuery(`rate(pg_stat_database_tup_fetched{${sel}}[5m])`),
    ])
    const h = firstNum(hits)
    const r = firstNum(reads)
    prom = {
      backends: firstNum(backends),
      sizeBytes: firstNum(size),
      hitRatio: h !== null && r !== null ? Number((h / Math.max(h + r, 1)).toFixed(4)) : null,
      commitPerSec: firstNum(commit),
      tupReturnedPerSec: firstNum(returned),
      tupFetchedPerSec: firstNum(fetched),
    }
  } catch {
    prom = null
  }
  if (prom && (prom.backends !== null || prom.sizeBytes !== null)) return prom
  return buildPgDirect()
}

let lastPgDirectSample: {
  at: number
  commit: number
  returned: number
  fetched: number
} | null = null

/** Prometheus 不可达时直接读 PostgreSQL 系统视图;速率靠前后两次轮询差分。 */
async function buildPgDirect(): Promise<PgSnapshot | null> {
  try {
    const rows = (await dbRead.execute(sql`
      select
        (select count(*)::bigint from pg_stat_activity where datname = current_database()) as backends,
        pg_database_size(current_database())::bigint as size_bytes,
        d.blks_hit,
        d.blks_read,
        d.xact_commit,
        d.tup_returned,
        d.tup_fetched
      from pg_stat_database d
      where d.datname = current_database()
      limit 1
    `)) as unknown as Array<Record<string, unknown>>
    const row = Array.isArray(rows) ? rows[0] : undefined
    if (!row) return null
    const numOrNull = (v: unknown): number | null => {
      if (v === null || v === undefined) return null
      const n = Number(v)
      return Number.isFinite(n) ? n : null
    }
    const backends = numOrNull(row.backends)
    const sizeBytes = numOrNull(row.size_bytes)
    const hit = numOrNull(row.blks_hit)
    const read = numOrNull(row.blks_read)
    const commit = numOrNull(row.xact_commit) ?? 0
    const returned = numOrNull(row.tup_returned) ?? 0
    const fetched = numOrNull(row.tup_fetched) ?? 0
    const now = Date.now()
    let baseline = lastPgDirectSample
    let cur = { at: now, commit, returned, fetched }
    // 进程内首次采样没有上一轮基线:隔 300ms 再读一次计数器,首屏就能给出真实速率。
    if (!baseline) {
      await new Promise((resolve) => setTimeout(resolve, 300))
      const again = (await dbRead.execute(sql`
        select xact_commit, tup_returned, tup_fetched
        from pg_stat_database
        where datname = current_database()
        limit 1
      `)) as unknown as Array<Record<string, unknown>>
      const second = Array.isArray(again) ? again[0] : undefined
      const commit2 = numOrNull(second?.xact_commit)
      const returned2 = numOrNull(second?.tup_returned)
      const fetched2 = numOrNull(second?.tup_fetched)
      if (commit2 !== null && returned2 !== null && fetched2 !== null) {
        baseline = cur
        cur = { at: Date.now(), commit: commit2, returned: returned2, fetched: fetched2 }
      }
    }
    let commitPerSec: number | null = null
    let tupReturnedPerSec: number | null = null
    let tupFetchedPerSec: number | null = null
    if (baseline && cur.at > baseline.at) {
      const dt = (cur.at - baseline.at) / 1000
      if (cur.commit >= baseline.commit) {
        commitPerSec = Number(((cur.commit - baseline.commit) / dt).toFixed(4))
      }
      if (cur.returned >= baseline.returned) {
        tupReturnedPerSec = Number(((cur.returned - baseline.returned) / dt).toFixed(4))
      }
      if (cur.fetched >= baseline.fetched) {
        tupFetchedPerSec = Number(((cur.fetched - baseline.fetched) / dt).toFixed(4))
      }
    }
    lastPgDirectSample = cur
    return {
      backends,
      sizeBytes,
      hitRatio:
        hit !== null && read !== null ? Number((hit / Math.max(hit + read, 1)).toFixed(4)) : null,
      commitPerSec,
      tupReturnedPerSec,
      tupFetchedPerSec,
    }
  } catch {
    return null
  }
}

interface BridgeSnapshot {
  alertsReceived: number | null
  mailDelivered: number | null
  mailUndelivered: boolean | null
  dedupSuppressed: number | null
}

/** Prometheus 停机时直读告警桥 /metrics,解析其四个核心指标(取不到保持 null,不折成 0)。 */
async function readBridgeMetricsDirect(): Promise<BridgeSnapshot | null> {
  try {
    const res = await fetch(BRIDGE_METRICS_URL, { signal: AbortSignal.timeout(2000) })
    if (!res.ok) return null
    const text = await res.text()
    const metric = (name: string): number | null => {
      const m = text.match(new RegExp(`^${name}(?:\\{[^}]*\\})?\\s+(\\S+)`, 'm'))
      if (!m) return null
      const n = Number(m[1])
      return Number.isFinite(n) ? n : null
    }
    const recv = metric('ihui_alertbridge_alerts_received_total')
    const delivered = metric('ihui_alertbridge_mail_alerts_delivered_total')
    const undelivered = metric('ihui_alertbridge_mail_undelivered')
    const suppressed = metric('ihui_alertbridge_alerts_dedup_suppressed_total')
    if (recv === null && delivered === null && undelivered === null && suppressed === null) {
      return null
    }
    return {
      alertsReceived: recv,
      mailDelivered: delivered,
      mailUndelivered: undelivered !== null ? undelivered === 1 : null,
      dedupSuppressed: suppressed,
    }
  } catch {
    return null
  }
}

async function buildBridge(): Promise<BridgeSnapshot | null> {
  try {
    const [recv, delivered, undelivered, suppressed] = await Promise.all([
      promQuery('ihui_alertbridge_alerts_received_total'),
      promQuery('ihui_alertbridge_mail_alerts_delivered_total'),
      promQuery('ihui_alertbridge_mail_undelivered'),
      promQuery('ihui_alertbridge_alerts_dedup_suppressed_total'),
    ])
    const undeliveredRaw = firstNum(undelivered)
    const fromProm: BridgeSnapshot = {
      alertsReceived: firstNum(recv),
      mailDelivered: firstNum(delivered),
      mailUndelivered: undeliveredRaw !== null ? undeliveredRaw === 1 : null,
      dedupSuppressed: firstNum(suppressed),
    }
    if (
      fromProm.alertsReceived !== null &&
      fromProm.mailDelivered !== null &&
      fromProm.mailUndelivered !== null &&
      fromProm.dedupSuppressed !== null
    ) {
      return fromProm
    }
    const direct = await readBridgeMetricsDirect()
    if (!direct) return fromProm
    return {
      alertsReceived: fromProm.alertsReceived ?? direct.alertsReceived,
      mailDelivered: fromProm.mailDelivered ?? direct.mailDelivered,
      mailUndelivered: fromProm.mailUndelivered ?? direct.mailUndelivered,
      dedupSuppressed: fromProm.dedupSuppressed ?? direct.dedupSuppressed,
    }
  } catch {
    return null
  }
}

// ===== 访客与机器人 / AI 号池(2026-10-23 立:把面板盘里的关键数字直接搬上大屏)=====
/**
 * 这两块**现算**,不读 Prometheus gauge(2026-10-23 改:机主要"实时",不要小时级)。
 *  - 访客块:`getTrafficLiveSnapshot()` —— 直接对 `api_logs` 跑 24h/1h 总计 +
 *    24h 按 UA 分组三条 SQL(实测合计 ≈ 46 ms,走 `api_logs_created_at_idx`),
 *    带 5 秒进程内缓存 ⇒ 大屏 5 秒轮询拿到的就是 5 秒内的真值,且 **api 重启不归零**。
 *  - 号池块:`getRelayPoolLiveSnapshot()` —— 直接读 `ai_relay_key_pool` /
 *    `ai_relay_account_pool`(运营级小表),同样 5 秒缓存,不受 5 分钟 gauge 节奏影响。
 * 两块都:取不到/查询失败一律 null(渲染"—"),**不折成 0**;`aggregationAgeSec`
 * 现在报的是"这份快照距今多少秒"(0..5),不再是"上一次小时级刷新距今"。
 */
interface TrafficSnapshot {
  /** 近 24h PV / UV(api_logs 口径) */
  pv24h: number | null
  uv24h: number | null
  /** 近 1h PV / UV */
  pv1h: number | null
  uv1h: number | null
  /** 近 24h 真人(首方 + 人浏览器)PV 与自动化 PV */
  humanPv24h: number | null
  botPv24h: number | null
  /** 各客户端族近 24h PV(降序) */
  families: Array<{ family: string; pv: number }>
  /** 这份快照距今多少秒(0..TTL);null = 快照取不到,整块不可用 */
  aggregationAgeSec: number | null
  /** true = 族分解被 UA 种类预算截断,族值只是下界 */
  truncated: boolean | null
  /** 族分解预算前的 UA 种类观测总数(与 `truncated` 成对;null = 快照取不到) */
  uaKindsTotal: number | null
  /**
   * 近 24h 页面访问排行(visit_logs 口径,最多 8 条);null = 页面热度腿取不到。
   * 2026-10-26 立:此前大屏只有 api_logs 的 PV/UV 与客户端族,回答不了"哪些页面
   * 被用了多少次";本格与 `scopeSplit` 同源(同一次 24h 聚合),单腿失败只置 null。
   */
  pageTop: PageUsageLiveRow[] | null
  /**
   * 近 24h 同口径总 PV(visit_logs 口径,不是 api_logs 的流量)。
   * 前端拿它算「这个页面占了多少」——排行里没有分母就只能比大小,看不出占比。
   * null = 页面热度腿取不到。
   */
  pageTotalPv: number | null
  /** 近 24h 各访问面(前台/后台/登录页)的 PV/UV;null = 同一条腿取不到 */
  scopeSplit: ScopeUsageLiveRow[] | null
  /** 近 24h 各端(web/RN/小程序)PV/UV;null = 同一条腿取不到 */
  platformSplit: PlatformUsageLiveRow[] | null
  /** 近 5 分钟去重会话数(实时在线近似);null = 同一条腿取不到 */
  online5m: number | null
  /** 近 5 分钟浏览量 */
  pv5m: number | null
  /**
   * 近 24h 逐小时 PV/UV(上海小时桶,升序);null = 页面热度腿取不到。
   * 2026-10-27 立:页面使用此前只有总量与排行,在时间维度上一格没有 ——
   * 「一天里什么时段用得多」只有 api_logs 的分时**调用**能答,页面使用答不了。
   */
  pageHourly: PageHourlyRow[] | null
  /**
   * 近 24h 会话质量(来了之后看了几屏 / 落地页排行);null = 同一条腿取不到。
   * 2026-10-26 立:页面热度说「/chat 被打开 N 次」,不回答「打开的人里有多少顺手又翻了别的
   * 页面」—— 这一格补的就是那句没答的话。口径 = session_id(标签页级),见
   * `services/session-quality-stats-service.ts` 头注。
   */
  sessionQuality: SessionQualitySnapshot | null
  /**
   * 近 24h 访问来源(直接访问 / 本机开发 / 站内 / 外部 + 主机 TOP);null = 同一条腿取不到。
   * 2026-10-26 立:此前大屏只说"多少人用了多少次",不说"他们从哪来"——
   * 生产实测 GitHub 是最大入口,本机开发流量却占着约三成,不分类就分不清推广渠道。
   * 只给 PV(来源维度上访客数无法精确去重),见 `services/visit-source-stats-service.ts` 头注。
   */
  visitSource: VisitSourceSnapshot | null
  /**
   * 近 24h 页面流转(相邻页对 TOP:从哪一页走到了哪一页);null = 同一条腿取不到。
   * 2026-10-26 立:排行只说"哪个页面热"、会话质量只说"看了几屏",
   * 这两格都不答「进来之后走到了哪一步」—— 生产实测最大的一跳是
   * `/ → /sso/login` 与 `/sso/login → /`(未登录用户在登录↔首页之间打转)。
   */
  visitTransition: VisitTransitionSnapshot | null
  /**
   * 近 24h 各页面平均停留时长(秒),按 url 与页面排行对齐;null = 同一条腿取不到。
   * 2026-10-27 立:页面使用排行此前只有 PV/UV/占比,不答「这一页平均停多久」——
   * PV 高但秒跳与停留久是两件事,这一列补的就是那句没答的话。数据来自 analytics_events
   * 的 page_time 事件(既有事件 schema,非新发明),详见 page-dwell-stats-service。
   */
  pageDwell: PageDwellLiveRow[] | null
}

async function buildTraffic(): Promise<TrafficSnapshot | null> {
  // 页面热度是独立腿:失败只把两格置 null(渲染"—"),不拖垮访客块。
  let pageUsage: Awaited<ReturnType<typeof getPageUsageLiveSnapshot>> | null = null
  try {
    pageUsage = await getPageUsageLiveSnapshot()
  } catch {
    pageUsage = null
  }
  // 会话质量也是独立腿:失败只把这一格置 null(渲染"—"),不拖垮其它腿。
  let sessionQuality: SessionQualitySnapshot | null = null
  try {
    sessionQuality = await getSessionQualityLiveSnapshot()
  } catch {
    sessionQuality = null
  }
  // 访问来源同样独立:失败只置 null,不拖垮其它腿。
  let visitSource: VisitSourceSnapshot | null = null
  try {
    visitSource = await getVisitSourceLiveSnapshot()
  } catch {
    visitSource = null
  }
  // 页面流转同样独立:失败只置 null。
  let visitTransition: VisitTransitionSnapshot | null = null
  try {
    visitTransition = await getVisitTransitionLiveSnapshot()
  } catch {
    visitTransition = null
  }
  // 页面停留同样独立:失败只置 null,不拖垮其它腿。
  let pageDwell: PageDwellLiveRow[] | null = null
  try {
    pageDwell = (await getPageDwellLiveSnapshot()).rows
  } catch {
    pageDwell = null
  }
  try {
    // 现算(带 5 秒进程内缓存):三条限窗 SQL 走 api_logs_created_at_idx,合计 ≈ 46 ms。
    // 任何一条抛错都会上抛到下面的 catch ⇒ 整块 null ⇒ 大屏渲染"—",绝不折成 0 访客。
    const live = await getTrafficLiveSnapshot()
    return {
      pv24h: live.pv24h,
      uv24h: live.uv24h,
      pv1h: live.pv1h,
      uv1h: live.uv1h,
      humanPv24h: live.humanPv24h,
      botPv24h: live.botPv24h,
      families: live.families,
      aggregationAgeSec: Math.max(0, Math.floor((Date.now() - live.computedAtMs) / 1000)),
      truncated: live.truncated,
      uaKindsTotal: live.uaKindsTotal,
      pageTop: pageUsage?.top ?? null,
      pageTotalPv: pageUsage?.totalPv ?? null,
      scopeSplit: pageUsage?.scopes ?? null,
      platformSplit: pageUsage?.platforms ?? null,
      online5m: pageUsage?.online5m ?? null,
      pv5m: pageUsage?.pv5m ?? null,
      pageHourly: pageUsage?.hourly ?? null,
      sessionQuality,
      visitSource,
      visitTransition,
      pageDwell,
    }
  } catch {
    return null
  }
}

interface RelayPoolSnapshot {
  /** key 池:总条数 / 健康态可判定条数 / 可调度 / 异常(degraded + down) */
  keyTotal: number | null
  keyClassified: number | null
  keySchedulable: number | null
  keyAbnormal: number | null
  /** 异常 key 里仍能被选中的条数 */
  keyAbnormalSchedulable: number | null
  /** key 池脏健康态行数 */
  keyRowsUnclassified: number | null
  /** 账号池:总条数 / 健康态可判定条数 / 可调度 / 不可调度(停用·摘除·宕机) */
  accountsTotal: number | null
  accountClassified: number | null
  accountsSchedulable: number | null
  accountsBlocked: number | null
  /** 不可调度账号里 token 已过期的条数 */
  accountsBlockedExpired: number | null
  /** 账号池脏健康态行数 */
  accountRowsUnclassified: number | null
  /** 可调度账号里最短的 token 临期(秒;负 = 已过期;无可调度号带到期时刻为 null) */
  minTokenExpiresInSeconds: number | null
  /**
   * 这份快照距今多少秒(0..TTL)。**语义已随实时化改写**(2026-10-23):原来报的是
   * "5 分钟一轮的 gauge 多久没刷过",现在池子是现读的,该值恒为 0..5 —— 它就是
   * "这个数有多新"。账号自身刷新年龄另有 `accountRefreshAgeSec` / `accountLatestRefreshAgeSec`。
   */
  staleAgeSec: number | null
  /** 全池**最久**未刷新的账号距今(秒);null = 没有任何账号带刷新戳 */
  accountRefreshAgeSec: number | null
  /** 全池**最近一次**刷新距今(秒);null = 没有任何账号带刷新戳 */
  accountLatestRefreshAgeSec: number | null
  /** 空闲保活窗口(天;null = 该档被 env 关闭)—— 前端按它判"最久未刷新"是否越界 */
  keepaliveIdleDays: number | null
  /** 两张池合计的脏健康态行数(兼容旧消费方;分池字段见上) */
  rowsUnclassified: number | null
  /** Key 健康四态计数(unknown/healthy/degraded/down;与汇总字段同一把尺子) */
  keyHealth: { unknown: number; healthy: number; degraded: number; down: number } | null
  /** 按 provider 分组的 Key 分布(可调度/异常口径与汇总字段同一把尺子) */
  keyByProvider: Array<{
    provider: string
    total: number
    schedulable: number
    abnormal: number
  }> | null
  /** 按 provider 分组的账号池分布 */
  accountByProvider: Array<{ provider: string; total: number; schedulable: number }> | null
  /** 余额 < 5 元且非"无限"(-1)的 Key 条数 —— 余额预警 */
  keyBalanceLow: number | null
  /** access token 将在 24 小时内过期的账号条数(含已过期) */
  accountExpiring24h: number | null
}

async function buildRelayPool(): Promise<RelayPoolSnapshot | null> {
  try {
    // 现读两张池表(带 5 秒缓存),不经 gauge ⇒ 不受 5 分钟刷新节奏影响,重启也有数。
    const live = await getRelayPoolLiveSnapshot()
    return {
      keyTotal: live.keyTotal,
      keyClassified: live.keyClassified,
      keySchedulable: live.keySchedulable,
      keyAbnormal: live.keyAbnormal,
      keyAbnormalSchedulable: live.keyAbnormalSchedulable,
      keyBalanceLow: live.keyBalanceLow,
      keyRowsUnclassified: live.keyRowsUnclassified,
      accountsTotal: live.accountsTotal,
      accountClassified: live.accountClassified,
      accountsSchedulable: live.accountsSchedulable,
      accountsBlocked: live.accountsBlocked,
      accountsBlockedExpired: live.accountsBlockedExpired,
      accountRowsUnclassified: live.accountRowsUnclassified,
      minTokenExpiresInSeconds: live.minTokenExpiresInSeconds,
      staleAgeSec: Math.max(0, Math.floor((Date.now() - live.computedAtMs) / 1000)),
      accountRefreshAgeSec: live.maxRefreshAgeSeconds,
      accountLatestRefreshAgeSec: live.minRefreshAgeSeconds,
      keepaliveIdleDays: keepaliveIdleDays(),
      rowsUnclassified: live.rowsUnclassified,
      keyHealth: live.keyHealth,
      keyByProvider: live.keyByProvider,
      accountByProvider: live.accountByProvider,
      accountExpiring24h: live.accountExpiring24h,
    }
  } catch {
    return null
  }
}

// ===== 业务库聚合 =====

/**
 * 签到快照(2026-10-23 立,机主要求"签到几个/还剩几个未签到"上大屏)。
 * 口径与写入口 `routes/gamification.ts` 严格同源:`sign_in_date` 由 `todayString()` 写,
 * 即 **UTC 日期** 而非上海日界 —— 这里必须用同一个函数取"今天",否则每天 00:00-08:00
 * (上海)会与真实签到记录错开一天,大屏读成 0 而用户明明签过。
 * 未签到人数 = 启用用户数 - 今日签到人数(下限 0);`signIn` 整块取不到时为 null,
 * 不折成 0(0 在大屏上等于"没人签到",与"没量到"是两件事)。
 */
interface SignInSnapshot {
  /** 今日签到人数(按 user_id 去重) */
  todayUsers: number
  /** 今日发放的签到奖励积分合计 */
  todayRewardPoints: number
  /** 今日签到用户中的最高连续签到天数 */
  maxStreakDays: number
  /** 未签到人数 = 启用用户(status=1) - 今日签到人数,下限 0 */
  unsignedActiveUsers: number
  /** 近 7 日每日签到人数(缺的那天补 0:查询成功时"没有记录"就是真 0) */
  last7d: Array<{ date: string; users: number }>
}

interface BusinessSnapshot {
  usersTotal: number
  usersTodayNew: number
  usersActive: number
  ordersTodayPaid: number
  ordersTodayAmountCents: number
  ordersYesterdayPaid: number
  /** 今日已支付订单按充值渠道/币种汇总（含链上 USDT/USDC 各链，金额分）；null = 该查询失败（未判定） */
  paymentMethodsToday: Array<{
    channel: string
    label: string
    orders: number
    amountCents: number
  }> | null
  apiCallsToday: number
  apiErrRate: number | null
  apiAvgLatencyMs: number | null
  topEndpoints: Array<{ path: string; method: string; calls: number }>
  llmCallsToday: number
  llmTokensToday: number
  llmCostCentsToday: number
  llmErrRate: number | null
  llmP95LatencyMs: number | null
  llmTopModels: Array<{ model: string; calls: number }>
  signIn: SignInSnapshot | null
  /** 近 14 日每日新增用户(上海日界,含今天,后端逐日补齐);查询失败为 null */
  userGrowth: Array<{ date: string; count: number }> | null
  /** 用户构成(全部即时计数,与 usersTotal 同一次查询):VIP 身份 / 操盘手身份 */
  usersVip: number
  usersTrader: number
  /** 邀请注册用户(累计)与近 7 日邀请注册(parent_id 非空 = 经推荐人链接注册) */
  usersInvited: number
  usersInvited7d: number
  /** 等级分布 [普通, 白银, 黄金, 钻石](users.level 0..3) */
  usersByLevel: [number, number, number, number]
  /** 近 7 日签到去重用户数(留存近似);查询失败为 null(不折成 0) */
  activeUsers7d: number | null
}

async function buildBusiness(): Promise<BusinessSnapshot | null> {
  try {
    const todayStart = bizDayStartUtc(0)
    const yestStart = bizDayStartUtc(1)
    // 签到口径:与写入口 gamification.ts 同源 —— 两侧都走 utils/biz-day.ts 的业务日界(上海)
    const signInToday = todayString()
    const signInWeekAgo = shiftDate(signInToday, -6)
    const [
      userRows,
      orderToday,
      orderPaymentMethods,
      orderYest,
      apiToday,
      apiTop,
      llmToday,
      llmModels,
      signToday,
      signWeek,
      userGrowthRows,
      activeUsers7dRows,
    ] = await Promise.all([
      // 用户构成:与 usersTotal 同一次扫描上多加几个 filter 计数 ⇒ 零额外查询成本。
      // is_vip 值域(-1 游客 / 0 普通 / 1 VIP / 2 操盘手)见 users schema 注释。
      dbRead
        .select({
          total: sql<number>`count(*)::bigint`,
          todayNew: sql<number>`count(*) filter (where ${users.createdAt} >= ${todayStart.toISOString()}::timestamptz)::bigint`,
          active: sql<number>`count(*) filter (where ${users.status} = 1)::bigint`,
          vip: sql<number>`count(*) filter (where ${users.isVip} = 1)::bigint`,
          trader: sql<number>`count(*) filter (where ${users.isVip} = 2)::bigint`,
          invited: sql<number>`count(*) filter (where ${users.parentId} is not null)::bigint`,
          invited7d: sql<number>`count(*) filter (where ${users.parentId} is not null and ${users.createdAt} >= ${bizDayStartUtc(6).toISOString()}::timestamptz)::bigint`,
          level0: sql<number>`count(*) filter (where ${users.level} = 0)::bigint`,
          level1: sql<number>`count(*) filter (where ${users.level} = 1)::bigint`,
          level2: sql<number>`count(*) filter (where ${users.level} = 2)::bigint`,
          level3: sql<number>`count(*) filter (where ${users.level} = 3)::bigint`,
        })
        .from(users)
        .where(notInternalUserSql(users.id)),
      dbRead
        .select({
          paid: sql<number>`count(*)::bigint`,
          amountCents: sql<number>`coalesce(sum(${orders.amount}), 0)::bigint`,
        })
        .from(orders)
        .where(
          and(
            gte(orders.createdAt, todayStart),
            sql`${orders.status} = 'paid'`,
            notInternalUserSql(orders.userId),
          ),
        ),
      dbRead
        .select({
          paymentMethod: orders.paymentMethod,
          orders: sql<number>`count(*)::bigint`,
          amountCents: sql<number>`coalesce(sum(${orders.amount}), 0)::bigint`,
        })
        .from(orders)
        .where(
          and(
            gte(orders.createdAt, todayStart),
            sql`${orders.status} = 'paid'`,
            notInternalUserSql(orders.userId),
          ),
        )
        .groupBy(orders.paymentMethod)
        .orderBy(desc(sql`sum(${orders.amount})`))
        .catch(() => null),
      dbRead
        .select({ paid: sql<number>`count(*)::bigint` })
        .from(orders)
        .where(
          and(
            gte(orders.createdAt, yestStart),
            lte(orders.createdAt, todayStart),
            sql`${orders.status} = 'paid'`,
            notInternalUserSql(orders.userId),
          ),
        ),
      dbRead
        .select({
          calls: sql<number>`count(*)::bigint`,
          // 不得 coalesce 成 0:今天一条请求都没有时,0.00% 会被大屏读成「零错误率」(§0.3)。
          // 无行 ⇒ avg 为 NULL ⇒ 大屏落「—/未判定」。
          errRate: sql<
            number | null
          >`(avg(case when ${apiLogs.statusCode} >= 500 then 1 else 0 end) * 100)::float8`,
          avgLatency: sql<number | null>`avg(${apiLogs.duration})::bigint`,
        })
        .from(apiLogs)
        .where(gte(apiLogs.createdAt, todayStart)),
      dbRead
        .select({
          path: apiLogs.path,
          method: apiLogs.method,
          calls: sql<number>`count(*)::bigint`,
        })
        .from(apiLogs)
        .where(gte(apiLogs.createdAt, todayStart))
        .groupBy(apiLogs.path, apiLogs.method)
        .orderBy(desc(sql`count(*)`))
        .limit(5),
      dbRead
        .select({
          calls: sql<number>`count(*)::bigint`,
          tokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
          costCents: sumRelayCostCentsSql(),
          errRate: sql<
            number | null
          >`(avg(case when ${llmCallLogs.status} = 'error' then 1 else 0 end) * 100)::float8`,
          p95Latency: sql<
            number | null
          >`percentile_cont(0.95) WITHIN GROUP (ORDER BY ${llmCallLogs.latencyMs})::bigint`,
        })
        .from(llmCallLogs)
        .where(and(gte(llmCallLogs.createdAt, todayStart), EXTERNAL_LLM_CALL)),
      dbRead
        .select({
          model: llmCallLogs.model,
          calls: sql<number>`count(*)::bigint`,
        })
        .from(llmCallLogs)
        .where(and(gte(llmCallLogs.createdAt, todayStart), EXTERNAL_LLM_CALL))
        .groupBy(llmCallLogs.model)
        .orderBy(desc(sql`count(*)`))
        .limit(5),
      // 签到今日汇总:单表独立 catch ⇒ 这张表出问题不拖垮整块业务纵深
      dbRead
        .select({
          users: sql<number>`count(distinct ${signInRecords.userId})::bigint`,
          points: sql<number>`coalesce(sum(${signInRecords.rewardPoints}), 0)::bigint`,
          maxStreak: sql<number>`coalesce(max(${signInRecords.consecutiveDays}), 0)::bigint`,
        })
        .from(signInRecords)
        .where(
          and(eq(signInRecords.signInDate, signInToday), notInternalUserSql(signInRecords.userId)),
        )
        .catch(() => null),
      // 近 7 日每日签到人数(含今天)
      dbRead
        .select({
          date: sql<string>`to_char(${signInRecords.signInDate}, 'YYYY-MM-DD')`,
          users: sql<number>`count(distinct ${signInRecords.userId})::bigint`,
        })
        .from(signInRecords)
        .where(
          and(
            gte(signInRecords.signInDate, signInWeekAgo),
            notInternalUserSql(signInRecords.userId),
          ),
        )
        .groupBy(signInRecords.signInDate)
        .orderBy(signInRecords.signInDate)
        .catch(() => null),
      // 近 14 日每日新增用户(上海日界,与 usersTodayNew 的 bizDayStartUtc(0) 同口径):
      // timestamptz 显式 AT TIME ZONE 'Asia/Shanghai' 取上海日,不得再手工 +8h(会话已钉上海)。
      // 这张表出问题不拖垮整块业务纵深 ⇒ 同样单表独立 catch(null)。
      dbRead
        .select({
          date: sql<string>`to_char(${users.createdAt} AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD')`,
          count: sql<number>`count(*)::bigint`,
        })
        .from(users)
        .where(and(gte(users.createdAt, bizDayStartUtc(13)), notInternalUserSql(users.id)))
        .groupBy(sql`1`)
        .orderBy(sql`1`)
        .catch(() => null),
      // 近 7 日签到去重用户数(留存近似:一天都没签到的用户不进分母口径,报"活跃"而非"沉默")。
      // sign_in_records 有 (user_id, sign_in_date) 唯一索引 ⇒ 这条 count distinct 走索引即可。
      dbRead
        .select({
          users: sql<number>`count(distinct ${signInRecords.userId})::bigint`,
        })
        .from(signInRecords)
        .where(
          and(
            gte(signInRecords.signInDate, signInWeekAgo),
            notInternalUserSql(signInRecords.userId),
          ),
        )
        .catch(() => null),
    ])
    const u = userRows[0]
    const o = orderToday[0]
    const oy = orderYest[0]
    const a = apiToday[0]
    const l = llmToday[0]
    // 签到块:今日汇总取不到 ⇒ 整块 null(渲染"未判定");近 7 日取不到 ⇒ 只留空数组,
    // 不把"没量到"写成 7 根 0 柱(0 根柱在大屏上等于"连着七天没人签到")
    const st = signToday?.[0]
    const signInUsersToday = aggNum(st?.users)
    let signIn: SignInSnapshot | null = null
    if (signToday !== null) {
      const byDate = new Map((signWeek ?? []).map((r) => [r.date, r.users]))
      const last7d: SignInSnapshot['last7d'] = []
      if (signWeek !== null) {
        for (let i = 6; i >= 0; i--) {
          const date = shiftDate(signInToday, -i)
          last7d.push({ date, users: aggNum(byDate.get(date)) })
        }
      }
      signIn = {
        todayUsers: signInUsersToday,
        todayRewardPoints: aggNum(st?.points),
        maxStreakDays: aggNum(st?.maxStreak),
        unsignedActiveUsers: Math.max(0, aggNum(u?.active) - signInUsersToday),
        last7d,
      }
    }
    // 用户增长:查询失败 ⇒ null(整块不渲染,不把"没量到"画成 14 根 0 柱);
    // 查询成功 ⇒ 按上海日界逐日补齐 14 天 —— 无行的日期是"当天确实 0 注册"这一真实读数。
    let userGrowth: BusinessSnapshot['userGrowth'] = null
    if (userGrowthRows !== null) {
      const byDate = new Map(userGrowthRows.map((r) => [r.date, r.count]))
      userGrowth = []
      for (let i = 13; i >= 0; i--) {
        const date = bizDayKeyAgo(i)
        userGrowth.push({ date, count: aggNum(byDate.get(date)) })
      }
    }
    return {
      usersTotal: aggNum(u?.total),
      usersTodayNew: aggNum(u?.todayNew),
      usersActive: aggNum(u?.active),
      usersVip: aggNum(u?.vip),
      usersTrader: aggNum(u?.trader),
      usersInvited: aggNum(u?.invited),
      usersInvited7d: aggNum(u?.invited7d),
      usersByLevel: [aggNum(u?.level0), aggNum(u?.level1), aggNum(u?.level2), aggNum(u?.level3)],
      activeUsers7d: aggNumOrNull(activeUsers7dRows?.[0]?.users),
      ordersTodayPaid: aggNum(o?.paid),
      ordersTodayAmountCents: aggNum(o?.amountCents),
      ordersYesterdayPaid: aggNum(oy?.paid),
      paymentMethodsToday: orderPaymentMethods
        ? orderPaymentMethods.map((r) => {
            const channel = r.paymentMethod ?? 'unknown'
            return {
              channel,
              label:
                PAYMENT_METHOD_LABELS[channel] ?? (channel === 'unknown' ? '未标记' : channel),
              orders: aggNum(r.orders),
              amountCents: aggNum(r.amountCents),
            }
          })
        : null,
      apiCallsToday: aggNum(a?.calls),
      apiErrRate: pct2(a?.errRate),
      apiAvgLatencyMs: aggNumOrNull(a?.avgLatency),
      topEndpoints: apiTop.map((r) => ({
        path: r.path,
        method: r.method,
        calls: aggNum(r.calls),
      })),
      llmCallsToday: aggNum(l?.calls),
      llmTokensToday: aggNum(l?.tokens),
      llmCostCentsToday: Number(l?.costCents ?? 0),
      llmErrRate: pct2(l?.errRate),
      llmP95LatencyMs: aggNumOrNull(l?.p95Latency),
      llmTopModels: llmModels.map((r) => ({ model: r.model, calls: aggNum(r.calls) })),
      signIn,
      userGrowth,
    }
  } catch (e) {
    console.error('[ops-wallboard] buildBusiness failed:', e)
    return null
  }
}

interface AlertItem {
  name: string
  source: string
  severity: string
  status: string
  message: string | null
  firedAt: string
  resolvedAt: string | null
}

interface ActiveAlert {
  name: string
  severity: string
  state: string
  since: string
  summary: string | null
}

interface AlertsSnapshot {
  promActive: ActiveAlert[] | null
  promActiveCount: number | null
  firingTotal: number
  /** 库内 firing 告警的去重名(与 promActive 按名并集,防双源重复计数) */
  firingNames: string[]
  recent: AlertItem[]
}

async function buildAlerts(): Promise<AlertsSnapshot | null> {
  try {
    let promActive: ActiveAlert[] | null = null
    try {
      const res = await fetch(`${ALERTMANAGER_URL}/api/v2/alerts?active=true&silenced=false`, {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
      if (res.ok) {
        const raw = (await res.json()) as Array<{
          labels?: Record<string, string>
          annotations?: Record<string, string>
          startsAt?: string
          /** AM v1 顶层字段(v2 已移除,保留兼容) */
          state?: string
          /** AM v2 起 state 迁到 status.state */
          status?: { state?: string }
        }>
        promActive = raw
          .map((a) => ({
            name: a.labels?.alertname ?? 'unknown',
            severity: a.labels?.severity ?? 'warning',
            state: a.status?.state ?? a.state ?? 'active',
            since: a.startsAt ?? '',
            summary: a.annotations?.summary ?? a.annotations?.description ?? null,
          }))
          .sort((x, y) => x.since.localeCompare(y.since))
      }
    } catch {
      promActive = null
    }
    const recentRows = await dbRead
      .select({
        name: monitorAlerts.name,
        source: monitorAlerts.source,
        severity: monitorAlerts.severity,
        status: monitorAlerts.status,
        message: monitorAlerts.message,
        firedAt: monitorAlerts.firedAt,
        resolvedAt: monitorAlerts.resolvedAt,
      })
      .from(monitorAlerts)
      .orderBy(desc(monitorAlerts.firedAt))
      .limit(8)
    const firingRows = await dbRead
      .select({ n: sql<number>`count(*)::bigint` })
      .from(monitorAlerts)
      .where(sql`${monitorAlerts.status} = 'firing'`)
    const firingNameRows = await dbRead
      .select({ names: sql<string[]>`array_agg(distinct ${monitorAlerts.name})` })
      .from(monitorAlerts)
      .where(sql`${monitorAlerts.status} = 'firing'`)
    return {
      promActive,
      promActiveCount: promActive ? promActive.length : null,
      firingTotal: aggNum(firingRows[0]?.n),
      firingNames: firingNameRows[0]?.names ?? [],
      recent: recentRows.map((r) => ({
        ...r,
        firedAt: r.firedAt.toISOString(),
        resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      })),
    }
  } catch {
    return null
  }
}

interface EventItem {
  type: string
  level: string
  message: string
  createdAt: string
}

async function buildEvents(): Promise<EventItem[] | null> {
  try {
    const rows = await dbRead
      .select({
        type: systemEvents.type,
        level: systemEvents.level,
        message: systemEvents.message,
        createdAt: systemEvents.createdAt,
      })
      .from(systemEvents)
      .orderBy(desc(systemEvents.createdAt))
      .limit(10)
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
  } catch {
    return null
  }
}

// ===== trend(区间序列)=====
const trendQuerySchema = z.object({
  minutes: z.coerce.number().int().min(5).max(240).default(90),
  step: z.coerce.number().int().min(10).max(600).default(30),
})

interface TrendSnapshot {
  startEpochMs: number
  endEpochMs: number
  stepSeconds: number
  /** 请求的区间分钟数(前端「无 5xx」徽章等按此展示,避免与实取参数脱节) */
  minutes: number
  qps: Array<[number, number]>
  errRate: Array<[number, number]>
  cpuPct: Array<[number, number]>
  memPct: Array<[number, number]>
  p95Ms: Array<[number, number]>
  hourlyCalls: Array<{ hour: string; calls: number }>
}

/** Prometheus 不可达时用 api_logs 按 step 分桶生成 QPS / 5xx / P95 走势。 */
async function buildTrendDirect(
  minutes: number,
  step: number,
): Promise<{
  qps: Array<[number, number]>
  errRate: Array<[number, number]>
  p95Ms: Array<[number, number]>
}> {
  const empty = {
    qps: [] as Array<[number, number]>,
    errRate: [] as Array<[number, number]>,
    p95Ms: [] as Array<[number, number]>,
  }
  try {
    const safeStep = Math.max(1, Math.round(step))
    // postgres.js 绑定参数只接受基础类型,直接传 Date 会抛 ERR_INVALID_ARG_TYPE 被 catch 吞成空序列。
    const sinceIso = new Date(Date.now() - minutes * 60_000).toISOString()
    const rows = (await dbRead.execute(sql`
      select
        (floor(extract(epoch from created_at) / ${safeStep}::numeric) * ${safeStep}::numeric)::bigint as bucket,
        count(*)::bigint as total,
        (count(*) filter (where status_code >= 500))::bigint as err,
        percentile_cont(0.95) within group (order by duration) as p95
      from api_logs
      where created_at >= ${sinceIso}::timestamptz
      group by 1
      order by 1
    `)) as unknown as Array<Record<string, unknown>>
    const out = {
      qps: [] as Array<[number, number]>,
      errRate: [] as Array<[number, number]>,
      p95Ms: [] as Array<[number, number]>,
    }
    for (const r of Array.isArray(rows) ? rows : []) {
      const bucket = Number(r.bucket)
      if (!Number.isFinite(bucket)) continue
      const total = aggUnknown(r.total)
      if (total <= 0) continue
      const ts = bucket * 1000
      out.qps.push([ts, Number((total / safeStep).toFixed(4))])
      out.errRate.push([ts, Number((aggUnknown(r.err) / total).toFixed(4))])
      const p95 = r.p95 === null || r.p95 === undefined ? null : Number(r.p95)
      if (p95 !== null && Number.isFinite(p95)) out.p95Ms.push([ts, Number(p95.toFixed(2))])
    }
    return out
  } catch (e) {
    console.error('[ops-wallboard] buildTrendDirect failed:', e)
    return empty
  }
}

async function buildTrend(minutes: number, step: number): Promise<TrendSnapshot> {
  const end = Math.floor(Date.now() / 1000)
  const start = end - minutes * 60
  const [qps, errRate, cpu, mem, p95, hourlyRows] = await Promise.all([
    promRange('sum(rate(http_requests_total[1m]))', start, end, step),
    promRange(
      'sum(rate(http_requests_by_status{status=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_by_status[5m])), 0.000001)',
      start,
      end,
      step,
    ),
    promRange(
      '100 * (1 - sum(rate(windows_cpu_time_total{mode="idle"}[2m])) / clamp_min(sum(rate(windows_cpu_time_total[2m])), 0.000001))',
      start,
      end,
      step,
    ),
    promRange(
      '100 * (1 - windows_memory_physical_free_bytes / clamp_min(windows_cs_physical_memory_bytes, 1))',
      start,
      end,
      step,
    ),
    promRange(
      'histogram_quantile(0.95, sum by (le) (rate(http_response_time_ms_bucket{job="api"}[5m])))',
      start,
      end,
      step,
    ),
    dbRead
      .select({
        hour: sql<string>`to_char(${apiLogs.createdAt} AT TIME ZONE 'Asia/Shanghai', 'HH24')`,
        calls: sql<number>`count(*)::bigint`,
      })
      .from(apiLogs)
      .where(gte(apiLogs.createdAt, bizDayStartUtc(0)))
      .groupBy(sql`1`)
      .orderBy(sql`1`)
      .catch(() => [] as Array<{ hour: string; calls: number }>),
  ])
  let qpsSeries = rangeToSeries(qps)
  let errSeries = rangeToSeries(errRate)
  let p95Series = rangeToSeries(p95)
  if (qpsSeries.length === 0 && errSeries.length === 0 && p95Series.length === 0) {
    const direct = await buildTrendDirect(minutes, step)
    qpsSeries = direct.qps
    errSeries = direct.errRate
    p95Series = direct.p95Ms
  }
  let cpuSeries = rangeToSeries(cpu)
  let memSeries = rangeToSeries(mem)
  if (cpuSeries.length === 0 && memSeries.length === 0) {
    // 进程内采样历史是真实观测点,只回放已采到的时段,不伪造更早的数据
    for (const sample of directHostHistoryRange(start * 1000, end * 1000)) {
      if (sample.cpuPct !== null) cpuSeries.push([sample.ts, sample.cpuPct])
      if (sample.memPct !== null) memSeries.push([sample.ts, sample.memPct])
    }
  }
  return {
    startEpochMs: start * 1000,
    endEpochMs: end * 1000,
    stepSeconds: step,
    minutes,
    qps: qpsSeries,
    errRate: errSeries,
    cpuPct: cpuSeries,
    memPct: memSeries,
    p95Ms: p95Series,
    hourlyCalls: (hourlyRows ?? []).map((r) => ({ hour: r.hour, calls: aggNum(r.calls) })),
  }
}

/**
 * 访客链路(国内加速)实测块 — 数据来自 api 进程内的 `edge-access` 定时探方,不经 Prometheus:
 * 这四个数是"本机视角访问公网入口"的量,没有任何 exporter 采集它。取不到 ⇒ null,
 * 大屏显示"未判定",而不是显示 0ms(0ms 在大屏上长得像"飞快")。
 * `ageSec` 用来回答"这轮量的是多久以前的"——服务刚重启、或探方被禁用时它是唯一线索。
 */
interface EdgeBlock {
  at: string
  ageSec: number
  stats: EdgeStats
  legs: Record<EdgeLegKey, EdgeLegSample>
  series: Array<[number, number, boolean]>
}

function buildEdge(): EdgeBlock | null {
  const snap = latestEdgeSnapshot()
  if (!snap) return null
  return {
    at: snap.at,
    ageSec: Math.max(0, Math.round((Date.now() - Date.parse(snap.at)) / 1000)),
    stats: snap.stats,
    legs: snap.legs,
    series: edgeSeries(),
  }
}

// 公网可达例外(2026-10-20 定):大屏页面本身由公网域名提供,而 server.ts 的 onRoute 钩子
// 对 /api/admin/* 强制注入 network.allowExternal:false ⇒ 大屏取数在公网一律 403
// "External network access not allowed for this route",页面只剩「加载失败 / —」。
// 端点只读、无写副作用,鉴权仍由下方 preHandler + httpOnly Cookie 裁定;
// 属 2026-12-24 机主定案的日常运维监控面,走 requireAdminWithoutTotp(不强制两步验证;
// 该出口只覆盖监控/告警,不得扩大到其他管理后台),以管理员身份登录即可取数。
// 故显式声明 allowExternal:true 打开公网可达(其余 /api/admin/* 维持强制内网限制)。
const WALLBOARD_NETWORK = { network: { allowExternal: true } }

// ===== 路由 =====
export const adminOpsWallboardRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdminWithoutTotp)

  server.get('/ops-wallboard/overview', { config: WALLBOARD_NETWORK }, async (request, reply) => {
    // 字段名含 "token"(llmTokensToday 等)会被 response-sanitizer 遮蔽为 "***"(同 ai-cost);
    // 大屏为管理员鉴权端点,可信上下文直接跳过整端点脱敏
    request.skipResponseSanitization = true
    const [
      host,
      services,
      http,
      redis,
      pg,
      bridge,
      business,
      alerts,
      events,
      traffic,
      relayPool,
      engagement,
      audience,
      promReachable,
    ] = await Promise.all([
      buildHost(),
      buildServices(server),
      buildHttp(server),
      buildRedis(server),
      buildPg(),
      buildBridge(),
      buildBusiness(),
      buildAlerts(),
      buildEvents(),
      buildTraffic(),
      buildRelayPool(),
      // 事件热度是独立腿:取不到只让这一格 null(渲染"—"),不拖垮整页。
      getEngagementLiveSnapshot().catch(() => null),
      // 访客构成(近 24h 新访客/回访)同样是独立腿:首现聚合要扫全表分组,失败只让这一格空。
      getAudienceLiveSnapshot().catch(() => null),
      // Prometheus 可达性必须独立探测:各业务块在无样本时会返回全 null/空数组的对象,
      // 不能拿对象非空冒充数据源在线(否则服务停了仍显示绿灯「全域正常」)。
      promQuery('up'),
    ])
    const edge = buildEdge()
    return reply.send(
      success({
        generatedAt: new Date().toISOString(),
        prometheusUrl: PROMETHEUS_URL,
        sources: {
          prometheus: promReachable !== null ? 'up' : 'down',
          alertmanager: alerts !== null && alerts.promActive !== null ? 'up' : 'down',
          database: business !== null ? 'up' : 'down',
          edge: edge !== null ? 'up' : 'down',
        },
        host,
        services,
        http,
        redis,
        pg,
        bridge,
        business,
        alerts,
        events,
        traffic,
        relayPool,
        engagement,
        audience,
        edge,
      }),
    )
  })

  server.get('/ops-wallboard/trend', { config: WALLBOARD_NETWORK }, async (request, reply) => {
    request.skipResponseSanitization = true
    const parsed = trendQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, 'minutes/step 参数不合法'))
    }
    const { minutes, step } = parsed.data
    return reply.send(success(await buildTrend(minutes, step)))
  })
}

export default adminOpsWallboardRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
