// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import { createHash } from 'node:crypto'
import type { Redis } from 'ioredis'
import { eq, sql, and, gte, lte, sum, desc, count, isNotNull, type SQL } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import {
  aiCostRecords,
  aiBudgets,
  users,
  vipLevels,
  userVips,
  tenantMembers,
  type AiCostRecord,
} from '@ihui/database'
import { requireAdmin } from './require-permission.js'
import { LIVE_COST_RECORD_INTERNAL_TEST_FILTER } from '../services/external-business-scope.js'
import { success, error } from '../utils/response.js'
import { roundCents as round6 } from '../utils/math.js'
import { parsePositiveInt } from '../utils/positive-int.js'
import { calculateCost, findActivePricingForMode } from '../services/pricing-service.js'
import { resolvePrice, type ResolvedPrice } from '../services/pricing-engine.js'
import { getLlmPointsRates } from '../services/llm-points-pricing.js'
import { resolvePersonalPoolCost } from '../services/personal-pool-cost.js'
import { checkOrgSpendBudget } from '../services/org-policy-service.js'
import { getUserDailyCostLimit } from '../services/budget-alert-service.js'
import { config } from '../config/index.js'
import { logger } from '../utils/logger.js'
import {
  recordAiCallSample,
  recordAiCostWriteFailure,
  type AiCallStatus,
  type AiCallType,
} from './business-metrics.js'

// =============================================================================
// Prompt 缓存 (L1 内存 LRU + L2 Redis 分布式双层)
// =============================================================================

interface CacheEntry {
  response: unknown
  expiredAt: number
}

const promptCache = new Map<string, CacheEntry>()
const CACHE_MAX = 500
const CACHE_TTL_MS = 10 * 60 * 1000 // 10 分钟
const CACHE_TTL_SEC = Math.floor(CACHE_TTL_MS / 1000)
const REDIS_PROMPT_CACHE_PREFIX = 'prompt:cache:'

// P2-3 L2 Redis 客户端:在 aiCostPlugin 注册时由 server.redis 注入(null 表示 Redis 不可用,降级为仅 L1)
let redisClient: Redis | null = null

// P3-1 缓存实时计数器(供 admin 看板查询,与 dashboard 的 cacheHitRate(从 DB 算)互补)
const promptCacheMetrics = {
  hits: 0, // L1 命中次数
  misses: 0, // L1 未命中次数(L2 命中或全 miss)
  l2Hits: 0, // L2 Redis 命中次数
  l2Misses: 0, // L2 Redis 未命中次数
  errors: 0, // L2 Redis 异常次数
}

/**
 * 计算 prompt 缓存键(SHA-256)。
 *
 * P4-5: cache key 含 model + tenantId 维度,避免:
 * - 同一 prompt 不同 model 共享缓存(风格/格式不符预期)
 * - 多租户场景共享缓存(隔离弱点)
 *
 * 向后兼容:不传 model/tenantId 时退化为 sha256(prompt)(与旧版一致)。
 */
function hashPrompt(prompt: string, model?: string, tenantId?: string): string {
  const parts: string[] = []
  if (tenantId) parts.push(`tenant:${tenantId}`)
  if (model) parts.push(`model:${model}`)
  parts.push(prompt)
  return createHash('sha256').update(parts.join('|')).digest('hex')
}

/**
 * 查询 prompt 缓存 (仅 L1 内存, 同步, 向后兼容)。
 *
 * 真 LRU + 命中续期: Map 迭代顺序按插入序, 命中后 delete + 重新 set 移到末尾(MRU 端),
 * 淘汰时 promptCache.keys().next().value 指向 LRU 端(最久未访问)。
 * 同时续期 expiredAt = now + CACHE_TTL_MS, 热点 prompt 永不过期。
 *
 * 注: 此函数只查 L1, 不查 L2 Redis。需要 L1+L2 双层查询请用 getCachedPromptAsync。
 */
export function getCachedPrompt(prompt: string, model?: string, tenantId?: string): unknown | null {
  const key = hashPrompt(prompt, model, tenantId)
  const entry = promptCache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiredAt) {
    promptCache.delete(key)
    return null
  }
  // 命中: 删除后重新插入到末尾(MRU 端) + 续期 TTL
  promptCache.delete(key)
  entry.expiredAt = Date.now() + CACHE_TTL_MS
  promptCache.set(key, entry)
  return entry.response
}

/**
 * 查询 prompt 缓存 (L1 内存 + L2 Redis 双层, 异步)。
 *
 * 流程: L1 命中 → 返回 + L1 续期(已实现);L1 未命中 → 异步查 L2 Redis,L2 命中 → 回填 L1 + 返回;
 * L2 未命中 → 返回 null。L2 异常降级返回 null(不阻塞主链路)。
 *
 * P2-3: 跨实例部署时, A 实例写入的缓存只在自己 L1, 通过 L2 Redis 让 B 实例也能命中。
 */
async function getCachedPromptAsync(
  prompt: string,
  model?: string,
  tenantId?: string,
): Promise<unknown | null> {
  // L1 查询(与同步版同逻辑)
  const key = hashPrompt(prompt, model, tenantId)
  const entry = promptCache.get(key)
  if (entry) {
    if (Date.now() <= entry.expiredAt) {
      // L1 命中: 续期 + 移到 MRU 端
      promptCache.delete(key)
      entry.expiredAt = Date.now() + CACHE_TTL_MS
      promptCache.set(key, entry)
      promptCacheMetrics.hits++
      return entry.response
    }
    promptCache.delete(key)
  }
  promptCacheMetrics.misses++

  // L2 查询(Redis)
  if (!redisClient) return null
  try {
    const raw = await redisClient.get(REDIS_PROMPT_CACHE_PREFIX + key)
    if (raw === null) {
      promptCacheMetrics.l2Misses++
      return null
    }
    // L2 命中: 回填 L1 + 返回
    promptCacheMetrics.l2Hits++
    const response = JSON.parse(raw) as unknown
    setCachedPrompt(prompt, response) // 同步回填 L1(含 LRU 淘汰逻辑)
    return response
  } catch (err) {
    // L2 异常降级: 不阻塞主链路,只 log warn + 计数
    promptCacheMetrics.errors++
    logger.warn(`[ai-cost] L2 Redis getCachedPromptAsync 异常, 降级返回 null: ${String(err)}`)
    return null
  }
}

/** 写入 prompt 缓存 (L1 内存 + L2 Redis 异步写入)。 */
export function setCachedPrompt(
  prompt: string,
  response: unknown,
  model?: string,
  tenantId?: string,
): void {
  const key = hashPrompt(prompt, model, tenantId)
  if (promptCache.size >= CACHE_MAX) {
    // 淘汰最旧条目
    const firstKey = promptCache.keys().next().value
    if (firstKey) promptCache.delete(firstKey)
  }
  promptCache.set(key, { response, expiredAt: Date.now() + CACHE_TTL_MS })

  // P2-3 L2 Redis 异步写入(fire-and-forget,失败仅 log warn 不阻塞主链路)
  if (redisClient) {
    void (async () => {
      try {
        await redisClient.set(
          REDIS_PROMPT_CACHE_PREFIX + key,
          JSON.stringify(response),
          'EX',
          CACHE_TTL_SEC,
        )
      } catch (err) {
        promptCacheMetrics.errors++
        logger.warn(`[ai-cost] L2 Redis setCachedPrompt 异常, 跳过 L2 写入: ${String(err)}`)
      }
    })()
  }
}

/** 清空 prompt 缓存 (仅 L1;L2 由 TTL 自动过期,不做批量 DEL 避免阻塞 Redis)。 */
export function clearPromptCache(): void {
  promptCache.clear()
}

/**
 * Prompt 缓存包装器 (L1+L2 双层): 命中直接返回 {cached: true}, 未命中调用 upstreamFetch 后写入缓存再返回 {cached: false}。
 *
 * 缓存读写异常 try/catch 兜底降级, 不阻塞主流程(任何异常都退化为直取 upstream)。
 *
 * 注: 流式对话暂不启用此包装器(缓存整段响应会破坏首 token 延迟, 与 streamToClient 的
 * 增量推送语义冲突), 供未来非流式端点(如批量翻译/嵌入/单轮问答)使用。
 */
async function cachedStreamWrapper<T>(
  prompt: string,
  upstreamFetch: () => Promise<T>,
  model?: string,
  tenantId?: string,
): Promise<{ cached: boolean; response: T }> {
  try {
    const hit = await getCachedPromptAsync(prompt, model, tenantId)
    if (hit !== null) {
      return { cached: true, response: hit as T }
    }
  } catch (err) {
    logger.warn(`[ai-cost] getCachedPromptAsync 异常, 降级直取 upstream: ${String(err)}`)
  }
  const response = await upstreamFetch()
  try {
    setCachedPrompt(prompt, response, model, tenantId)
  } catch (err) {
    logger.warn(`[ai-cost] setCachedPrompt 异常, 跳过缓存写入: ${String(err)}`)
  }
  return { cached: false, response }
}

// =============================================================================
// Token 预算控制
// =============================================================================

interface BudgetCheckResult {
  allowed: boolean
  reason?: string
}

/** 检查预算: 按用户/租户/模型维度, 返回是否允许调用。 */
export async function checkBudget(
  scope: 'user' | 'tenant' | 'model',
  scopeKey: string,
  model?: string,
): Promise<BudgetCheckResult> {
  // G6 企业治理面(2026-10-30 立):ORG_POLICIES_ENABLED 开启时叠加组织日花费预算
  // (org_policies.spend_budget_daily)。min(个人,组织)语义:两维各自独立判定、任一触顶即拒,
  // 等效取更严的一档;无组织/无策略/开关关 ⇒ 逐字节旧行为(checkOrgSpendBudget 内部直通)。
  if (scope === 'user' && config.ORG_POLICIES_ENABLED) {
    const orgBudget = await checkOrgSpendBudget(scopeKey)
    if (!orgBudget.allowed) {
      return { allowed: false, reason: orgBudget.reason ?? '组织日预算已用尽' }
    }
  }
  const conditions = [eq(aiBudgets.scope, scope), eq(aiBudgets.scopeKey, scopeKey)]
  if (model) conditions.push(eq(aiBudgets.model, model))

  const [budget] = await db
    .select()
    .from(aiBudgets)
    .where(and(...conditions))
    .limit(1)

  if (!budget) return { allowed: true }

  // 今日 0 点起算
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  // 查今日已用 token — P1 修复(2026-08-06):原实现未按 scope 维度过滤,
  // 把全站所有用户/Key 的消费加总当作用户/租户/模型预算,导致任一用户超限时全站被限。
  // 现在按预算维度(user→userId / tenant→tenantId / model→model)聚合。
  const usedConditions: SQL[] = [gte(aiCostRecords.createdAt, todayStart)]
  if (scope === 'user') {
    usedConditions.push(eq(aiCostRecords.userId, scopeKey))
  } else if (scope === 'tenant') {
    usedConditions.push(eq(aiCostRecords.tenantId, scopeKey))
  } else {
    usedConditions.push(eq(aiCostRecords.model, model ?? scopeKey))
  }

  const [used] = await db
    .select({ total: sum(aiCostRecords.totalTokens) })
    .from(aiCostRecords)
    .where(and(...usedConditions))

  const usedToday = Number(used?.total ?? 0)
  if (usedToday >= budget.dailyTokenLimit) {
    return { allowed: false, reason: '日 token 预算已用尽' }
  }

  // F-372:日成本上限熔断。阈值复用 budget-alert-service 的读取函数(同一 ai_budgets.daily_cost_limit),
  // 与告警扫描同源,不另抄一份阈值。仅 user 维度生效(告警扫描也只覆盖 scope='user')。
  // 读取/聚合异常按"不拦截"放行:此处 fail-closed 会让一次存储抖动封死全部调用,
  // 而成本熔断只应对"明确已超限"生效,存储异常不等于超限。
  if (scope === 'user') {
    try {
      const dailyCostLimit = await getUserDailyCostLimit(scopeKey)
      if (dailyCostLimit !== null) {
        const [costUsed] = await db
          .select({ total: sum(aiCostRecords.cost) })
          .from(aiCostRecords)
          .where(and(gte(aiCostRecords.createdAt, todayStart), eq(aiCostRecords.userId, scopeKey)))

        const usedCost = Number(costUsed?.total ?? 0)
        if (usedCost >= dailyCostLimit) {
          logger.warn(
            `[ai-cost] 日成本上限已触顶,拒绝调用: userId=${scopeKey} limit=${dailyCostLimit} used=${usedCost}`,
          )
          return { allowed: false, reason: '日成本预算已用尽' }
        }
      }
    } catch (err) {
      logger.warn(
        `[ai-cost] 读取日成本上限失败,按不拦截放行: userId=${scopeKey} err=${String(err)}`,
      )
    }
  }

  return { allowed: true }
}

/**
 * 查询用户当日 token 预算用量(网关三态分档决策数据源, 2026-09-19 立)。
 *
 * 与 checkBudget 的差异: checkBudget 只返回布尔(一刀切 429), 本函数返回用量明细,
 * 供 ai-chat-stream 网关按 80%/95%/100% 三档分流(放行/软提醒/硬中断)。
 * - 预算查询条件与 checkBudget 完全同型, 保证三态判定与既有 allow/block 语义一致;
 * - 无预算记录返回 null(调用方视为放行, 不参与分档);
 * - tier 取用户当前生效 VIP 档位名(vipLevels.levelName), 查询失败/无 VIP 时省略, 不阻塞主链路。
 */
async function getUserBudgetUsage(
  userId: string,
  model?: string,
): Promise<{ usedTokens: number; limitTokens: number; tier?: string } | null> {
  const conditions = [eq(aiBudgets.scope, 'user'), eq(aiBudgets.scopeKey, userId)]
  if (model) conditions.push(eq(aiBudgets.model, model))

  const [budget] = await db
    .select()
    .from(aiBudgets)
    .where(and(...conditions))
    .limit(1)

  if (!budget) return null

  // 今日 0 点起算(与 checkBudget 同口径)
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  const [used] = await db
    .select({ total: sum(aiCostRecords.totalTokens) })
    .from(aiCostRecords)
    .where(and(gte(aiCostRecords.createdAt, todayStart), eq(aiCostRecords.userId, userId)))
  const usedTokens = Number(used?.total ?? 0)

  // VIP 档位名: 取 status=1 且 endTime > now 的生效订阅中最高档, 按 levelValue 匹配 vipLevels
  let tier: string | undefined
  try {
    const now = new Date()
    const [vip] = await db
      .select({ levelName: vipLevels.levelName })
      .from(userVips)
      .innerJoin(vipLevels, eq(vipLevels.levelValue, userVips.levelValue))
      .where(
        and(
          eq(userVips.userId, userId),
          eq(userVips.status, 1),
          gte(userVips.endTime, now),
          eq(vipLevels.status, 1),
        ),
      )
      .orderBy(desc(userVips.levelValue))
      .limit(1)
    tier = vip?.levelName
  } catch {
    tier = undefined
  }

  return { usedTokens, limitTokens: budget.dailyTokenLimit, tier }
}

// =============================================================================
// AI 成本记录
// =============================================================================

export interface CostRecordInput {
  userId?: string
  tenantId?: string
  model: string
  provider: string
  promptTokens: number
  completionTokens: number
  totalTokens: number
  /** 可选: 手动传入成本。未提供时由 calculateCost() 自动计算（单位: 分）。 */
  cost?: number
  cached?: boolean
  requestType?: string
  promptHash?: string
  metadata?: string
  /** G4 用量维度:会员档位键(member/vip/svip),可空;落 ai_cost_records.tier */
  tier?: string | null
  /**
   * 成本账幂等键。同一业务引用(媒体任务/LLM billing reference)重放时只落一条成本;
   * 会写入 metadata.idempotencyKey,不新增列。
   */
  idempotencyKey?: string
  /**
   * 成本币种(ISO 4217)。仅供 Prometheus 标签如实标注:
   * 缺省取定价引擎返回的 currency(现值 CNY),再兜底 'CNY'。
   * 落库列 ai_cost_records 无币种字段,故不影响 DB 写入。
   */
  currency?: string
  /** 调用结果,缺省 'success'。供 business_ai_calls_total{status=...} 用。 */
  status?: AiCallStatus
  /**
   * 调用类型。缺省由 requestType 经 REQUEST_TYPE_TO_CALL_TYPE 推导;
   * 显式传入时优先(例:路由想把自己单列成一档)。
   */
  callType?: AiCallType
  /**
   * 成本可信度覆盖:
   * - 不传 = 由 resolveAiCost 自动判定(priced/unknown);
   * - 媒体显式成本价 0 时传 'zero_cost'。
   */
  costStatus?: 'priced' | 'unknown' | 'zero_cost'
}

/**
 * requestType → Prometheus `call_type` 标签的唯一映射表(单一真相源:除本表外别处不再判)。
 *
 * 'chat' 归入 'stream' 的依据(2026-10-17 现读全仓调用方):`requestType:'chat'` 的**唯一**
 * 产出方是 `workers/ai-callback-worker.ts:146` —— AI 服务推理完成后的回调落账,而该回调就是
 * SSE 流式对话的收口(chat-models / ai-chat-stream 的流式响应由上游 ai-service 推流、
 * 结束时回调本 worker 记成本与 token)。非流式的直连对话各有自己的 requestType
 * ('user-model-chat' / 'crew' / 'crew_session' / 'conversation-title' / 'semantic-summary')。
 * 因此"没有 requestType 标记"的默认档才是 'chat',两者不会互相顶掉。
 */
const REQUEST_TYPE_TO_CALL_TYPE: Readonly<Record<string, AiCallType>> = {
  chat: 'stream',
  stream: 'stream',
  crew: 'crew',
  crew_session: 'crew',
  'user-model-chat': 'user-model-chat',
  'conversation-title': 'conversation-title',
  'semantic-summary': 'semantic-summary',
}

/** 派生 call_type:未登记的 requestType 落 'chat'(默认档),不新增未知标签值以防基数漂移。 */
export function resolveAiCallType(requestType?: string, explicit?: AiCallType): AiCallType {
  if (explicit) return explicit
  if (!requestType) return 'chat'
  return REQUEST_TYPE_TO_CALL_TYPE[requestType] ?? 'chat'
}

/**
 * 解析用户所属租户(2026-08-06 修复)。
 *
 * 背景:ai-callback-worker / crew-llm-adapter / ai-user-model-chat 三处 recordAiCost
 * 调用点此前均未传 tenantId → ai_cost_records.tenant_id 恒为 NULL,
 * 导致:① admin 配额页按 tenant 维度聚合 AI token 用量恒为 0;
 *       ② checkBudget('tenant') 维度预算永远查不到今日用量、永不生效。
 *
 * 一个用户可能属于多个租户(tenant_members 联合唯一是 (tenant_id, user_id)),
 * 取最早加入的租户作为成本归集目标。查不到/异常时返回 undefined(不阻塞记成本)。
 */
async function resolveTenantIdForUser(userId: string): Promise<string | undefined> {
  try {
    const [member] = await dbRead
      .select({ tenantId: tenantMembers.tenantId })
      .from(tenantMembers)
      .where(eq(tenantMembers.userId, userId))
      .orderBy(tenantMembers.joinedAt)
      .limit(1)
    return member?.tenantId
  } catch (err) {
    logger.warn(
      `[ai-cost] resolveTenantIdForUser 失败,跳过租户归集: userId=${userId} err=${String(err)}`,
    )
    return undefined
  }
}

/**
 * 解析一次 AI 调用的平台成本(单位:分)。
 *
 * F-203 口径 B(2026-11-26 修订):成本账与用户积分账分离。本函数只服务
 * `ai_cost_records` 的平台成本归集;用户实际扣多少积分由 `ai-points-billing`
 * 按模型倍率单独计算。两者不再要求是同一个数,也不再把成本直接当钱包扣减额。
 * 预检可只传 promptTokens、completionTokens=0 得到成本参考,该结果不用于用户扣分。
 */
export async function resolveAiCost(input: {
  model: string
  provider?: string
  promptTokens: number
  completionTokens: number
  tier?: string | null
  cost?: number
  currency?: string
}): Promise<{
  cost: number
  currency: string
  pricing: ResolvedPrice | null
  pricingKnown: boolean
}> {
  let cost = input.cost
  let costCurrency = input.currency
  let pricingKnown = input.cost !== undefined
  // 采购成本不可用、退回 ai_pricing 零售价时，金额只是参考值，不能标记为已知成本。
  let retailFallback = false
  // 个人号池平台成本优先于通用成本列：Qoder 订阅覆盖 0；WorkBuddy/Trae 按 0.25 分/积分。
  // 必须在 pricing_rules / getLlmPointsRates 之前处理，避免被通用参照成本列覆盖。
  if (cost === undefined) {
    try {
      const personalPool = await resolvePersonalPoolCost({
        provider: input.provider,
        modelId: input.model,
        promptTokens: input.promptTokens,
        completionTokens: input.completionTokens,
      })
      if (personalPool && personalPool.costCents !== null) {
        cost = round6(personalPool.costCents)
        pricingKnown = true
        if (costCurrency === undefined) costCurrency = 'CNY'
      }
    } catch (err) {
      logger.warn(
        `[ai-cost] 个人号池成本解析失败,回退通用成本口径: model=${input.model} err=${String(err)}`,
      )
    }
  }
  // G4 计费弹性(2026-10-30 立):开关开且未手动传 cost 时,优先按 pricing_rules
  // 组合价(基础价 × 档位 × 错峰)解析;开关关 / 未命中规则 / 解析异常 ⇒
  // pricing 为 null,走下方 calculateCost 既有路径,存量结算行为逐字节不变。
  let pricing: ResolvedPrice | null = null
  if (cost === undefined && config.PRICING_RULES_ENABLED) {
    pricing = await resolvePrice({
      mode: 'token',
      modelId: input.model,
      tier: input.tier ?? null,
      timestamp: new Date(),
    })
    if (pricing) pricingKnown = true
  }
  if (cost === undefined && !pricing) {
    // 平台成本优先用采购成本列(ai_model_config_models.cost_*),而不是 ai_pricing 的
    // 零售价。零售价含成本加成,直接当成本会把毛利算没;采购成本缺失时才退回零售价
    // 作为“未知成本的参考值”。供应商前缀(provider/model)由 getLlmPointsRates 归一。
    try {
      const rates = await getLlmPointsRates(input.model)
      if (rates?.costBasis === 'config') {
        cost = round6(
          (input.promptTokens / 1000) * rates.inputCostPer1k +
            (input.completionTokens / 1000) * rates.outputCostPer1k,
        )
        pricingKnown = true
        if (costCurrency === undefined) costCurrency = 'CNY'
      } else if (rates) {
        // 有零售价、没有采购成本：下面仍会算出参考金额，但状态必须是 unknown。
        retailFallback = true
      }
    } catch (err) {
      // 成本查询失败不能阻塞成本落账,继续走下面的零售价回退。
      logger.warn(
        `[ai-cost] 采购成本解析失败,回退定价引擎: model=${input.model} err=${String(err)}`,
      )
    }
  }
  if (cost === undefined) {
    if (pricing) {
      // 组合价命中:unitPrice 为分/千 token,6 位小数 round 同 pricing-service 口径
      cost =
        Math.round(
          ((input.promptTokens + input.completionTokens) / 1000) * pricing.unitPrice * 1e6,
        ) / 1e6
      // 币种口径跟规则走(货币码或 'credits'),与旧路径同源不在这里另拍一份
      if (costCurrency === undefined) costCurrency = pricing.currency
    } else {
      const result = await calculateCost({
        modelId: input.model,
        inputTokens: input.promptTokens,
        outputTokens: input.completionTokens,
      })
      if (result.totalCost === 0) {
        // 2026-11-26:不再把“无定价”静默当 0 成本;标记 pricingKnown=false,
        // 落库 cost_status=unknown,报表必须能区分“真 0”与“未知”。
        const known = await findActivePricingForMode(input.model, 'token')
        pricingKnown = Boolean(known)
        if (!pricingKnown) {
          logger.warn(`[ai-cost] 模型无定价配置,成本标记 unknown: model=${input.model}`)
        }
      } else {
        // 采购成本缺失时，calculateCost 给出的是零售价参考值，只能是 unknown。
        pricingKnown = !retailFallback
      }
      cost = result.totalCost
      // 币种口径跟定价引擎走,不在这里另拍一份(§0.6)
      if (costCurrency === undefined) costCurrency = result.currency
    }
  }
  return { cost, currency: costCurrency ?? 'CNY', pricing, pricingKnown }
}

/**
 * 记录一次 AI 调用的成本。
 * - 若 input.cost 未提供，则调用定价引擎 calculateCost() 自动计算（单位: 分）。
 * - 若模型无定价配置，回退 0 成本并记录 warning。
 * - 若 input.tenantId 未提供且 input.userId 存在，自动从 tenant_members 解析租户归属。
 * - **单点桥接 Prometheus `business_ai_*`**:本函数是 AI 成本/用量的唯一收口。
 * - 返回值是与落库**完全相同**的 cost（分），供调用方记录/对账，禁止两处各算一遍。
 */
export async function recordAiCost(
  input: CostRecordInput,
): Promise<{ cost: number; currency: string }> {
  const {
    cost,
    currency: costCurrency,
    pricing,
    pricingKnown,
  } = await resolveAiCost({
    model: input.model,
    provider: input.provider,
    promptTokens: input.promptTokens,
    completionTokens: input.completionTokens,
    tier: input.tier,
    cost: input.cost,
    currency: input.currency,
  })
  const tenantId =
    input.tenantId ?? (input.userId ? await resolveTenantIdForUser(input.userId) : undefined)

  // 成本账幂等:同一业务引用重放只落一条,避免“结算失败重试/回调重放”双记成本。
  // 2026-11-27:改用独立列 + 唯一索引。旧实现用 metadata->>'idempotencyKey',
  // 但 metadata 是 text 列,PostgreSQL 根本没有 text ->> 操作符,线上会直接报错。
  let metadata = input.metadata
  if (input.idempotencyKey) {
    const [existing] = await db
      .select({ id: aiCostRecords.id })
      .from(aiCostRecords)
      .where(eq(aiCostRecords.idempotencyKey, input.idempotencyKey))
      .limit(1)
    if (existing) return { cost, currency: costCurrency ?? 'CNY' }
    let metaObj: Record<string, unknown> = {}
    if (input.metadata) {
      try {
        const parsed = JSON.parse(input.metadata) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          metaObj = parsed as Record<string, unknown>
        }
      } catch {
        metaObj = { rawMetadata: input.metadata }
      }
    }
    metaObj.idempotencyKey = input.idempotencyKey
    metadata = JSON.stringify(metaObj)
  }

  recordAiCallSample({
    vendor: input.provider,
    model: input.model,
    inputTokens: input.promptTokens,
    outputTokens: input.completionTokens,
    // cost 的单位是「分」(定价引擎唯一口径),故标签如实写最小货币单位,不谎称 USD
    costMinorUnits: cost,
    currency: costCurrency ?? 'CNY',
    status: input.status ?? 'success',
    callType: resolveAiCallType(input.requestType, input.callType),
  })

  try {
    await db.insert(aiCostRecords).values({
      userId: input.userId,
      tenantId,
      model: input.model,
      provider: input.provider,
      promptTokens: input.promptTokens,
      completionTokens: input.completionTokens,
      totalTokens: input.totalTokens,
      cost: cost.toString(),
      cached: input.cached ?? false,
      requestType: input.requestType ?? 'chat',
      promptHash: input.promptHash,
      metadata,
      idempotencyKey: input.idempotencyKey ?? null,
      // G4 用量维度 + 结算明细(未命中规则时全 null,与旧行形态一致)
      tier: input.tier ?? null,
      pricingRuleId: pricing?.ruleId ?? null,
      pricingRuleVersion: pricing?.ruleVersion ?? null,
      pricingDetail: pricing?.breakdown ?? null,
      costStatus: input.costStatus ?? (pricingKnown ? 'priced' : 'unknown'),
    })
  } catch (err) {
    // 并发重放同一幂等键时唯一索引会拒绝第二条;这不算成本写失败,如实返回本次计算值。
    if ((err as { code?: string } | null)?.code === '23505' && input.idempotencyKey) {
      return { cost, currency: costCurrency ?? 'CNY' }
    }
    // 成本落库失败 ⇒ 大屏上这条 AI 调用有计数但没有 DB 明细,必须留痕(不吞异常,原样上抛)
    recordAiCostWriteFailure(input.provider, input.model)
    throw err
  }
  return { cost, currency: costCurrency ?? 'CNY' }
}

/** 装饰 server: 提供 AI 成本治理辅助方法。 */
declare module 'fastify' {
  interface FastifyInstance {
    aiCost: {
      checkBudget: typeof checkBudget
      /** 查用户当日 token 预算用量(三态分档数据源) */
      getUserBudgetUsage: typeof getUserBudgetUsage
      record: typeof recordAiCost
      /** 仅查 L1 内存(同步, 向后兼容) */
      getCached: typeof getCachedPrompt
      /** 查 L1+L2 Redis 双层(异步, P2-3) */
      getCachedAsync: typeof getCachedPromptAsync
      setCached: typeof setCachedPrompt
      cachedStreamWrapper: typeof cachedStreamWrapper
    }
  }
}

/**
 * AI 成本治理插件:
 * - Token 预算控制 (按用户/租户/模型)
 * - Prompt 缓存 (L1 内存 + L2 Redis 双层, P2-3)
 * - AI 调用成本记录
 * - 成本看板 API (GET /api/admin/ai/cost/dashboard)
 */
const aiCostPlugin: FastifyPluginAsync = async (server: FastifyInstance) => {
  // P2-3 注入 Redis 客户端供 L2 缓存层使用(redisPlugin 已在本插件之前注册)
  redisClient = server.redis

  server.decorate('aiCost', {
    checkBudget,
    getUserBudgetUsage,
    record: recordAiCost,
    getCached: getCachedPrompt,
    getCachedAsync: getCachedPromptAsync,
    setCached: setCachedPrompt,
    cachedStreamWrapper,
  })

  // ---- 成本看板 API ----

  // GET /api/admin/ai/cost/dashboard — 成本汇总看板
  server.get(
    '/api/admin/ai/cost/dashboard',
    // P1 修复(2026-08-06):成本看板为 admin 管理端点,原只做登录校验
    // (authenticate),任何登录用户可查看全站成本/预算并可改写预算,改为 requireAdmin。
    { preHandler: requireAdmin },
    async (request: FastifyRequest) => {
      const query = request.query as {
        startDate?: string
        endDate?: string
        tenantId?: string
      }
      const endDate = query.endDate ? new Date(query.endDate) : new Date()
      const startDate = query.startDate
        ? new Date(query.startDate)
        : new Date(endDate.getTime() - 30 * 24 * 3600 * 1000)

      const conditions: SQL[] = [
        gte(aiCostRecords.createdAt, startDate),
        lte(aiCostRecords.createdAt, endDate),
        LIVE_COST_RECORD_INTERNAL_TEST_FILTER,
      ]
      if (query.tenantId) {
        conditions.push(eq(aiCostRecords.tenantId, query.tenantId))
      }

      // 总成本
      const [totalRow] = await db
        .select({
          totalCost: sum(aiCostRecords.cost),
          totalTokens: sum(aiCostRecords.totalTokens),
          totalCalls: sql<number>`count(*)::int`,
        })
        .from(aiCostRecords)
        .where(and(...conditions))

      // 按模型分组
      const byModel = await db
        .select({
          model: aiCostRecords.model,
          cost: sum(aiCostRecords.cost),
          tokens: sum(aiCostRecords.totalTokens),
          calls: sql<number>`count(*)::int`,
        })
        .from(aiCostRecords)
        .where(and(...conditions))
        .groupBy(aiCostRecords.model)
        .orderBy(desc(sum(aiCostRecords.cost)))

      // 按天分组
      const byDay = await db
        .select({
          date: sql<string>`to_char(${aiCostRecords.createdAt}, 'YYYY-MM-DD')`,
          cost: sum(aiCostRecords.cost),
          tokens: sum(aiCostRecords.totalTokens),
          calls: sql<number>`count(*)::int`,
        })
        .from(aiCostRecords)
        .where(and(...conditions))
        .groupBy(sql`to_char(${aiCostRecords.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(${aiCostRecords.createdAt}, 'YYYY-MM-DD')`)

      return success({
        summary: {
          totalCost: totalRow?.totalCost ?? '0',
          totalTokens: Number(totalRow?.totalTokens ?? 0),
          totalCalls: totalRow?.totalCalls ?? 0,
          cacheHitRate: await getCacheHitRate(conditions),
        },
        byModel: byModel.map((r) => ({
          model: r.model,
          cost: r.cost ?? '0',
          tokens: Number(r.tokens ?? 0),
          calls: r.calls ?? 0,
        })),
        byDay: byDay.map((r) => ({
          date: r.date,
          cost: r.cost ?? '0',
          tokens: Number(r.tokens ?? 0),
          calls: r.calls ?? 0,
        })),
        period: { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
        // P3-1 实时缓存计数器(与 summary.cacheHitRate(从 DB 算)互补,反映当前进程 L1+L2 命中情况)
        promptCacheMetrics: { ...promptCacheMetrics },
      })
    },
  )

  // GET /api/admin/ai/cost/records — 成本记录明细
  server.get(
    '/api/admin/ai/cost/records',
    // P1 修复(2026-08-06):成本看板为 admin 管理端点,原只做登录校验
    // (authenticate),任何登录用户可查看全站成本/预算并可改写预算,改为 requireAdmin。
    { preHandler: requireAdmin },
    async (request: FastifyRequest) => {
      const query = request.query as {
        limit?: string
        offset?: string
        userId?: string
        model?: string
      }
      // limit/offset 走 utils/positive-int.ts 既有出口:`?limit=abc` 旧形态算出 NaN,
      // 而 Math.min(NaN,200) 仍是 NaN ⇒ 直接进 Drizzle .limit() ⇒ Postgres
      // "invalid input syntax for type numeric" ⇒ 500(带驱动原文),该给的是 400/回落。
      const limit = parsePositiveInt(query.limit, 50, 'ai-cost.records.limit', {
        min: 1,
        max: 200,
      })
      // offset=0 是常态,不能走 parsePositiveInt(它把 0 判成非法 ⇒ 每页都记一条告警,
      // 告警噪声本身是缺陷);这里只做"非负且有限"两件事,坏值回落 0。
      const rawOffset = Number.parseInt(query.offset ?? '0', 10)
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0

      const conditions: SQL[] = []
      if (query.userId) conditions.push(eq(aiCostRecords.userId, query.userId))
      if (query.model) conditions.push(eq(aiCostRecords.model, query.model))

      const records: AiCostRecord[] = await db
        .select()
        .from(aiCostRecords)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(aiCostRecords.createdAt))
        .limit(limit)
        .offset(offset)

      return success(
        records.map((r) => ({
          id: r.id,
          userId: r.userId,
          tenantId: r.tenantId,
          model: r.model,
          provider: r.provider,
          promptTokens: r.promptTokens,
          completionTokens: r.completionTokens,
          totalTokens: r.totalTokens,
          cost: r.cost,
          cached: r.cached,
          requestType: r.requestType,
          createdAt: r.createdAt,
        })),
      )
    },
  )

  // GET /api/admin/ai/cost/budgets — 预算列表
  server.get('/api/admin/ai/cost/budgets', { preHandler: requireAdmin }, async () => {
    const budgets = await db.select().from(aiBudgets).orderBy(desc(aiBudgets.updatedAt))
    return success(budgets)
  })

  // POST /api/admin/ai/cost/budgets — 设置预算
  server.post(
    '/api/admin/ai/cost/budgets',
    // P1 修复(2026-08-06):成本看板为 admin 管理端点,原只做登录校验
    // (authenticate),任何登录用户可查看全站成本/预算并可改写预算,改为 requireAdmin。
    { preHandler: requireAdmin },
    async (request: FastifyRequest, reply) => {
      const body = request.body as {
        scope: 'user' | 'tenant' | 'model'
        scopeKey: string
        model?: string
        dailyTokenLimit?: number
        monthlyTokenLimit?: number
        dailyCostLimit?: number
        monthlyCostLimit?: number
      }
      if (!body.scope || !body.scopeKey) {
        reply.status(400).send(error(400, 'scope 和 scopeKey 必填'))
        return
      }

      const [existing] = await db
        .select()
        .from(aiBudgets)
        .where(
          and(
            eq(aiBudgets.scope, body.scope),
            eq(aiBudgets.scopeKey, body.scopeKey),
            body.model ? eq(aiBudgets.model, body.model) : undefined,
          ),
        )
        .limit(1)

      if (existing) {
        const [updated] = await db
          .update(aiBudgets)
          .set({
            dailyTokenLimit: body.dailyTokenLimit ?? existing.dailyTokenLimit,
            monthlyTokenLimit: body.monthlyTokenLimit ?? existing.monthlyTokenLimit,
            dailyCostLimit: body.dailyCostLimit?.toString() ?? existing.dailyCostLimit,
            monthlyCostLimit: body.monthlyCostLimit?.toString() ?? existing.monthlyCostLimit,
          })
          .where(eq(aiBudgets.id, existing.id))
          .returning()
        return success(updated)
      }

      const [created] = await db
        .insert(aiBudgets)
        .values({
          scope: body.scope,
          scopeKey: body.scopeKey,
          model: body.model,
          dailyTokenLimit: body.dailyTokenLimit,
          monthlyTokenLimit: body.monthlyTokenLimit,
          dailyCostLimit: body.dailyCostLimit?.toString(),
          monthlyCostLimit: body.monthlyCostLimit?.toString(),
        })
        .returning()
      return success(created)
    },
  )

  // GET /api/admin/ai/cost/top-users — 用户成本排行 Top N
  // 按时间段聚合 userId 的总成本/Token/调用次数,LEFT JOIN users 取昵称/邮箱用于展示
  server.get(
    '/api/admin/ai/cost/top-users',
    // P1 修复(2026-08-06):成本看板为 admin 管理端点,原只做登录校验
    // (authenticate),任何登录用户可查看全站成本/预算并可改写预算,改为 requireAdmin。
    { preHandler: requireAdmin },
    async (request: FastifyRequest) => {
      const query = request.query as {
        startDate?: string
        endDate?: string
        limit?: string
      }
      // 同一条纪律:`?endDate=xyz` → new Date('xyz') 是 Invalid Date,getTime() 得 NaN,
      // 于是 startDate 也 Invalid,两个 NaN-NaN-NaN 进 timestamptz 比较 ⇒ 500。
      // 非法入参按"没给"处理(回落默认窗口),不把客户端笔误升成服务端故障。
      const parsedEnd = query.endDate ? new Date(query.endDate) : null
      const endDate = parsedEnd && !Number.isNaN(parsedEnd.getTime()) ? parsedEnd : new Date()
      const parsedStart = query.startDate ? new Date(query.startDate) : null
      const startDate =
        parsedStart && !Number.isNaN(parsedStart.getTime())
          ? parsedStart
          : new Date(endDate.getTime() - 30 * 24 * 3600 * 1000)
      const limit = parsePositiveInt(query.limit, 10, 'ai-cost.rank.limit', { min: 1, max: 50 })

      const rows = await db
        .select({
          userId: aiCostRecords.userId,
          totalCost: sum(aiCostRecords.cost),
          totalTokens: sum(aiCostRecords.totalTokens),
          totalCalls: sql<number>`count(*)::int`,
          nickname: users.nickname,
          email: users.email,
          username: users.username,
        })
        .from(aiCostRecords)
        .leftJoin(users, eq(aiCostRecords.userId, users.id))
        .where(
          and(
            gte(aiCostRecords.createdAt, startDate),
            lte(aiCostRecords.createdAt, endDate),
            isNotNull(aiCostRecords.userId),
            LIVE_COST_RECORD_INTERNAL_TEST_FILTER,
          ),
        )
        .groupBy(aiCostRecords.userId, users.nickname, users.email, users.username)
        .orderBy(desc(sum(aiCostRecords.cost)))
        .limit(limit)

      return success(
        rows.map((r) => ({
          userId: r.userId,
          nickname: r.nickname,
          email: r.email,
          username: r.username,
          totalCost: r.totalCost ?? '0',
          totalTokens: Number(r.totalTokens ?? 0),
          totalCalls: r.totalCalls ?? 0,
        })),
      )
    },
  )

  // GET /api/admin/ai/cost/budget-alerts — 预算告警
  // 对比每个 user 预算与今日/本月实际消耗,返回超出 80% 阈值的记录
  server.get(
    '/api/admin/ai/cost/budget-alerts',
    // P1 修复(2026-08-06):成本看板为 admin 管理端点,原只做登录校验
    // (authenticate),任何登录用户可查看全站成本/预算并可改写预算,改为 requireAdmin。
    { preHandler: requireAdmin },
    async (request) => {
      // P0-3e: 字段名含 "token" 命中 response-sanitizer 遮蔽为 "***"(同 vip-quotas),admin 路由直接跳过整端点脱敏
      request.skipResponseSanitization = true
      // 1. 取所有 scope='user' 的预算
      const userBudgets = await db.select().from(aiBudgets).where(eq(aiBudgets.scope, 'user'))

      if (userBudgets.length === 0) return success([])

      // 2. 取今日 0 点 + 本月 1 点
      const now = new Date()
      const todayStart = new Date(now)
      todayStart.setHours(0, 0, 0, 0)
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

      // 3. 批量查今日 token + 本月 cost
      const alerts: Array<{
        userId: string
        scopeKey: string
        dailyTokenLimit: number
        dailyTokenUsed: number
        dailyTokenPercent: number
        monthlyCostLimit: number
        monthlyCostUsed: number
        monthlyCostPercent: number
        severity: 'warning' | 'critical'
      }> = []

      for (const b of userBudgets) {
        const userId = b.scopeKey
        const [todayRow] = await db
          .select({ used: sum(aiCostRecords.totalTokens) })
          .from(aiCostRecords)
          .where(
            and(
              eq(aiCostRecords.userId, userId),
              gte(aiCostRecords.createdAt, todayStart),
              LIVE_COST_RECORD_INTERNAL_TEST_FILTER,
            ),
          )
        const [monthRow] = await db
          .select({ used: sum(aiCostRecords.cost) })
          .from(aiCostRecords)
          .where(
            and(
              eq(aiCostRecords.userId, userId),
              gte(aiCostRecords.createdAt, monthStart),
              LIVE_COST_RECORD_INTERNAL_TEST_FILTER,
            ),
          )

        const dailyTokenUsed = Number(todayRow?.used ?? 0)
        const monthlyCostUsed = Number(monthRow?.used ?? 0)
        const dailyTokenPercent =
          b.dailyTokenLimit > 0 ? Math.round((dailyTokenUsed / b.dailyTokenLimit) * 10000) / 100 : 0
        const monthlyCostPercent =
          Number(b.monthlyCostLimit) > 0
            ? Math.round((monthlyCostUsed / Number(b.monthlyCostLimit)) * 10000) / 100
            : 0

        // 阈值:任一维度 >= 80% warning,>= 100% critical
        const maxPercent = Math.max(dailyTokenPercent, monthlyCostPercent)
        if (maxPercent < 80) continue

        alerts.push({
          userId,
          scopeKey: b.scopeKey,
          dailyTokenLimit: b.dailyTokenLimit,
          dailyTokenUsed,
          dailyTokenPercent,
          monthlyCostLimit: Number(b.monthlyCostLimit),
          monthlyCostUsed,
          monthlyCostPercent,
          severity: maxPercent >= 100 ? 'critical' : 'warning',
        })
      }

      // 按严重度 + 百分比降序
      alerts.sort((a, b) => {
        if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1
        return (
          Math.max(b.dailyTokenPercent, b.monthlyCostPercent) -
          Math.max(a.dailyTokenPercent, a.monthlyCostPercent)
        )
      })

      return success(alerts)
    },
  )

  // GET /api/admin/ai/cost/vip-quotas — VIP 档位配额视图
  // 返回每档 VIP 的配额配置 + 当前生效用户数
  server.get('/api/admin/ai/cost/vip-quotas', { preHandler: requireAdmin }, async (request) => {
    // P0-3c: aiBudgetDefaults.dailyTokenLimit/monthlyTokenLimit 字段名含 "token" 命中 response-sanitizer
    // 遮蔽为 "***",admin 路由可信上下文直接跳过整端点脱敏
    request.skipResponseSanitization = true
    const levels = await db
      .select()
      .from(vipLevels)
      .where(eq(vipLevels.status, 1))
      .orderBy(vipLevels.levelValue)

    if (levels.length === 0) return success([])

    // 查每档当前生效用户数(status=1 且 endTime > now)
    const now = new Date()
    const levelCounts = await db
      .select({
        levelValue: userVips.levelValue,
        c: count(),
      })
      .from(userVips)
      .where(and(eq(userVips.status, 1), gte(userVips.endTime, now)))
      .groupBy(userVips.levelValue)

    const countMap = new Map<number, number>()
    for (const r of levelCounts) countMap.set(r.levelValue, Number(r.c))

    return success(
      levels.map((l) => ({
        id: l.id,
        levelName: l.levelName,
        levelValue: l.levelValue,
        price: l.price,
        durationDays: l.durationDays,
        aiBudgetDefaults: l.aiBudgetDefaults,
        apiQps: l.apiQps,
        maxConcurrency: l.maxConcurrency,
        modelWhitelist: l.modelWhitelist,
        activeUsers: countMap.get(l.levelValue) ?? 0,
      })),
    )
  })
}

/** 计算缓存命中率。 */
async function getCacheHitRate(conditions: SQL[]): Promise<number> {
  const [cachedRow] = await db
    .select({
      cached: sql<number>`count(*) filter (where ${aiCostRecords.cached} = true)::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(aiCostRecords)
    .where(and(...conditions))
  const total = Number(cachedRow?.total ?? 0)
  if (total === 0) return 0
  const cached = Number(cachedRow?.cached ?? 0)
  return Math.round((cached / total) * 10000) / 100
}

export default fp(aiCostPlugin, {
  name: 'ai-cost-plugin',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠