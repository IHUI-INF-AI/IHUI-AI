// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路由组服务（2026-12-20 立，对标 Magpie routing group）。
 *
 * `group/<slug>` 对外是一个模型名：resolveRoutingGroup 读组与成员（主库 + 15s TTL 缓存），
 * planRoutingGroupOrder 按策略（order / rotate / weight）排出本次请求的有序候选；
 * 转发器（relay-upstream-forwarder.ts 的 forwardToChannel）在入口拦截 group/ 前缀逐个尝试。
 *
 * 读不到 / 未启用 / 无成员一律返回 null，调用方按未知模型处理（回退 ai-service），
 * 不把组解析失败放大成 500。管理面 CRUD 在本文件，路由层只管参数校验与回包。
 */
import { and, asc, count, eq, gte, inArray, sql } from 'drizzle-orm'
import {
  aiModelConfig,
  aiModelConfigModels,
  aiRelayAccountPool,
  aiRelayRoutingGroups,
  aiRelayRoutingGroupMembers,
  llmCallLogs,
  type AiRelayRoutingGroup,
  type AiRelayRoutingGroupMember,
} from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { RELAY_PROVIDERS } from './relay-account-format.js'
import {
  classifyIntentAsync,
  extractIntentText,
  type IntentClassifySource,
  type IntentTier,
} from './relay-intent-router.js'
import { creditOfRow } from './relay-pool-policy.js'

export const ROUTING_GROUP_PREFIX = 'group/'

/** auto/<model> 同名自动组前缀（2026-12-20，对标 Magpie auto/<model>）。 */
export const AUTO_GROUP_PREFIX = 'auto/'

export const ROUTING_GROUP_STRATEGIES = [
  'order',
  'rotate',
  'weight',
  'cheap',
  'fast',
  'usage',
  // 2026-12-20 对齐 Magpie 实际策略集:smart(有额度里最快重置)、pace(剩余额度最充裕)、manual(只用第一个,不切换)
  'smart',
  'pace',
  'manual',
  // 2026-12-20 对标 Magpie 意图路由:按本轮输入复杂度分派——简单走便宜成员,复杂走主力成员。
  'intent',
] as const
export type RoutingGroupStrategy = (typeof ROUTING_GROUP_STRATEGIES)[number]

/** slug：小写字母/数字开头，后可接小写字母/数字/点/下划线/连字符，最长 64。 */
const ROUTING_GROUP_SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/

export function isValidRoutingGroupSlug(slug: string): boolean {
  return ROUTING_GROUP_SLUG_RE.test(slug)
}

/**
 * 解析对外模型名：`group/<slug>` → slug；其他一切（含空、非法 slug）返回 null。
 * 只认精确的 `group/` 前缀（调用方传来的 `stepfun/xxx` 之类前缀不受影响）。
 */
export function parseRoutingGroupModel(model: string | null | undefined): string | null {
  if (typeof model !== 'string') return null
  const trimmed = model.trim()
  if (!trimmed.startsWith(ROUTING_GROUP_PREFIX)) return null
  const slug = trimmed.slice(ROUTING_GROUP_PREFIX.length)
  return isValidRoutingGroupSlug(slug) ? slug : null
}

/**
 * 解析 `auto/<model>` 同名自动组 → 内部模型名；其他返回 null。
 *
 * 语义：Magpie 的 auto/<model> 是把「同名模型来自各供应商的账号」合成一个自动组。
 * 本仓现有链路已具备等价能力——裸模型名在账号池侧按目录快照跨端口选号
 * （chat-auto-resolve.ts），渠道侧 selectChannelCandidates 也按模型名合并候选；
 * 因此 auto/ 只需剥前缀，把请求交回原链路。
 */
export function parseAutoGroupModel(model: string | null | undefined): string | null {
  if (typeof model !== 'string') return null
  const trimmed = model.trim()
  if (!trimmed.startsWith(AUTO_GROUP_PREFIX)) return null
  const inner = trimmed.slice(AUTO_GROUP_PREFIX.length).trim()
  if (!inner || inner.length > 200) return null
  return inner
}

export interface RoutingGroupMemberPlan {
  model: string
  weight: number
  priority: number
}

export interface ResolvedRoutingGroup {
  slug: string
  strategy: RoutingGroupStrategy
  members: RoutingGroupMemberPlan[]
}

function normalizeStrategy(raw: string | null | undefined): RoutingGroupStrategy {
  return (ROUTING_GROUP_STRATEGIES as readonly string[]).includes(raw ?? '')
    ? (raw as RoutingGroupStrategy)
    : 'order'
}

function clampWeight(raw: number | null | undefined): number {
  const n = Math.trunc(Number(raw ?? 1))
  if (!Number.isFinite(n)) return 1
  return Math.min(1000, Math.max(0, n))
}

// ── 进程内 TTL 缓存（15s）：转发热路径每请求都要问一次组，别每次都打两次库 ──
const GROUP_CACHE_TTL_MS = 15_000
const GROUP_CACHE_MAX = 500
const groupCache = new Map<string, { value: ResolvedRoutingGroup | null; expiresAt: number }>()

/** 写路径（建/改/删/换成员）后失效对应 slug；不传 = 全清。 */
export function invalidateRoutingGroupCache(slug?: string): void {
  if (slug) groupCache.delete(slug)
  else groupCache.clear()
}

function pruneGroupCache(): void {
  if (groupCache.size < GROUP_CACHE_MAX) return
  const now = Date.now()
  for (const [key, entry] of groupCache) {
    if (entry.expiresAt <= now) groupCache.delete(key)
  }
  if (groupCache.size < GROUP_CACHE_MAX) return
  const oldest = groupCache.keys().next()
  if (typeof oldest.value === 'string') groupCache.delete(oldest.value)
}

/**
 * 解析 `group/<slug>` → 组（策略 + 启用成员，按 priority 升序）。
 * 无此组 / 已停用 / 无启用成员 / 查询异常 → null。
 */
export async function resolveRoutingGroup(slug: string): Promise<ResolvedRoutingGroup | null> {
  const cached = groupCache.get(slug)
  if (cached && cached.expiresAt > Date.now()) return cached.value
  try {
    const groups = await db
      .select({
        id: aiRelayRoutingGroups.id,
        strategy: aiRelayRoutingGroups.strategy,
      })
      .from(aiRelayRoutingGroups)
      .where(and(eq(aiRelayRoutingGroups.slug, slug), eq(aiRelayRoutingGroups.enabled, true)))
      .limit(1)
    const group = groups[0]
    let value: ResolvedRoutingGroup | null = null
    if (group) {
      const rows = await db
        .select({
          model: aiRelayRoutingGroupMembers.model,
          weight: aiRelayRoutingGroupMembers.weight,
          priority: aiRelayRoutingGroupMembers.priority,
        })
        .from(aiRelayRoutingGroupMembers)
        .where(
          and(
            eq(aiRelayRoutingGroupMembers.groupId, group.id),
            eq(aiRelayRoutingGroupMembers.enabled, true),
          ),
        )
        .orderBy(asc(aiRelayRoutingGroupMembers.priority), asc(aiRelayRoutingGroupMembers.createdAt))
      const members: RoutingGroupMemberPlan[] = rows
        .map((r) => ({
          model: r.model.trim(),
          weight: clampWeight(r.weight),
          priority: r.priority,
        }))
        .filter((m) => m.model.length > 0)
      if (members.length > 0) {
        value = { slug, strategy: normalizeStrategy(group.strategy), members }
      }
    }
    pruneGroupCache()
    groupCache.set(slug, { value, expiresAt: Date.now() + GROUP_CACHE_TTL_MS })
    return value
  } catch (e) {
    logger.warn('[relay-routing-group] 路由组解析失败(降级为未知模型)', {
      slug,
      error: e instanceof Error ? e.message : String(e),
    })
    return null
  }
}

export interface PlanOrderOptions {
  /** rotate 策略起点（每次请求自增，取模决定从谁开头） */
  rotateSeed?: number
  /** weight 策略的随机源（测试注入；默认 Math.random） */
  random?: () => number
  /** intent 策略读取的本轮 messages（OpenAI 风格，取最后一条 user 文本判复杂度） */
  messages?: unknown[]
  /**
   * 会话粘性键（2026-12-20，对标 Magpie 会话粘性 / prompt cache 保护）：
   * rotate / weight 策略下，同一个键在 30 分钟内优先复用上次选中的成员（排到第一位），
   * 避免同一会话每轮换模型导致上游 prompt cache 失效。其他策略忽略此字段。
   */
  stickyKey?: string
  /** 当前时刻（测试注入；默认 Date.now） */
  now?: number
}

/** 加权无放回抽样：weight 越大越可能排在前面；全 0 权重退化为原顺序。 */
function weightedOrder(
  members: RoutingGroupMemberPlan[],
  random: () => number,
): RoutingGroupMemberPlan[] {
  const pool = members.map((m) => ({ ...m, w: m.weight > 0 ? m.weight : 0 }))
  const out: RoutingGroupMemberPlan[] = []
  while (pool.length > 0) {
    const total = pool.reduce((sum, m) => sum + m.w, 0)
    let idx = 0
    if (total > 0) {
      let r = random() * total
      for (let i = 0; i < pool.length; i++) {
        const candidate = pool[i]
        if (!candidate) break
        r -= candidate.w
        if (r < 0) {
          idx = i
          break
        }
        idx = i
      }
    }
    const picked = pool.splice(idx, 1)[0]
    if (!picked) break
    out.push({ model: picked.model, weight: picked.weight, priority: picked.priority })
  }
  return out
}

/**
 * 本次请求的成员尝试顺序（纯函数，确定性只受 opts 影响）。
 * - order：按 priority 升序（resolve 已排好）
 * - rotate：按 rotateSeed 取模轮转开头，保留原相对顺序
 * - weight：加权无放回抽样
 */
export function planRoutingGroupOrder(
  group: ResolvedRoutingGroup,
  opts: PlanOrderOptions = {},
): RoutingGroupMemberPlan[] {
  const members = group.members
  if (members.length <= 1) return members.slice()
  switch (group.strategy) {
    case 'rotate': {
      const n = members.length
      const seed = ((Math.trunc(opts.rotateSeed ?? 0) % n) + n) % n
      return [...members.slice(seed), ...members.slice(0, seed)]
    }
    case 'weight':
      return weightedOrder(members, opts.random ?? Math.random)
    case 'order':
    default:
      return members.slice()
  }
}

const rotateSeeds = new Map<string, number>()

/** 每请求给 rotate 取一个进程内自增序号（重启归零只影响轮转起点，不丢正确性）。 */
export function nextRoutingGroupRotateSeed(slug: string): number {
  const next = (rotateSeeds.get(slug) ?? 0) + 1
  rotateSeeds.set(slug, next)
  return next
}

// ── 动态策略（cheap / fast / usage / smart / pace）：按真实数据给成员打分排序 ──
// 数据口径（60s 缓存，读副本）：
// - cheap：ai_model_config_models 的 inputPricePer1k + outputPricePer1k（缺价排最后）
// - fast：llm_call_logs 近 24h 平均 latencyMs（无样本排最后）
// - usage：llm_call_logs 近 24h 调用次数最少者优先（无样本 = 0 次）
// - smart（对标 Magpie「有额度的订阅里用最快重置的」）：成员可服务账号池的
//   extraMetadata.quotaSnapshot（余额探针落库，见 admin/relay-account-pool.ts）里
//   有额度账号的最早 resetsAt 优先；无快照排最后
// - pace（对标 Magpie「本周剩余额度最充裕的」）：成员可服务账号池剩余积分合计最高优先；未知排最后
// 查询异常一律回落原顺序，不让动态策略把请求打挂。

export interface RoutingStrategyMetric {
  price: number | null
  latencyMs: number | null
  calls: number | null
  /** smart：可服务账号里最早的重置时刻（ms epoch） */
  earliestResetAt: number | null
  /** pace：可服务账号剩余积分合计 */
  remainingCredit: number | null
}

type ModelMetric = RoutingStrategyMetric

const METRIC_CACHE_TTL_MS = 60_000
const METRIC_CACHE_MAX = 2_000
const metricCache = new Map<string, { value: ModelMetric; expiresAt: number }>()

function parseResetsAtMs(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw
  if (typeof raw === 'string' && raw.trim() !== '') {
    const t = Date.parse(raw)
    return Number.isFinite(t) ? t : null
  }
  return null
}

/** 读账号行 extraMetadata.quotaSnapshot（admin 查余额成功时落库的快照）。无快照 → null。 */
function readQuotaSnapshotMeta(
  extraMetadata: unknown,
): { resetsAtMs: number | null; remaining: number | null } | null {
  if (!extraMetadata || typeof extraMetadata !== 'object' || Array.isArray(extraMetadata)) {
    return null
  }
  const snap = (extraMetadata as Record<string, unknown>)['quotaSnapshot']
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return null
  const rec = snap as Record<string, unknown>
  const remaining = typeof rec['remaining'] === 'number' && Number.isFinite(rec['remaining'])
    ? rec['remaining']
    : null
  return { resetsAtMs: parseResetsAtMs(rec['resetsAt']), remaining }
}

async function loadModelMetrics(models: string[]): Promise<Map<string, ModelMetric>> {
  const result = new Map<string, ModelMetric>()
  const missing: string[] = []
  const now = Date.now()
  for (const m of models) {
    const hit = metricCache.get(m)
    if (hit && hit.expiresAt > now) result.set(m, hit.value)
    else if (!missing.includes(m)) missing.push(m)
  }
  if (missing.length === 0) return result

  const fresh = new Map<string, ModelMetric>()
  for (const m of missing) {
    fresh.set(m, {
      price: null,
      latencyMs: null,
      calls: null,
      earliestResetAt: null,
      remainingCredit: null,
    })
  }

  try {
    const priceRows = await dbRead
      .select({
        modelId: aiModelConfigModels.modelId,
        configId: aiModelConfigModels.configId,
        price: sql<string>`coalesce(${aiModelConfigModels.inputPricePer1k}, 0) + coalesce(${aiModelConfigModels.outputPricePer1k}, 0)`,
      })
      .from(aiModelConfigModels)
      .where(inArray(aiModelConfigModels.modelId, missing))
    for (const row of priceRows) {
      const v = Number(row.price)
      if (!Number.isFinite(v)) continue
      const cur = fresh.get(row.modelId)
      if (cur && (cur.price === null || v < cur.price)) cur.price = v
    }

    const since = new Date(now - 24 * 3600 * 1000)
    const statRows = await dbRead
      .select({
        model: llmCallLogs.model,
        calls: count(),
        avgLatency: sql<string>`avg(${llmCallLogs.latencyMs})`,
      })
      .from(llmCallLogs)
      .where(and(gte(llmCallLogs.createdAt, since), inArray(llmCallLogs.model, missing)))
      .groupBy(llmCallLogs.model)
    for (const row of statRows) {
      const cur = fresh.get(row.model)
      if (!cur) continue
      cur.calls = Number(row.calls)
      const lat = Number(row.avgLatency)
      cur.latencyMs = Number.isFinite(lat) ? lat : null
    }

    // smart / pace：模型 → 可服务账号池 provider（配置里挂的 providerCode + 模型名池前缀）
    const providerCodesByModel = new Map<string, Set<string>>()
    const addProviderCode = (model: string, code: string): void => {
      let set = providerCodesByModel.get(model)
      if (!set) {
        set = new Set()
        providerCodesByModel.set(model, set)
      }
      set.add(code)
    }
    const configIds = new Set<number>()
    for (const r of priceRows) configIds.add(r.configId)
    if (configIds.size > 0) {
      const cfgRows = await dbRead
        .select({ id: aiModelConfig.id, providerCode: aiModelConfig.providerCode })
        .from(aiModelConfig)
        .where(inArray(aiModelConfig.id, Array.from(configIds)))
      const codeById = new Map<number, string>()
      for (const c of cfgRows) codeById.set(c.id, c.providerCode)
      for (const r of priceRows) {
        const code = codeById.get(r.configId)
        if (code) addProviderCode(r.modelId, code)
      }
    }
    for (const m of missing) {
      const slash = m.indexOf('/')
      if (slash <= 0) continue
      const prefix = m.slice(0, slash)
      if ((RELAY_PROVIDERS as readonly string[]).includes(prefix)) addProviderCode(m, prefix)
    }
    const providerSet = new Set<string>()
    for (const set of providerCodesByModel.values()) for (const c of set) providerSet.add(c)

    if (providerSet.size > 0) {
      const accountRows = await dbRead
        .select({
          id: aiRelayAccountPool.id,
          providerCode: aiRelayAccountPool.providerCode,
          isEnabled: aiRelayAccountPool.isEnabled,
          tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
          extraMetadata: aiRelayAccountPool.extraMetadata,
        })
        .from(aiRelayAccountPool)
        .where(inArray(aiRelayAccountPool.providerCode, Array.from(providerSet)))
      const providerStat = new Map<
        string,
        { creditSum: number; creditKnown: number; earliestResetAt: number | null }
      >()
      for (const row of accountRows) {
        if (!row.isEnabled || row.tempUnschedulable) continue
        let stat = providerStat.get(row.providerCode)
        if (!stat) {
          stat = { creditSum: 0, creditKnown: 0, earliestResetAt: null }
          providerStat.set(row.providerCode, stat)
        }
        const credit = creditOfRow({
          id: row.id,
          providerCode: row.providerCode,
          priority: 0,
          weight: 1,
          lastUsedAt: null,
          tokenExpiresAt: null,
          extraMetadata: row.extraMetadata,
        })
        if (credit !== null) {
          stat.creditSum += credit
          stat.creditKnown += 1
        }
        const snap = readQuotaSnapshotMeta(row.extraMetadata)
        // smart 只认「还有额度」的账号：剩余量已知且 ≤ 0 的跳过
        if (snap && snap.resetsAtMs !== null && (snap.remaining === null || snap.remaining > 0)) {
          stat.earliestResetAt =
            stat.earliestResetAt === null
              ? snap.resetsAtMs
              : Math.min(stat.earliestResetAt, snap.resetsAtMs)
        }
      }
      for (const [model, codes] of providerCodesByModel) {
        const cur = fresh.get(model)
        if (!cur) continue
        for (const code of codes) {
          const stat = providerStat.get(code)
          if (!stat) continue
          if (stat.creditKnown > 0) cur.remainingCredit = (cur.remainingCredit ?? 0) + stat.creditSum
          if (stat.earliestResetAt !== null) {
            cur.earliestResetAt =
              cur.earliestResetAt === null
                ? stat.earliestResetAt
                : Math.min(cur.earliestResetAt, stat.earliestResetAt)
          }
        }
      }
    }
  } catch (e) {
    logger.warn('[relay-routing-group] 动态策略取数失败(回落原顺序)', {
      error: e instanceof Error ? e.message : String(e),
    })
    return result
  }

  if (metricCache.size > METRIC_CACHE_MAX) metricCache.clear()
  for (const [m, value] of fresh) {
    metricCache.set(m, { value, expiresAt: now + METRIC_CACHE_TTL_MS })
    result.set(m, value)
  }
  return result
}

/** 按指标升序稳定排序（同分保持原顺序）。导出供单测注入指标。 */
export function sortMembersByMetric(
  members: RoutingGroupMemberPlan[],
  metricOf: (model: string) => number,
): RoutingGroupMemberPlan[] {
  return members
    .map((member, index) => ({ member, index, score: metricOf(member.model) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((x) => x.member)
}

/** 动态策略的排序分（升序 = 优先；缺数给 +∞ 排到最后）。导出供单测。 */
export function strategyScoreOf(
  strategy: RoutingGroupStrategy,
  metric: RoutingStrategyMetric | undefined,
): number {
  if (strategy === 'cheap') return metric?.price ?? Number.POSITIVE_INFINITY
  if (strategy === 'fast') return metric?.latencyMs ?? Number.POSITIVE_INFINITY
  if (strategy === 'usage') return metric?.calls ?? 0
  if (strategy === 'smart') return metric?.earliestResetAt ?? Number.POSITIVE_INFINITY
  if (strategy === 'pace') {
    return metric?.remainingCredit === null || metric?.remainingCredit === undefined
      ? Number.POSITIVE_INFINITY
      : -metric.remainingCredit
  }
  return 0
}

const DYNAMIC_ROUTING_STRATEGIES: readonly RoutingGroupStrategy[] = [
  'cheap',
  'fast',
  'usage',
  'smart',
  'pace',
]

/**
 * intent 策略的成员顺序（纯函数，导出供单测）：复杂请求保持原优先级顺序（主力先上），
 * 简单请求按 cheap 分（input+output 单价）升序挑最便宜的优先。
 */
export function planIntentOrder(
  members: RoutingGroupMemberPlan[],
  tier: IntentTier,
  metricOf: (model: string) => RoutingStrategyMetric | undefined,
): RoutingGroupMemberPlan[] {
  if (tier !== 'simple') return members.slice()
  return sortMembersByMetric(members, (model) => strategyScoreOf('cheap', metricOf(model)))
}

// ── 路由组会话粘性（2026-12-20，对标 Magpie 会话粘性 / prompt cache 保护）──
// rotate / weight 会不断换成员；同一会话（affinityKey / userId）若每轮换模型，上游 prompt cache 全废。
// 这里记「会话键 → 上次选中成员」30 分钟，期间同一会话把该成员排到第一位；成员被移出组则自然回落。

const STICKY_TTL_MS = 30 * 60 * 1000
const STICKY_CACHE_MAX = 2_000
const stickyPicks = new Map<string, { model: string; expiresAt: number }>()

/** 清空会话粘性表（单测用）。 */
export function resetRoutingGroupStickyForTest(): void {
  stickyPicks.clear()
}

function stickyMapKey(slug: string, key: string): string {
  return `${slug}\u0000${key}`
}

function stickyLookup(slug: string, key: string, now: number): string | null {
  const mapKey = stickyMapKey(slug, key)
  const hit = stickyPicks.get(mapKey)
  if (!hit) return null
  if (hit.expiresAt <= now) {
    stickyPicks.delete(mapKey)
    return null
  }
  return hit.model
}

function stickyRemember(slug: string, key: string, model: string, now: number): void {
  const mapKey = stickyMapKey(slug, key)
  if (!stickyPicks.has(mapKey) && stickyPicks.size >= STICKY_CACHE_MAX) {
    const oldest = stickyPicks.keys().next().value
    if (oldest !== undefined) stickyPicks.delete(oldest)
  }
  stickyPicks.delete(mapKey)
  stickyPicks.set(mapKey, { model, expiresAt: now + STICKY_TTL_MS })
}

/** 按策略算出基础尝试顺序（不含会话粘性后处理）。 */
async function computeRoutingGroupOrder(
  group: ResolvedRoutingGroup,
  opts: PlanOrderOptions,
): Promise<RoutingGroupMemberPlan[]> {
  if (group.strategy === 'manual') return group.members.slice(0, 1)
  if (group.strategy === 'intent') {
    if (group.members.length <= 1) return group.members.slice()
    const verdict = await classifyIntentAsync(extractIntentText(opts.messages ?? []))
    if (verdict.tier !== 'simple') return group.members.slice()
    const metrics = await loadModelMetrics(group.members.map((m) => m.model))
    return planIntentOrder(group.members, verdict.tier, (model) => metrics.get(model))
  }
  if (!DYNAMIC_ROUTING_STRATEGIES.includes(group.strategy)) {
    return planRoutingGroupOrder(group, opts)
  }
  if (group.members.length <= 1) return group.members.slice()
  const metrics = await loadModelMetrics(group.members.map((m) => m.model))
  const strategy = group.strategy
  return sortMembersByMetric(group.members, (model) => strategyScoreOf(strategy, metrics.get(model)))
}

/**
 * 本次请求的最终尝试顺序：
 * - manual（对标 Magpie 手动）：只用优先级最高的第一个成员，失败也不换下一个；
 * - intent（对标 Magpie 意图路由）：简单输入走最便宜成员，复杂输入保持优先级顺序；
 * - 动态策略（cheap / fast / usage / smart / pace）走真数排序；
 * - 其余（order / rotate / weight）直接走 planRoutingGroupOrder；
 * - rotate / weight 且给了 stickyKey 时做会话粘性：30 分钟内同一会话优先复用上次选中的成员。
 */
export async function planRoutingGroupForRequest(
  group: ResolvedRoutingGroup,
  opts: PlanOrderOptions = {},
): Promise<RoutingGroupMemberPlan[]> {
  const ordered = await computeRoutingGroupOrder(group, opts)
  if (group.strategy !== 'rotate' && group.strategy !== 'weight') return ordered
  if (!opts.stickyKey || ordered.length === 0) return ordered
  const now = opts.now ?? Date.now()
  const prev = stickyLookup(group.slug, opts.stickyKey, now)
  const first = ordered[0]
  const pickedModel = first?.model
  if (prev) {
    const idx = ordered.findIndex((m) => m.model === prev)
    if (idx >= 0) {
      if (idx > 0) {
        const [hit] = ordered.splice(idx, 1)
        if (hit) ordered.unshift(hit)
      }
      stickyRemember(group.slug, opts.stickyKey, prev, now)
      return ordered
    }
    // 上次粘住的成员已被移出组：落到本次第一个，并重新记粘性
  }
  if (pickedModel) stickyRemember(group.slug, opts.stickyKey, pickedModel, now)
  return ordered
}

export interface RoutingGroupPlanPreview {
  slug: string
  strategy: RoutingGroupStrategy
  /** 仅 intent 策略有值：本轮 messages 的复杂度判定结果（source/model 标明规则/内置小模型/外部小模型） */
  intent: {
    tier: IntentTier
    score: number
    signals: string[]
    source?: IntentClassifySource
    model?: string
  } | null
  /** 本次请求的最终尝试顺序 */
  ordered: RoutingGroupMemberPlan[]
  /** 每个成员的当前打分（越小越优先；null = 该策略不打分或无指标） */
  members: Array<{
    model: string
    priority: number
    weight: number
    score: number | null
    metric: RoutingStrategyMetric | null
  }>
}

/**
 * 路由组实时预览（2026-12-20，对标 Magpie「路由实时视图」）：
 * 按当前真实指标与（可选）本轮 messages 现场算一次请求的尝试顺序和每个成员的打分，不真的发上游请求。
 * 指标走与转发同一份 60s 缓存（刚算过的不会重复查库）。
 */
export async function previewRoutingGroupPlan(
  group: ResolvedRoutingGroup,
  opts: PlanOrderOptions = {},
): Promise<RoutingGroupPlanPreview> {
  const intentVerdict =
    group.strategy === 'intent' ? await classifyIntentAsync(extractIntentText(opts.messages ?? [])) : null
  const ordered = await planRoutingGroupForRequest(group, opts)
  let metrics = new Map<string, ModelMetric>()
  const scoredStrategy: RoutingGroupStrategy | null =
    DYNAMIC_ROUTING_STRATEGIES.includes(group.strategy)
      ? group.strategy
      : group.strategy === 'intent' && intentVerdict?.tier === 'simple'
        ? 'cheap'
        : null
  if (scoredStrategy && group.members.length > 0) {
    metrics = await loadModelMetrics(group.members.map((m) => m.model))
  }
  const members = group.members.map((m) => {
    if (!scoredStrategy) {
      return { model: m.model, priority: m.priority, weight: m.weight, score: null, metric: null }
    }
    const metric = metrics.get(m.model) ?? null
    const rawScore = strategyScoreOf(scoredStrategy, metric ?? undefined)
    return {
      model: m.model,
      priority: m.priority,
      weight: m.weight,
      score: Number.isFinite(rawScore) ? rawScore : null,
      metric,
    }
  })
  return { slug: group.slug, strategy: group.strategy, intent: intentVerdict, ordered, members }
}

// ── 管理面 CRUD ──

export interface RoutingGroupWithMembers extends AiRelayRoutingGroup {
  members: AiRelayRoutingGroupMember[]
}

export interface RoutingGroupMemberInput {
  model: string
  weight?: number
  priority?: number
  enabled?: boolean
}

export interface CreateRoutingGroupInput {
  slug: string
  displayName?: string | null
  strategy?: string
  remark?: string | null
  members?: RoutingGroupMemberInput[]
}

export interface UpdateRoutingGroupInput {
  displayName?: string | null
  strategy?: string
  enabled?: boolean
  remark?: string | null
  members?: RoutingGroupMemberInput[]
}

function normalizeMemberInputs(inputs: RoutingGroupMemberInput[]) {
  return inputs
    .map((m, i) => ({
      model: String(m.model ?? '').trim(),
      weight: clampWeight(m.weight ?? 1),
      priority: Number.isFinite(m.priority) ? Math.trunc(m.priority as number) : i,
      enabled: m.enabled ?? true,
    }))
    .filter((m) => m.model.length > 0)
}

export async function listRoutingGroups(): Promise<RoutingGroupWithMembers[]> {
  const [groups, members] = await Promise.all([
    dbRead.select().from(aiRelayRoutingGroups),
    dbRead.select().from(aiRelayRoutingGroupMembers),
  ])
  const byGroup = new Map<string, AiRelayRoutingGroupMember[]>()
  for (const m of members) {
    const bucket = byGroup.get(m.groupId)
    if (bucket) bucket.push(m)
    else byGroup.set(m.groupId, [m])
  }
  return groups
    .slice()
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((g) => ({
      ...g,
      members: (byGroup.get(g.id) ?? [])
        .slice()
        .sort((a, b) => a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime()),
    }))
}

/**
 * 新建路由组（带成员）。slug 非法抛 Error('INVALID_SLUG')；重名由唯一约束抛 23505，路由层兜。
 */
export async function createRoutingGroup(
  input: CreateRoutingGroupInput,
): Promise<RoutingGroupWithMembers> {
  if (!isValidRoutingGroupSlug(input.slug)) throw new Error('INVALID_SLUG')
  const inserted = await db
    .insert(aiRelayRoutingGroups)
    .values({
      slug: input.slug,
      displayName: input.displayName ?? null,
      strategy: normalizeStrategy(input.strategy),
      remark: input.remark ?? null,
    })
    .returning()
  const group = inserted[0] as AiRelayRoutingGroup
  let members: AiRelayRoutingGroupMember[] = []
  if (input.members?.length) {
    members = await replaceRoutingGroupMembers(group.id, input.members)
  }
  invalidateRoutingGroupCache(group.slug)
  return { ...group, members }
}

/** 更新路由组（字段 + 可选整组替换成员）。找不到返回 null。 */
export async function updateRoutingGroup(
  id: string,
  patch: UpdateRoutingGroupInput,
): Promise<RoutingGroupWithMembers | null> {
  const existing = await db
    .select()
    .from(aiRelayRoutingGroups)
    .where(eq(aiRelayRoutingGroups.id, id))
    .limit(1)
  const row = existing[0]
  if (!row) return null
  const values: Partial<typeof aiRelayRoutingGroups.$inferInsert> = { updatedAt: new Date() }
  if (patch.displayName !== undefined) values.displayName = patch.displayName
  if (patch.strategy !== undefined) values.strategy = normalizeStrategy(patch.strategy)
  if (patch.enabled !== undefined) values.enabled = patch.enabled
  if (patch.remark !== undefined) values.remark = patch.remark
  const updated = await db
    .update(aiRelayRoutingGroups)
    .set(values)
    .where(eq(aiRelayRoutingGroups.id, id))
    .returning()
  const group = (updated[0] ?? row) as AiRelayRoutingGroup
  let members: AiRelayRoutingGroupMember[]
  if (patch.members !== undefined) {
    members = await replaceRoutingGroupMembers(id, patch.members)
  } else {
    members = await db
      .select()
      .from(aiRelayRoutingGroupMembers)
      .where(eq(aiRelayRoutingGroupMembers.groupId, id))
      .orderBy(asc(aiRelayRoutingGroupMembers.priority), asc(aiRelayRoutingGroupMembers.createdAt))
  }
  invalidateRoutingGroupCache(group.slug)
  return { ...group, members }
}

/** 删除路由组（成员级联删除）。返回是否真删掉。 */
export async function deleteRoutingGroup(id: string): Promise<boolean> {
  const deleted = await db
    .delete(aiRelayRoutingGroups)
    .where(eq(aiRelayRoutingGroups.id, id))
    .returning({ id: aiRelayRoutingGroups.id, slug: aiRelayRoutingGroups.slug })
  for (const row of deleted) invalidateRoutingGroupCache(row.slug)
  return deleted.length > 0
}

/** 整组替换成员（先删后插，同一事务）。返回新成员行（已按 priority 排序）。 */
export async function replaceRoutingGroupMembers(
  groupId: string,
  inputs: RoutingGroupMemberInput[],
): Promise<AiRelayRoutingGroupMember[]> {
  const normalized = normalizeMemberInputs(inputs)
  return db.transaction(async (tx) => {
    await tx
      .delete(aiRelayRoutingGroupMembers)
      .where(eq(aiRelayRoutingGroupMembers.groupId, groupId))
    if (normalized.length === 0) return []
    const inserted = await tx
      .insert(aiRelayRoutingGroupMembers)
      .values(normalized.map((m) => ({ groupId, ...m })))
      .returning()
    return inserted
      .slice()
      .sort((a, b) => a.priority - b.priority || a.createdAt.getTime() - b.createdAt.getTime())
  })
}