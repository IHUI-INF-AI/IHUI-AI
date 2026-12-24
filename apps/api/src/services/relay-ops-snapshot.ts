// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 运营面板 WS 实时快照组装服务(2026-09-18,#58 运营面板 WS 实时化)。
 *
 * 单一职责:把「告警规则+告警事件 / 渠道组+熔断统计 / 用量总览」三段数据
 * 组装成与对应 REST 端点**完全同形状**的快照,供 ws-relay-ops 插件周期推送。
 *
 * 形状契约(与前端 useQuery 缓存逐字段对齐,前端直接 setQueryData 热替换):
 * - alerts.rules   ↔ GET /api/admin/relay/alert-rules          → r.data.list
 * - alerts.events  ↔ GET /api/admin/relay/alert-rules/events   → r.data.events
 * - channels       ↔ channels/page.tsx queryFn                 → { groups, stats }
 * - usage.overview ↔ GET /api/admin/relay/stats/overview       → r.data
 *
 * 说明:告警段直接复用 relay-alert-rules-service;渠道组/熔断统计与用量聚合
 * 与 relay-channels.ts / relay-stats.ts 的 handler 逻辑保持同构(那些 handler
 * 是内联实现,为不动共享路由文件,此处按相同 SQL 语义实现并注明来源)。
 */
import { and, eq, inArray, sql, gte, lte } from 'drizzle-orm'
import { dbRead } from '../db/index.js'
import { toSafeAmount } from '../db/commission-queries.js'
import { bizDayStartUtc } from '../utils/biz-day.js'
import {
  aiRelayChannelGroups,
  aiRelayChannelGroupMembers,
  aiRelayKeyPool,
  llmCallLogs,
} from '@ihui/database'
import { getCircuitState, getRecentCalls } from './relay-channel-router.js'
import { listAlertRules, listRecentAlertEvents } from './relay-alert-rules-service.js'
import { sumRelayCostCentsSql } from './relay-cost.js'
import { externalLlmCallCondition } from './external-business-scope.js'

const EXTERNAL_LLM_CALL = externalLlmCallCondition(llmCallLogs.metadata, llmCallLogs.userId)

// ===== 类型(与 REST 响应逐字段一致) =====

interface RelayOpsChannelMember {
  memberId: string
  keyPoolId: string
  weight: number
  keyPoolName: string | null
  keyPoolProviderCode: string | null
  keyPoolEnabled: boolean | null
  circuitState: string
  failureCount: number
  lastFailureAt: number | null
  recentCallsCount: number
  avgLatencyMs: number | null
  createdAt: Date | null
}

interface RelayOpsGroupStat {
  group: {
    id: string
    name: string
    loadBalanceStrategy: string
    priority: number
    enabled: boolean
  }
  memberCount: number
  circuitSummary: { closed: number; open: number; halfOpen: number }
  totalRecentCalls: number
  members: RelayOpsChannelMember[]
}

interface RelayOpsPeriodAggregate {
  callCount: number
  totalTokens: number
  totalCostCents: number
  errorCount: number
  errorRate: number
  avgLatencyMs: number
  p95LatencyMs: number
}

interface RelayOpsRangeAggregate {
  callCount: number
  totalCostCents: number
  errorRate: number
}

interface RelayOpsOverview {
  today: RelayOpsPeriodAggregate
  yesterday: RelayOpsPeriodAggregate
  delta: {
    callCountDelta: number
    totalCostCentsDelta: number
    errorRateDelta: number
  }
  last7d: RelayOpsRangeAggregate
  last30d: RelayOpsRangeAggregate
}

export interface RelayOpsSnapshot {
  ts: string
  alerts: {
    rules: Awaited<ReturnType<typeof listAlertRules>>
    events: Awaited<ReturnType<typeof listRecentAlertEvents>>
  }
  channels: {
    groups: Array<{
      id: string
      name: string
      description: string | null
      loadBalanceStrategy: string
      enabled: boolean
      priority: number
      memberCount: number
      createdAt: Date | null
      updatedAt: Date | null
    }>
    stats: Array<RelayOpsGroupStat | null>
  }
  usage: {
    overview: RelayOpsOverview | null
  }
}

// ===== 时区工具:Asia/Shanghai 日界(UTC 表示)——与 relay-stats.ts 同语义 =====
// 日界算法唯一出口 = utils/biz-day.ts(守门 246);此处只留名字转发,不再复算。

function deltaRate(curr: number, prev: number): number {
  if (prev === 0) return curr === 0 ? 0 : 1
  return (curr - prev) / prev
}

// ===== 用量聚合(与 relay-stats.ts aggregatePeriod/aggregateRange 同语义) =====
async function aggregatePeriod(start: Date, end: Date): Promise<RelayOpsPeriodAggregate> {
  const rows = await dbRead
    .select({
      callCount: sql<number>`count(*)::int`,
      // F-574:原 `::bigint::int` 会把累计 token 再截回 int4,越过 2^31 即 500。
      totalTokens: sql<number>`coalesce(sum(${llmCallLogs.totalTokens}), 0)::bigint`,
      totalCostCents: sumRelayCostCentsSql(),
      errorCount: sql<number>`count(*) filter (where ${llmCallLogs.status} = 'error')::int`,
      avgLatencyMs: sql<number>`coalesce(avg(${llmCallLogs.latencyMs}), 0)::int`,
      p95LatencyMs: sql<number>`coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY ${llmCallLogs.latencyMs})::int, 0)`,
    })
    .from(llmCallLogs)
    .where(
      and(
        gte(llmCallLogs.createdAt, start),
        lte(llmCallLogs.createdAt, end),
        EXTERNAL_LLM_CALL,
      ),
    )
  const r = rows[0]!
  const callCount = r.callCount
  return {
    callCount,
    totalTokens: toSafeAmount(r.totalTokens),
    totalCostCents: toSafeAmount(r.totalCostCents),
    errorCount: r.errorCount,
    errorRate: callCount > 0 ? r.errorCount / callCount : 0,
    avgLatencyMs: r.avgLatencyMs,
    p95LatencyMs: r.p95LatencyMs,
  }
}

async function aggregateRange(start: Date, end: Date): Promise<RelayOpsRangeAggregate> {
  const rows = await dbRead
    .select({
      callCount: sql<number>`count(*)::int`,
      totalCostCents: sumRelayCostCentsSql(),
      errorCount: sql<number>`count(*) filter (where ${llmCallLogs.status} = 'error')::int`,
    })
    .from(llmCallLogs)
    .where(
      and(
        gte(llmCallLogs.createdAt, start),
        lte(llmCallLogs.createdAt, end),
        EXTERNAL_LLM_CALL,
      ),
    )
  const r = rows[0]!
  const callCount = r.callCount
  return {
    callCount,
    totalCostCents: toSafeAmount(r.totalCostCents),
    errorRate: callCount > 0 ? r.errorCount / callCount : 0,
  }
}

// ===== 渠道段:组列表 + 每组熔断统计(与 relay-channels.ts handler 同语义) =====
async function buildChannelsSection(): Promise<RelayOpsSnapshot['channels']> {
  const groups = await dbRead
    .select({
      id: aiRelayChannelGroups.id,
      name: aiRelayChannelGroups.name,
      description: aiRelayChannelGroups.description,
      loadBalanceStrategy: aiRelayChannelGroups.loadBalanceStrategy,
      enabled: aiRelayChannelGroups.enabled,
      priority: aiRelayChannelGroups.priority,
      createdAt: aiRelayChannelGroups.createdAt,
      updatedAt: aiRelayChannelGroups.updatedAt,
    })
    .from(aiRelayChannelGroups)
    .orderBy(sql`${aiRelayChannelGroups.priority} DESC`, aiRelayChannelGroups.createdAt)

  if (groups.length === 0) return { groups: [], stats: [] }

  // 批量成员数(与 REST /groups 相同)
  const groupIds = groups.map((g) => g.id)
  const countRows = await dbRead
    .select({ groupId: aiRelayChannelGroupMembers.groupId, count: sql<number>`count(*)::int` })
    .from(aiRelayChannelGroupMembers)
    .where(inArray(aiRelayChannelGroupMembers.groupId, groupIds))
    .groupBy(aiRelayChannelGroupMembers.groupId)
  const countMap = new Map<string, number>(countRows.map((r) => [r.groupId, r.count]))

  const groupsWithCount = groups.map((g) => ({ ...g, memberCount: countMap.get(g.id) ?? 0 }))

  // 每组统计(与 REST /groups/:id/stats 相同:成员 + 熔断态 + 近期调用)
  const stats: Array<RelayOpsGroupStat | null> = await Promise.all(
    groupsWithCount.map(async (g) => {
      try {
        const members = await dbRead
          .select({
            memberId: aiRelayChannelGroupMembers.id,
            keyPoolId: aiRelayChannelGroupMembers.keyPoolId,
            weight: aiRelayChannelGroupMembers.weight,
            createdAt: aiRelayChannelGroupMembers.createdAt,
            keyPoolName: aiRelayKeyPool.name,
            keyPoolProviderCode: aiRelayKeyPool.providerCode,
            keyPoolEnabled: aiRelayKeyPool.isEnabled,
          })
          .from(aiRelayChannelGroupMembers)
          .leftJoin(aiRelayKeyPool, eq(aiRelayKeyPool.id, aiRelayChannelGroupMembers.keyPoolId))
          .where(eq(aiRelayChannelGroupMembers.groupId, g.id))

        const memberList: RelayOpsChannelMember[] = await Promise.all(
          members.map(async (m) => {
            const circuit = await getCircuitState(m.keyPoolId)
            const recent = getRecentCalls(m.keyPoolId)
            const avgLatency =
              recent.length > 0
                ? recent.reduce((sum, r) => sum + r.latencyMs, 0) / recent.length
                : null
            return {
              memberId: m.memberId,
              keyPoolId: m.keyPoolId,
              weight: m.weight,
              keyPoolName: m.keyPoolName,
              keyPoolProviderCode: m.keyPoolProviderCode,
              keyPoolEnabled: m.keyPoolEnabled,
              circuitState: circuit.state,
              failureCount: circuit.failureCount,
              lastFailureAt: circuit.lastFailureAt || null,
              recentCallsCount: recent.length,
              avgLatencyMs: avgLatency,
              createdAt: m.createdAt,
            }
          }),
        )

        const openCount = memberList.filter((m) => m.circuitState === 'open').length
        const halfOpenCount = memberList.filter((m) => m.circuitState === 'half-open').length
        const closedCount = memberList.filter((m) => m.circuitState === 'closed').length

        return {
          group: {
            id: g.id,
            name: g.name,
            loadBalanceStrategy: g.loadBalanceStrategy,
            priority: g.priority,
            enabled: g.enabled,
          },
          memberCount: memberList.length,
          circuitSummary: { closed: closedCount, open: openCount, halfOpen: halfOpenCount },
          totalRecentCalls: memberList.reduce((sum, m) => sum + m.recentCallsCount, 0),
          members: memberList,
        }
      } catch {
        // 单组统计失败不拖垮整帧快照,前端该组显示为 null(与 REST 失败分支一致)
        return null
      }
    }),
  )

  return { groups: groupsWithCount, stats }
}

// ===== 用量段:overview(与 REST /stats/overview 同语义) =====
async function buildUsageSection(): Promise<RelayOpsSnapshot['usage']> {
  const todayStart = bizDayStartUtc(0)
  const yesterdayStart = bizDayStartUtc(1)
  const last7dStart = bizDayStartUtc(6)
  const last30dStart = bizDayStartUtc(29)
  const now = new Date()

  const [today, yesterday, last7d, last30d] = await Promise.all([
    aggregatePeriod(todayStart, now),
    aggregatePeriod(yesterdayStart, todayStart),
    aggregateRange(last7dStart, now),
    aggregateRange(last30dStart, now),
  ])

  return {
    overview: {
      today,
      yesterday,
      delta: {
        callCountDelta: deltaRate(today.callCount, yesterday.callCount),
        totalCostCentsDelta: deltaRate(today.totalCostCents, yesterday.totalCostCents),
        errorRateDelta: today.errorRate - yesterday.errorRate,
      },
      last7d,
      last30d,
    },
  }
}

// ===== 快照组装入口(单帧;段级容错,一段失败不拖垮整帧) =====
/** 单帧组装:每次调用都会打库重建(不加缓存;供缓存层与既有调用方使用) */
async function buildRelayOpsSnapshotFrame(): Promise<RelayOpsSnapshot> {
  const [alerts, channels, usage] = await Promise.all([
    (async (): Promise<RelayOpsSnapshot['alerts']> => {
      try {
        const [rules, events] = await Promise.all([listAlertRules(), listRecentAlertEvents(50)])
        return { rules, events }
      } catch {
        return { rules: [], events: [] }
      }
    })(),
    buildChannelsSection().catch((): RelayOpsSnapshot['channels'] => ({ groups: [], stats: [] })),
    buildUsageSection().catch((): RelayOpsSnapshot['usage'] => ({ overview: null })),
  ])

  return {
    ts: new Date().toISOString(),
    alerts,
    channels,
    usage,
  }
}

// ===== 共享缓存(F-624:多 socket 复用同一帧 + refresh 节流/单飞) =====

/** 快照默认 TTL:5s。推送间隔 15s,窗口内所有连接只重建一次。 */
const DEFAULT_SNAPSHOT_TTL_MS = 5_000
/** refresh 最小间隔:1s。窗口内的 refresh 直接复用缓存帧,不重复打库。 */
const DEFAULT_REFRESH_MIN_INTERVAL_MS = 1_000

interface RelayOpsSnapshotCacheOptions {
  /** 注入时钟(毫秒);测试用,生产默认 Date.now */
  now?: () => number
  /** 缓存有效期(毫秒),默认 5s */
  ttlMs?: number
  /** refresh 最小间隔(毫秒),默认 1s */
  refreshMinIntervalMs?: number
  /** 重建函数,默认 buildRelayOpsSnapshot(测试可注入计数桩) */
  build?: () => Promise<RelayOpsSnapshot>
}

interface RelayOpsSnapshotCache {
  /** 缓存未过期直接复用;过期后由首个请求重建,并发请求共享同一 in-flight Promise */
  get: () => Promise<RelayOpsSnapshot>
  /** 手动刷新:受最小间隔节流;并发 refresh 单飞复用同一 in-flight Promise */
  refresh: () => Promise<RelayOpsSnapshot>
}

/** 创建一份共享缓存(时钟/间隔可注入,便于锁死节流窗口) */
export function createRelayOpsSnapshotCache(
  options: RelayOpsSnapshotCacheOptions = {},
): RelayOpsSnapshotCache {
  const now = options.now ?? Date.now
  const ttlMs = options.ttlMs ?? DEFAULT_SNAPSHOT_TTL_MS
  const refreshMinIntervalMs = options.refreshMinIntervalMs ?? DEFAULT_REFRESH_MIN_INTERVAL_MS
  const build = options.build ?? buildRelayOpsSnapshotFrame

  let cached: RelayOpsSnapshot | null = null
  let cachedAt = 0
  let inFlight: Promise<RelayOpsSnapshot> | null = null
  let lastBuildStartedAt = Number.NEGATIVE_INFINITY

  function rebuild(): Promise<RelayOpsSnapshot> {
    // 单飞:已有在途重建时所有调用方复用同一 Promise,不重复打库
    if (inFlight) return inFlight
    lastBuildStartedAt = now()
    const pending = build().then((snapshot) => {
      cached = snapshot
      cachedAt = now()
      return snapshot
    })
    inFlight = pending
    // 成功/失败都释放在途标记;失败不写缓存,下次请求重试
    const settle = (): void => {
      if (inFlight === pending) inFlight = null
    }
    void pending.then(settle, settle)
    return pending
  }

  return {
    get(): Promise<RelayOpsSnapshot> {
      const snapshot = cached
      // 惰性过期:窗口内直接复用,过期后由本次请求触发一次重建
      if (snapshot !== null && now() - cachedAt < ttlMs) return Promise.resolve(snapshot)
      return rebuild()
    },
    refresh(): Promise<RelayOpsSnapshot> {
      if (inFlight) return inFlight
      const snapshot = cached
      // 节流:最小间隔内不重建,直接复用上一帧
      if (snapshot !== null && now() - lastBuildStartedAt < refreshMinIntervalMs) {
        return Promise.resolve(snapshot)
      }
      return rebuild()
    },
  }
}

/** 进程内共享缓存:所有 WS 连接共用同一份快照(多 socket 只重建一次) */
const sharedSnapshotCache = createRelayOpsSnapshotCache()

/** 读取共享快照(缓存命中直接复用,过期后首个请求重建) */
function getRelayOpsSnapshot(): Promise<RelayOpsSnapshot> {
  return sharedSnapshotCache.get()
}

/** 手动刷新共享快照(受最小间隔节流 + 单飞去重) */
function refreshRelayOpsSnapshot(): Promise<RelayOpsSnapshot> {
  return sharedSnapshotCache.refresh()
}

type RelayOpsSnapshotMode = 'raw' | 'cached' | 'refresh'

interface RelayOpsSnapshotBuildOptions {
  /**
   * 快照读取模式(F-624):
   * - 'raw'(默认):直接重建一帧,不加缓存(既有调用方与单测保持原语义);
   * - 'cached':复用进程内共享缓存,过期后由首个请求重建;
   * - 'refresh':手动刷新,受最小间隔节流 + 单飞去重。
   */
  mode?: RelayOpsSnapshotMode
}

/** 快照入口:raw 直接重建(兼容既有调用方),cached/refresh 走共享缓存 */
export function buildRelayOpsSnapshot(
  options: RelayOpsSnapshotBuildOptions = {},
): Promise<RelayOpsSnapshot> {
  const mode = options.mode ?? 'raw'
  if (mode === 'cached') return getRelayOpsSnapshot()
  if (mode === 'refresh') return refreshRelayOpsSnapshot()
  return buildRelayOpsSnapshotFrame()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠