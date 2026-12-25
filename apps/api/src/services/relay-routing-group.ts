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
import { and, asc, count, eq, gte, inArray, or, sql } from 'drizzle-orm'
import { createHash } from 'node:crypto'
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
import { externalLlmCallCondition } from './external-business-scope.js'
import { RELAY_PROVIDERS } from './relay-account-format.js'
import { detectDecisionModel, storedModelKindOf } from './relay-decision-models.js'
import {
  classifyIntentAsync,
  extractIntentText,
  type IntentClassifySource,
  type IntentTier,
} from './relay-intent-router.js'
import { creditOfRow } from './relay-pool-policy.js'
import {
  analyzeRoutingRequest,
  buildClassifierPrompt,
  collectIntentCandidates,
  collectPausedModels,
  matchRuleByIntentAnswer,
  normalizeRoutingGroupRules,
  normalizeRoutingGroupStays,
  parseClassifierAnswer,
  type RoutingGroupRule,
  type RoutingGroupStays,
  type RoutingRequestFacts,
} from './relay-routing-group-rules.js'
import {
  ROUTING_GROUP_AUTO_IDLE_MS,
  hoistMemberToFront,
  recallRoutingGroupSession,
  rememberRoutingGroupSession,
  resetRoutingGroupSessionForTest,
} from './relay-routing-group-session.js'

const ROUTING_GROUP_PREFIX = 'group/'

/** auto/<model> 同名自动组前缀（2026-12-20，对标 Magpie auto/<model>）。 */
const AUTO_GROUP_PREFIX = 'auto/'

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
type RoutingGroupStrategy = (typeof ROUTING_GROUP_STRATEGIES)[number]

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

interface RoutingGroupMemberPlan {
  model: string
  weight: number
  priority: number
}

export interface ResolvedRoutingGroup {
  slug: string
  strategy: RoutingGroupStrategy
  members: RoutingGroupMemberPlan[]
  /** 会话保持模式（缺省 auto，见 relay-routing-group-rules.ts） */
  stays?: RoutingGroupStays
  /** 路由组规则（有序，第一条命中生效） */
  rules?: RoutingGroupRule[]
  /** 意图判断模型（provider/model 或 group/<slug>；空 = 不询问外部模型） */
  classifier?: string | null
  /** 自定义意图判断提示词 */
  classifyPrompt?: string | null
  /** 判断模型是否附带图片（当前仅作为能力声明，附图片段由调用方决定） */
  classifyImage?: boolean
  /** 意图判断超时秒数（1-60） */
  classifyTimeout?: number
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
function invalidateRoutingGroupCache(slug?: string): void {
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
        stays: aiRelayRoutingGroups.stays,
        rules: aiRelayRoutingGroups.rules,
        classifier: aiRelayRoutingGroups.classifier,
        classifyPrompt: aiRelayRoutingGroups.classifyPrompt,
        classifyImage: aiRelayRoutingGroups.classifyImage,
        classifyTimeout: aiRelayRoutingGroups.classifyTimeout,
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
        .orderBy(
          asc(aiRelayRoutingGroupMembers.priority),
          asc(aiRelayRoutingGroupMembers.createdAt),
        )
      const members: RoutingGroupMemberPlan[] = rows
        .map((r) => ({
          model: r.model.trim(),
          weight: clampWeight(r.weight),
          priority: r.priority,
        }))
        .filter((m) => m.model.length > 0)
      if (members.length > 0) {
        const timeoutRaw = Number(group.classifyTimeout)
        value = {
          slug,
          strategy: normalizeStrategy(group.strategy),
          members,
          stays: normalizeRoutingGroupStays(group.stays),
          rules: normalizeRoutingGroupRules(group.rules),
          classifier:
            typeof group.classifier === 'string' && group.classifier.trim()
              ? group.classifier.trim()
              : null,
          classifyPrompt:
            typeof group.classifyPrompt === 'string' && group.classifyPrompt.trim()
              ? group.classifyPrompt
              : null,
          classifyImage: Boolean(group.classifyImage),
          classifyTimeout: Number.isFinite(timeoutRaw)
            ? Math.min(60, Math.max(1, Math.trunc(timeoutRaw)))
            : 15,
        }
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

const ROUTING_GROUP_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface RoutingGroupKindOptions {
  markedDecisionModels?: Iterable<string>
  groupMembersBySlug?: ReadonlyMap<string, readonly string[]> | Record<string, readonly string[] | undefined>
}

type RoutingGroupKind = 'chat' | 'decision' | 'mixed'

function readGroupMembers(
  source: RoutingGroupKindOptions['groupMembersBySlug'],
  slug: string,
): readonly string[] | undefined {
  if (!source) return undefined
  if (source instanceof Map) return (source as ReadonlyMap<string, readonly string[]>).get(slug)
  return (source as Record<string, readonly string[] | undefined>)[slug]
}

function isDecisionModelIdentifier(model: string, marked: ReadonlySet<string>): boolean {
  if (detectDecisionModel(model)) return true
  const lower = model.trim().toLowerCase()
  if (!lower) return false
  if (marked.has(lower)) return true
  const slash = lower.lastIndexOf('/')
  return slash >= 0 && marked.has(lower.slice(slash + 1))
}

/**
 * 判定一个路由组的模型类别（对标 Magpie decision-only groups）：
 * - 全部是决策模型 → `decision`；
 * - 只要同时出现决策模型与对话模型 → `mixed`（写入前必须拒绝）；
 * - 其余（含空组、引用未知组）→ `chat`。
 * 嵌套的 `group/<slug>` 递归继承被引用组的类别；markedDecisionModels 来自 Provider 的
 * extraConfig.magpieAdmin.modelKinds（第三方/自定义决策模型标记）。
 */
export function classifyRoutingGroupKind(
  memberModels: readonly string[],
  options: RoutingGroupKindOptions = {},
): RoutingGroupKind {
  const marked = new Set(
    Array.from(options.markedDecisionModels ?? [], (item) => String(item).trim().toLowerCase()).filter(
      Boolean,
    ),
  )
  const memo = new Map<string, RoutingGroupKind>()
  const visiting = new Set<string>()
  const classifySlug = (slug: string): RoutingGroupKind => {
    const hit = memo.get(slug)
    if (hit) return hit
    if (visiting.has(slug)) return 'chat'
    visiting.add(slug)
    const kind = classifyList(readGroupMembers(options.groupMembersBySlug, slug) ?? [])
    visiting.delete(slug)
    memo.set(slug, kind)
    return kind
  }
  const classifyList = (models: readonly string[]): RoutingGroupKind => {
    let hasDecision = false
    let hasChat = false
    for (const raw of models) {
      const model = String(raw ?? '').trim()
      if (!model) continue
      const ref = parseRoutingGroupModel(model)
      const kind = ref
        ? classifySlug(ref)
        : isDecisionModelIdentifier(model, marked)
          ? 'decision'
          : 'chat'
      if (kind === 'decision') hasDecision = true
      else if (kind === 'mixed') {
        hasDecision = true
        hasChat = true
      } else hasChat = true
    }
    return hasDecision && hasChat ? 'mixed' : hasDecision ? 'decision' : 'chat'
  }
  return classifyList(memberModels)
}

interface RoutingGroupDecisionConstraintOptions {
  rules?: unknown
  classifier?: string | null
  strategy?: string | null
}

/** 校验成员类别约束：禁止对话/决策混组；仅决策组不得带规则、判断模型、非 order 策略。 */
export function assertRoutingGroupDecisionConstraints(
  kind: RoutingGroupKind,
  options: RoutingGroupDecisionConstraintOptions = {},
): void {
  if (kind === 'mixed') throw new Error('ROUTING_GROUP_MIXED_MODELS')
  if (kind !== 'decision') return
  if (Array.isArray(options.rules) && options.rules.length > 0) {
    throw new Error('ROUTING_GROUP_DECISION_RESTRICTED:rules')
  }
  if (options.classifier && String(options.classifier).trim()) {
    throw new Error('ROUTING_GROUP_DECISION_RESTRICTED:classifier')
  }
  if (normalizeStrategy(options.strategy) !== 'order') {
    throw new Error('ROUTING_GROUP_DECISION_RESTRICTED:strategy')
  }
}

let markedDecisionCache: { ids: Set<string>; expiresAt: number } | null = null
const MARKED_DECISION_TTL_MS = 60_000

/** 清空 Provider 决策模型标记缓存（单测用）。 */
export function resetRoutingGroupMarkedDecisionCacheForTest(): void {
  markedDecisionCache = null
}

async function loadMarkedDecisionModels(): Promise<Set<string>> {
  const now = Date.now()
  if (markedDecisionCache && markedDecisionCache.expiresAt > now) return markedDecisionCache.ids
  const ids = new Set<string>()
  try {
    const rows = await dbRead
      .select({ modelId: aiModelConfigModels.modelId, extraConfig: aiModelConfig.extraConfig })
      .from(aiModelConfigModels)
      .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
      .where(sql`${aiModelConfig.extraConfig} LIKE '%modelKinds%'`)
    for (const row of rows) {
      if (storedModelKindOf(row.modelId, row.extraConfig) === 'decision') {
        ids.add(row.modelId.trim().toLowerCase())
      }
    }
  } catch {
    // Provider 配置读取失败不阻断路由组写入，按内置决策模型名口径判定。
  }
  markedDecisionCache = { ids, expiresAt: now + MARKED_DECISION_TTL_MS }
  return ids
}

/**
 * 决策模型专用路由组解析（2026-12-22 第 233 批，对标 Magpie decision-only groups）：
 * `/v1/systemone` 与 `/v1/decisions` 允许以 `group/<slug>`、slug、组 id 或展示名调用，
 * 返回按 priority 升序的启用成员；只有「全部成员都是决策模型」的组才能被决策端点使用，
 * 组不存在/停用/无成员/普通对话组一律返回 null。
 */
export async function resolveDecisionRoutingGroup(
  model: string,
): Promise<ResolvedRoutingGroup | null> {
  const acceptDecisionOnly = async (
    group: ResolvedRoutingGroup | null,
  ): Promise<ResolvedRoutingGroup | null> => {
    if (!group || group.members.length === 0) return null
    try {
      const models = group.members.map((m) => m.model)
      let groupMap: Map<string, string[]> | undefined
      if (models.some((m) => parseRoutingGroupModel(m) !== null)) {
        const all = await listRoutingGroups()
        groupMap = new Map(all.map((g) => [g.slug, g.members.map((m) => m.model)]))
      }
      const marked = await loadMarkedDecisionModels()
      const kind = classifyRoutingGroupKind(models, {
        markedDecisionModels: marked,
        groupMembersBySlug: groupMap,
      })
      return kind === 'decision' ? group : null
    } catch {
      return null
    }
  }
  const raw = model.trim()
  if (!raw) return null
  const prefixedSlug = parseRoutingGroupModel(raw)
  if (prefixedSlug) return acceptDecisionOnly(await resolveRoutingGroup(prefixedSlug))
  const direct = await resolveRoutingGroup(raw)
  if (direct) return acceptDecisionOnly(direct)
  try {
    const filter = ROUTING_GROUP_UUID_RE.test(raw)
      ? or(
          eq(aiRelayRoutingGroups.id, raw),
          eq(aiRelayRoutingGroups.displayName, raw),
        )
      : eq(aiRelayRoutingGroups.displayName, raw)
    const rows = await dbRead
      .select({ slug: aiRelayRoutingGroups.slug })
      .from(aiRelayRoutingGroups)
      .where(and(eq(aiRelayRoutingGroups.enabled, true), filter))
      .limit(1)
    const slug = rows[0]?.slug
    return slug && slug !== raw
      ? acceptDecisionOnly(await resolveRoutingGroup(slug))
      : null
  } catch (e) {
    logger.warn('[relay-routing-group] 路由组别名解析失败(降级为未知模型)', {
      model: raw,
      error: e instanceof Error ? e.message : String(e),
    })
    return null
  }
}

interface PlanOrderOptions {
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
  /** 调用方 Agent 身份（规则 agents 条件） */
  agent?: string
  /** 本轮请求的 reasoning_effort（规则 reasoning / minEffort / when 条件） */
  reasoningEffort?: string | number
  /** 显式工作目录（规则 folders / exceptFolders 条件；没有时从系统提示词里找） */
  cwd?: string
  /** 显式标记子代理请求（规则 when="subagent"/"not subagent"；没有时按系统提示词判断） */
  isSubagent?: boolean
  /** 意图判断模型调用器（由转发器注入：走本网关把提示词发给 classifier 指定的模型） */
  classifierCall?: ClassifierCall
  /** 成员上下文窗口查询（测试注入；不注入时读模型指标缓存） */
  contextLengthOf?: (model: string) => number | null
  /** 预览模式：不写会话记忆、不写分类器缓存/冷却 */
  dryRun?: boolean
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
// - fast：llm_call_logs 近 24h 平均 latencyMs（无样本排最后；排除内部/测试调用）
// - usage：llm_call_logs 近 24h 调用次数最少者优先（无样本 = 0 次；排除内部/测试调用）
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
  /** 模型上下文窗口（ai_model_config_models.context_length 最大值；未知 null）——溢出换成员用 */
  contextLength?: number | null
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
  const remaining =
    typeof rec['remaining'] === 'number' && Number.isFinite(rec['remaining'])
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
      contextLength: null,
    })
  }

  try {
    const priceRows = await dbRead
      .select({
        modelId: aiModelConfigModels.modelId,
        configId: aiModelConfigModels.configId,
        price: sql<string>`coalesce(${aiModelConfigModels.inputPricePer1k}, 0) + coalesce(${aiModelConfigModels.outputPricePer1k}, 0)`,
        contextLength: aiModelConfigModels.contextLength,
      })
      .from(aiModelConfigModels)
      .where(inArray(aiModelConfigModels.modelId, missing))
    for (const row of priceRows) {
      const v = Number(row.price)
      const cur = fresh.get(row.modelId)
      if (!cur) continue
      const ctx = Number(row.contextLength)
      if (Number.isFinite(ctx) && ctx > 0) {
        cur.contextLength = Math.max(cur.contextLength ?? 0, ctx)
      }
      if (!Number.isFinite(v)) continue
      if (cur.price === null || v < cur.price) cur.price = v
    }

    const since = new Date(now - 24 * 3600 * 1000)
    const statRows = await dbRead
      .select({
        model: llmCallLogs.model,
        calls: count(),
        avgLatency: sql<string>`avg(${llmCallLogs.latencyMs})`,
      })
      .from(llmCallLogs)
      .where(
        and(
          gte(llmCallLogs.createdAt, since),
          inArray(llmCallLogs.model, missing),
          externalLlmCallCondition(llmCallLogs.metadata, llmCallLogs.userId),
        ),
      )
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
          if (stat.creditKnown > 0)
            cur.remainingCredit = (cur.remainingCredit ?? 0) + stat.creditSum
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

// ── 路由组规则决策（2026-12-21，对标 Magpie routing group rules / stays / 意图判断模型）──

interface ClassifierCallArgs {
  model: string
  system: string
  user: string
  timeoutMs: number
}

export interface ClassifierCallResult {
  ok: boolean
  content?: string
  error?: string
  latencyMs?: number
}

/** 意图判断模型调用器（由转发器注入，走本网关把提示词发给 classifier 模型）。 */
export type ClassifierCall = (args: ClassifierCallArgs) => Promise<ClassifierCallResult>

interface RoutingGroupDecisionTrace {
  turn: {
    isNewTurn: boolean
    isToolContinuation: boolean
    tokens: number
    hasImage: boolean
    imageCount: number
    isCompaction: boolean
    isSubagent: boolean
    agent?: string
    reasoningEffort: string
    folders: string[]
  }
  rule: { ruleIndex: number; use: string; useEffort?: string; intent?: string } | null
  ruleSkipped: { ruleIndex: number; use: string; reason: string } | null
  classifier: {
    asked: boolean
    fromCache?: boolean
    model?: string
    intents: string[]
    answer: number | null
    answerIntent?: string | null
    error?: string
    latencyMs?: number
  } | null
  paused: string[]
  session: {
    mode: RoutingGroupStays
    applied: boolean
    model?: string
    sameTurn?: boolean
    reason: string
  } | null
  overflow: { from: string; to: string } | null
}

interface RoutingGroupDecision {
  ordered: RoutingGroupMemberPlan[]
  /** 命中规则的 useEffort（本轮强制推理强度；undefined = 不覆盖） */
  effort?: string
  /** stays=strict：锁定一个成员，不做成员级故障转移 */
  noFallback: boolean
  trace: RoutingGroupDecisionTrace
}

const CLASSIFIER_CACHE_TTL_MS = 10 * 60 * 1000
const CLASSIFIER_COOLDOWN_MS = 30 * 1000
const CLASSIFIER_CACHE_MAX = 2_000
const classifierCache = new Map<string, { answer: number; expiresAt: number }>()
const classifierCooldown = new Map<string, number>()

/** 清空路由组全部内存状态（会话粘性 + 轮次记忆 + 分类器缓存与冷却；单测用）。 */
export function resetRoutingGroupStickyForTest(): void {
  resetRoutingGroupSessionForTest()
  classifierCache.clear()
  classifierCooldown.clear()
}

function classifierCacheKey(model: string, intents: string[], message: string): string {
  return createHash('sha256')
    .update(`${model}\u0000${intents.map((i) => i.toLowerCase()).join('\u0001')}\u0000${message}`)
    .digest('hex')
}

async function askRoutingGroupClassifier(
  group: ResolvedRoutingGroup,
  facts: RoutingRequestFacts,
  intents: string[],
  now: number,
  call: ClassifierCall | undefined,
  dryRun: boolean,
): Promise<NonNullable<RoutingGroupDecisionTrace['classifier']>> {
  const model = (group.classifier ?? '').trim()
  if (!model) return { asked: false, intents, answer: null, error: '未配置意图判断模型' }
  if (model === `group/${group.slug}`) {
    return {
      asked: false,
      model,
      intents,
      answer: null,
      error: '不能把所在路由组自己当意图判断模型',
    }
  }
  const prompt = buildClassifierPrompt({
    intents,
    message: facts.text,
    promptOverride: group.classifyPrompt,
  })
  if (!prompt) {
    return {
      asked: false,
      model,
      intents,
      answer: null,
      error: '消息没有文字可判断（纯图片或意图为空）',
    }
  }
  const key = classifierCacheKey(model, intents, facts.text)
  const cached = classifierCache.get(key)
  if (cached && cached.expiresAt > now) {
    return {
      asked: true,
      fromCache: true,
      model,
      intents,
      answer: cached.answer,
      answerIntent: cached.answer > 0 ? (intents[cached.answer - 1] ?? null) : null,
    }
  }
  if (cached) classifierCache.delete(key)
  const coolUntil = classifierCooldown.get(model) ?? 0
  if (coolUntil > now) {
    return {
      asked: false,
      model,
      intents,
      answer: null,
      error: `判断模型刚失败过（冷却中，约 ${Math.ceil((coolUntil - now) / 1000)} 秒后恢复）`,
    }
  }
  if (!call) return { asked: false, model, intents, answer: null, error: '未接入判断模型调用器' }
  const timeoutMs = Math.min(60, Math.max(1, group.classifyTimeout ?? 15)) * 1000
  const startedAt = Date.now()
  let result: ClassifierCallResult
  try {
    let timer: ReturnType<typeof setTimeout> | undefined
    result = await Promise.race([
      call({ model, system: prompt.system, user: prompt.user, timeoutMs }),
      new Promise<ClassifierCallResult>((resolve) => {
        timer = setTimeout(
          () => resolve({ ok: false, error: `超时（${Math.round(timeoutMs / 1000)} 秒）` }),
          timeoutMs,
        )
      }),
    ])
    if (timer) clearTimeout(timer)
  } catch (error) {
    result = { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  const latencyMs = Date.now() - startedAt
  if (!result.ok || typeof result.content !== 'string') {
    if (!dryRun) classifierCooldown.set(model, now + CLASSIFIER_COOLDOWN_MS)
    return {
      asked: true,
      model,
      intents,
      answer: null,
      error: result.error ?? '判断模型调用失败',
      latencyMs,
    }
  }
  const answer = parseClassifierAnswer(result.content, intents.length)
  if (answer === null) {
    // 非法回答不冷却（与 Magpie 同口径）
    return {
      asked: true,
      model,
      intents,
      answer: null,
      error: `判断模型回答无法解析：${result.content.slice(0, 80)}`,
      latencyMs,
    }
  }
  if (!dryRun) {
    classifierCooldown.delete(model)
    classifierCache.set(key, { answer, expiresAt: now + CLASSIFIER_CACHE_TTL_MS })
    if (classifierCache.size > CLASSIFIER_CACHE_MAX) {
      const oldest = classifierCache.keys().next().value
      if (oldest !== undefined) classifierCache.delete(oldest)
    }
  }
  return {
    asked: true,
    model,
    intents,
    answer,
    answerIntent: answer > 0 ? (intents[answer - 1] ?? null) : null,
    latencyMs,
  }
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
  return sortMembersByMetric(group.members, (model) =>
    strategyScoreOf(strategy, metrics.get(model)),
  )
}

/**
 * 路由组完整决策（2026-12-21，对标 Magpie routing group rules）：
 * 1. 读出本轮事实（新轮/工具续轮、tokens、图片、推理强度、压缩、子代理、目录、Agent）；
 * 2. 同一轮的后续请求（工具往返）沿用轮次记忆里的模型，不重问判断模型；95% 上下文溢出换更大窗口成员；
 * 3. 新一轮按规则顺序匹配：基础条件 → 按需询问意图判断模型（缓存 10 分钟/失败冷却 30 秒/超时）→ 首条命中的
 *    use 规则把指定成员置顶并带上 useEffort；pause 规则把成员本轮移出组；
 * 4. 没有规则命中时才看会话保持（auto 空闲 30 分钟内 / session 与 strict 整个会话沿用）；
 * 5. 写回轮次记忆（dryRun 时不写）。
 */
export async function planRoutingGroupDecision(
  group: ResolvedRoutingGroup,
  opts: PlanOrderOptions = {},
): Promise<RoutingGroupDecision> {
  const now = opts.now ?? Date.now()
  const rules = group.rules ?? []
  const stays = normalizeRoutingGroupStays(group.stays)
  const noFallback = stays === 'strict'
  const facts = analyzeRoutingRequest(opts.messages ?? [], {
    agent: opts.agent,
    reasoningEffort: opts.reasoningEffort,
    cwd: opts.cwd,
    isSubagent: opts.isSubagent,
    now: new Date(now),
  })
  const trace: RoutingGroupDecisionTrace = {
    turn: {
      isNewTurn: facts.isNewTurn,
      isToolContinuation: facts.isToolContinuation,
      tokens: facts.tokens,
      hasImage: facts.hasImage,
      imageCount: facts.imageCount,
      isCompaction: facts.isCompaction,
      isSubagent: facts.isSubagent,
      ...(facts.agent ? { agent: facts.agent } : {}),
      reasoningEffort: facts.reasoningEffort,
      folders: facts.folders,
    },
    rule: null,
    ruleSkipped: null,
    classifier: null,
    paused: [],
    session: null,
    overflow: null,
  }
  const sessionKey = (opts.stickyKey ?? '').trim()
  const hasSession = sessionKey !== '' && stays !== 'off'
  const recalled = hasSession
    ? recallRoutingGroupSession({
        slug: group.slug,
        sessionKey,
        firstUserHash: facts.firstUserHash,
        turnKey: facts.turnKey,
        now,
      })
    : null

  // ── A. 同一轮的后续请求：沿用本轮决定（不再询问判断模型）──
  if (hasSession && recalled && recalled.sameTurn && facts.isToolContinuation) {
    const base = await computeRoutingGroupOrder(group, opts)
    let ordered = hoistMemberToFront(base, recalled.model)
    if (ordered) {
      const effort = recalled.effort
      // 上下文溢出（≥95%）：只换到上下文更大的成员
      const ctxOf = async (model: string): Promise<number | null> => {
        if (opts.contextLengthOf) return opts.contextLengthOf(model)
        const metrics = await loadModelMetrics([recalled.model, model])
        const ctx = metrics.get(model)?.contextLength ?? null
        return ctx && ctx > 0 ? ctx : null
      }
      try {
        const currentCtx = await ctxOf(recalled.model)
        if (currentCtx && facts.tokens >= currentCtx * 0.95) {
          let bestModel: string | null = null
          let bestCtx = currentCtx
          for (const member of ordered) {
            const ctx = await ctxOf(member.model)
            if (ctx !== null && ctx > bestCtx) {
              bestCtx = ctx
              bestModel = member.model
            }
          }
          if (bestModel) {
            const swapped = hoistMemberToFront(ordered, bestModel)
            if (swapped) {
              ordered = swapped
              trace.overflow = { from: recalled.model, to: bestModel }
            }
          }
        }
      } catch {
        // 指标读不到不影响本轮沿用
      }
      trace.session = {
        mode: stays,
        applied: true,
        model: ordered[0]?.model ?? recalled.model,
        sameTurn: true,
        reason: trace.overflow
          ? '同一轮沿用；上下文已用掉 95%，换到窗口更大的成员'
          : '同一轮沿用本轮开始时的决定',
      }
      if (!opts.dryRun) {
        rememberRoutingGroupSession({
          slug: group.slug,
          sessionKey,
          firstUserHash: facts.firstUserHash,
          turnKey: facts.turnKey,
          model: ordered[0]?.model ?? recalled.model,
          ...(effort ? { effort } : {}),
          ruleIndex: recalled.ruleIndex,
          now,
        })
      }
      return { ordered, ...(effort ? { effort } : {}), noFallback, trace }
    }
    trace.session = { mode: stays, applied: false, reason: '上次选中的成员已不在组里，重新选' }
  }

  // ── B. 新一轮 / 没有记忆：规则 → 判断模型 → pause → 会话保持 ──
  const paused = collectPausedModels(rules, facts)
  let base = await computeRoutingGroupOrder(group, opts)
  if (paused.length > 0) {
    const remaining = base.filter((m) => !paused.includes(m.model))
    if (remaining.length > 0) {
      base = remaining
      trace.paused = paused
    } else {
      // 全被暂停 = 等同于没有可用成员，本轮忽略暂停以免请求直接失败（与原成员顺序一致）
      trace.paused = []
    }
  }

  const intents = collectIntentCandidates(rules, facts)
  let answer: number | null = null
  if (intents.length > 0) {
    const classifier = await askRoutingGroupClassifier(
      group,
      facts,
      intents,
      now,
      opts.classifierCall,
      Boolean(opts.dryRun),
    )
    trace.classifier = classifier
    answer = classifier.answer
  }
  const match = matchRuleByIntentAnswer(rules, facts, intents, answer)
  let ordered: RoutingGroupMemberPlan[] = base
  let effort: string | undefined
  let ruleApplied = false
  if (match.use) {
    if (paused.includes(match.use)) {
      trace.ruleSkipped = {
        ruleIndex: match.ruleIndex,
        use: match.use,
        reason: '规则指定的模型本轮被暂停',
      }
    } else {
      const hoisted = hoistMemberToFront(base, match.use)
      if (hoisted) {
        ordered = hoisted
        effort = match.useEffort
        ruleApplied = true
        trace.rule = {
          ruleIndex: match.ruleIndex,
          use: match.use,
          ...(match.useEffort ? { useEffort: match.useEffort } : {}),
          ...(match.matchedIntent ? { intent: match.matchedIntent } : {}),
        }
      } else {
        trace.ruleSkipped = {
          ruleIndex: match.ruleIndex,
          use: match.use,
          reason: '规则指定的模型不在这个路由组的成员里',
        }
      }
    }
  }

  if (!ruleApplied && hasSession && recalled && !recalled.sameTurn) {
    const keepAllowed =
      stays === 'session' ||
      stays === 'strict' ||
      (stays === 'auto' && recalled.idleMs <= ROUTING_GROUP_AUTO_IDLE_MS)
    if (keepAllowed) {
      const hoisted = hoistMemberToFront(ordered, recalled.model)
      if (hoisted) {
        ordered = hoisted
        effort = recalled.effort
        trace.session = {
          mode: stays,
          applied: true,
          model: recalled.model,
          sameTurn: false,
          reason:
            stays === 'auto'
              ? `距上次请求 ${Math.round(recalled.idleMs / 1000)} 秒（≤30 分钟），沿用上次成员的缓存`
              : '整个会话沿用首个决定',
        }
      }
    }
  }

  if (hasSession) {
    const firstModel = ordered[0]?.model
    if (firstModel && !opts.dryRun) {
      rememberRoutingGroupSession({
        slug: group.slug,
        sessionKey,
        firstUserHash: facts.firstUserHash,
        turnKey: facts.turnKey,
        model: firstModel,
        ...(effort ? { effort } : {}),
        ruleIndex: ruleApplied ? match.ruleIndex : -1,
        now,
      })
    }
  }

  return { ordered, ...(effort ? { effort } : {}), noFallback, trace }
}

/**
 * 本次请求的最终尝试顺序：
 * - manual（对标 Magpie 手动）：只用优先级最高的第一个成员，失败也不换下一个；
 * - intent（对标 Magpie 意图路由）：简单输入走最便宜成员，复杂输入保持优先级顺序；
 * - 动态策略（cheap / fast / usage / smart / pace）走真数排序；
 * - 其余（order / rotate / weight）直接走 planRoutingGroupOrder；
 * - 规则、意图判断模型、会话保持（stays）、pause 与上下文溢出统一由 planRoutingGroupDecision 处理。
 */
export async function planRoutingGroupForRequest(
  group: ResolvedRoutingGroup,
  opts: PlanOrderOptions = {},
): Promise<RoutingGroupMemberPlan[]> {
  const decision = await planRoutingGroupDecision(group, opts)
  return decision.ordered
}

interface RoutingGroupPlanPreview {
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
  /** 会话保持模式 */
  stays: RoutingGroupStays
  /** 路由组规则（原样回显） */
  rules: RoutingGroupRule[]
  /** 本轮命中规则带出的强制推理强度 */
  effort?: string
  /** 规则/判断模型/轮次/会话保持/溢出的完整决策轨迹 */
  trace?: RoutingGroupDecisionTrace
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
    group.strategy === 'intent'
      ? await classifyIntentAsync(extractIntentText(opts.messages ?? []))
      : null
  const decision = await planRoutingGroupDecision(group, { ...opts, dryRun: true })
  const ordered = decision.ordered
  let metrics = new Map<string, ModelMetric>()
  const scoredStrategy: RoutingGroupStrategy | null = DYNAMIC_ROUTING_STRATEGIES.includes(
    group.strategy,
  )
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
  return {
    slug: group.slug,
    strategy: group.strategy,
    intent: intentVerdict,
    ordered,
    stays: normalizeRoutingGroupStays(group.stays),
    rules: group.rules ?? [],
    ...(decision.effort ? { effort: decision.effort } : {}),
    trace: decision.trace,
    members,
  }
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
  stays?: string
  classifier?: string | null
  classifyPrompt?: string | null
  classifyImage?: boolean
  classifyTimeout?: number
  rules?: unknown
}

export interface UpdateRoutingGroupInput {
  slug?: string
  displayName?: string | null
  strategy?: string
  enabled?: boolean
  remark?: string | null
  members?: RoutingGroupMemberInput[]
  stays?: string
  classifier?: string | null
  classifyPrompt?: string | null
  classifyImage?: boolean
  classifyTimeout?: number
  rules?: unknown
}

function normalizeClassifierInput(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (raw === null) return null
  const v = String(raw).trim()
  return v ? v.slice(0, 200) : null
}

function normalizeClassifyPromptInput(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined
  if (raw === null) return null
  const v = String(raw).trim()
  return v ? v.slice(0, 4000) : null
}

function normalizeClassifyTimeoutInput(raw: unknown): number | undefined {
  if (raw === undefined) return undefined
  const n = Number(raw)
  if (!Number.isFinite(n)) return undefined
  return Math.min(60, Math.max(1, Math.trunc(n)))
}

function routingGroupRefsOfMembers(models: string[]): string[] {
  const refs: string[] = []
  for (const m of models) {
    const ref = parseRoutingGroupModel(m)
    if (ref && !refs.includes(ref)) refs.push(ref)
  }
  return refs
}

/** group/<slug> 嵌套最多 8 层（对标 Magpie 8 级上限）。 */
export const ROUTING_GROUP_MAX_DEPTH = 8

interface RoutingGroupMemberValidationOptions {
  rules?: unknown
  classifier?: string | null
  strategy?: string | null
}

/**
 * 校验某路由组的成员引用与类别：不能引用自己、不能形成环、嵌套链不超过 8 层；
 * 决策模型与对话模型不得混组；只含决策模型的路由组不得配置规则、判断模型或非 order 策略。
 * 违规抛 Error('ROUTING_GROUP_SELF_REFERENCE' | 'ROUTING_GROUP_CYCLE' | 'ROUTING_GROUP_TOO_DEEP'
 * | 'ROUTING_GROUP_MIXED_MODELS' | 'ROUTING_GROUP_DECISION_RESTRICTED:<feature>')。
 */
async function assertRoutingGroupMembersValid(
  slug: string,
  memberModels: string[],
  options: RoutingGroupMemberValidationOptions = {},
): Promise<void> {
  const refs = routingGroupRefsOfMembers(memberModels)
  if (refs.includes(slug)) throw new Error('ROUTING_GROUP_SELF_REFERENCE')
  let all: RoutingGroupWithMembers[] = []
  if (refs.length > 0) {
    all = await listRoutingGroups()
    const graph = new Map<string, string[]>()
    for (const g of all) {
      graph.set(
        g.slug,
        g.members.map((m) => parseRoutingGroupModel(m.model)).filter((x): x is string => Boolean(x)),
      )
    }
    graph.set(slug, refs)
    const queue: Array<{ slug: string; depth: number }> = refs.map((r) => ({ slug: r, depth: 1 }))
    const visited = new Set<string>()
    while (queue.length > 0) {
      const cur = queue.shift()!
      if (cur.slug === slug) throw new Error('ROUTING_GROUP_CYCLE')
      if (cur.depth > ROUTING_GROUP_MAX_DEPTH) throw new Error('ROUTING_GROUP_TOO_DEEP')
      if (visited.has(cur.slug)) continue
      visited.add(cur.slug)
      for (const next of graph.get(cur.slug) ?? []) {
        queue.push({ slug: next, depth: cur.depth + 1 })
      }
    }
  }
  if (memberModels.length === 0) return
  let groupMap: Map<string, string[]> | undefined
  if (refs.length > 0) {
    groupMap = new Map<string, string[]>()
    for (const g of all) groupMap.set(g.slug, g.members.map((m) => m.model))
    groupMap.set(slug, memberModels)
  }
  const marked = await loadMarkedDecisionModels()
  const kind = classifyRoutingGroupKind(memberModels, {
    markedDecisionModels: marked,
    groupMembersBySlug: groupMap,
  })
  assertRoutingGroupDecisionConstraints(kind, options)
}

/** 找出哪些路由组把 group/<slug> 当成员（删除前检查，对标 Magpie 被包含的路由组不能直接删）。 */
export async function findRoutingGroupsReferencing(
  slug: string,
): Promise<Array<{ slug: string; displayName: string | null }>> {
  const all = await listRoutingGroups()
  const out: Array<{ slug: string; displayName: string | null }> = []
  for (const g of all) {
    if (g.slug === slug) continue
    if (g.members.some((m) => parseRoutingGroupModel(m.model) === slug)) {
      out.push({ slug: g.slug, displayName: g.displayName ?? null })
    }
  }
  return out
}

/** 复制路由组（规则、会话保持、判断模型、成员全部照抄；新 slug 由调用方给）。 */
export async function copyRoutingGroup(
  sourceSlug: string,
  newSlug: string,
  displayName?: string | null,
): Promise<RoutingGroupWithMembers | null> {
  if (!isValidRoutingGroupSlug(newSlug)) throw new Error('INVALID_SLUG')
  const all = await listRoutingGroups()
  const source = all.find((g) => g.slug === sourceSlug)
  if (!source) return null
  const created = await createRoutingGroup({
    slug: newSlug,
    displayName: displayName ?? `${source.displayName ?? source.slug} 副本`,
    strategy: source.strategy,
    remark: source.remark,
    stays: source.stays,
    classifier: source.classifier,
    classifyPrompt: source.classifyPrompt,
    classifyImage: source.classifyImage,
    classifyTimeout: source.classifyTimeout,
    rules: source.rules,
    members: source.members.map((m) => ({
      model: m.model,
      weight: m.weight,
      priority: m.priority,
      enabled: m.enabled,
    })),
  })
  return created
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
  if (input.members?.length) {
    await assertRoutingGroupMembersValid(
      input.slug,
      input.members.map((m) => String(m.model ?? '').trim()),
      {
        rules: input.rules !== undefined ? normalizeRoutingGroupRules(input.rules) : [],
        classifier: normalizeClassifierInput(input.classifier) ?? null,
        strategy: input.strategy,
      },
    )
  }
  const inserted = await db
    .insert(aiRelayRoutingGroups)
    .values({
      slug: input.slug,
      displayName: input.displayName ?? null,
      strategy: normalizeStrategy(input.strategy),
      remark: input.remark ?? null,
      ...(input.stays !== undefined ? { stays: normalizeRoutingGroupStays(input.stays) } : {}),
      ...(input.classifier !== undefined
        ? { classifier: normalizeClassifierInput(input.classifier) ?? null }
        : {}),
      ...(input.classifyPrompt !== undefined
        ? { classifyPrompt: normalizeClassifyPromptInput(input.classifyPrompt) ?? null }
        : {}),
      ...(input.classifyImage !== undefined ? { classifyImage: Boolean(input.classifyImage) } : {}),
      ...(input.classifyTimeout !== undefined
        ? { classifyTimeout: normalizeClassifyTimeoutInput(input.classifyTimeout) ?? 15 }
        : {}),
      ...(input.rules !== undefined ? { rules: normalizeRoutingGroupRules(input.rules) } : {}),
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

/** 深度重写规则/模板里的 group/<slug> 引用（改名时让引用它的组合同步跟随）。 */
function rewriteRoutingGroupRef(value: unknown, fromSlug: string, toSlug: string): unknown {
  const fromRef = `${ROUTING_GROUP_PREFIX}${fromSlug}`
  const toRef = `${ROUTING_GROUP_PREFIX}${toSlug}`
  if (typeof value === 'string') return value === fromRef ? toRef : value
  if (Array.isArray(value)) {
    return value.map((item) => rewriteRoutingGroupRef(item, fromSlug, toSlug))
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = rewriteRoutingGroupRef(v, fromSlug, toSlug)
    }
    return out
  }
  return value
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
  const nextSlugRaw = patch.slug !== undefined ? String(patch.slug).trim() : row.slug
  if (nextSlugRaw !== row.slug) {
    if (!isValidRoutingGroupSlug(nextSlugRaw)) throw new Error('INVALID_SLUG')
    const clash = await db
      .select({ id: aiRelayRoutingGroups.id })
      .from(aiRelayRoutingGroups)
      .where(eq(aiRelayRoutingGroups.slug, nextSlugRaw))
      .limit(1)
    if (clash[0] && clash[0].id !== id) throw new Error('SLUG_IN_USE')
    values.slug = nextSlugRaw
  }
  if (patch.displayName !== undefined) values.displayName = patch.displayName
  if (patch.strategy !== undefined) values.strategy = normalizeStrategy(patch.strategy)
  if (patch.enabled !== undefined) values.enabled = patch.enabled
  if (patch.remark !== undefined) values.remark = patch.remark
  if (patch.stays !== undefined) values.stays = normalizeRoutingGroupStays(patch.stays)
  if (patch.classifier !== undefined)
    values.classifier = normalizeClassifierInput(patch.classifier) ?? null
  if (patch.classifyPrompt !== undefined) {
    values.classifyPrompt = normalizeClassifyPromptInput(patch.classifyPrompt) ?? null
  }
  if (patch.classifyImage !== undefined) values.classifyImage = Boolean(patch.classifyImage)
  if (patch.classifyTimeout !== undefined) {
    values.classifyTimeout = normalizeClassifyTimeoutInput(patch.classifyTimeout) ?? 15
  }
  if (patch.rules !== undefined) values.rules = normalizeRoutingGroupRules(patch.rules)
  const targetSlug = nextSlugRaw
  const currentMembers =
    patch.members === undefined
      ? await db
          .select()
          .from(aiRelayRoutingGroupMembers)
          .where(eq(aiRelayRoutingGroupMembers.groupId, id))
          .orderBy(asc(aiRelayRoutingGroupMembers.priority), asc(aiRelayRoutingGroupMembers.createdAt))
      : []
  const effectiveMemberModels =
    patch.members !== undefined
      ? patch.members.map((m) => String(m.model ?? '').trim())
      : currentMembers.map((m) => m.model)
  if (effectiveMemberModels.length > 0) {
    await assertRoutingGroupMembersValid(targetSlug, effectiveMemberModels, {
      rules: patch.rules !== undefined ? normalizeRoutingGroupRules(patch.rules) : row.rules,
      classifier:
        patch.classifier !== undefined
          ? (normalizeClassifierInput(patch.classifier) ?? null)
          : row.classifier,
      strategy: patch.strategy !== undefined ? normalizeStrategy(patch.strategy) : row.strategy,
    })
  }
  const renamed = targetSlug !== row.slug
  const updated = await db
    .update(aiRelayRoutingGroups)
    .set(values)
    .where(eq(aiRelayRoutingGroups.id, id))
    .returning()
  const group = (updated[0] ?? row) as AiRelayRoutingGroup
  if (renamed) {
    await db
      .update(aiRelayRoutingGroupMembers)
      .set({ model: `${ROUTING_GROUP_PREFIX}${targetSlug}` })
      .where(eq(aiRelayRoutingGroupMembers.model, `${ROUTING_GROUP_PREFIX}${row.slug}`))
    const others = await db
      .select()
      .from(aiRelayRoutingGroups)
      .where(sql`${aiRelayRoutingGroups.id} <> ${id}`)
    for (const other of others) {
      const nextRules = rewriteRoutingGroupRef(
        other.rules,
        row.slug,
        targetSlug,
      ) as AiRelayRoutingGroup['rules']
      const nextClassifier = rewriteRoutingGroupRef(other.classifier, row.slug, targetSlug) as
        string | null
      if (
        JSON.stringify(nextRules) !== JSON.stringify(other.rules) ||
        nextClassifier !== other.classifier
      ) {
        await db
          .update(aiRelayRoutingGroups)
          .set({ rules: nextRules, classifier: nextClassifier, updatedAt: new Date() })
          .where(eq(aiRelayRoutingGroups.id, other.id))
      }
    }
    invalidateRoutingGroupCache()
  }
  let members: AiRelayRoutingGroupMember[]
  if (patch.members !== undefined) {
    members = await replaceRoutingGroupMembers(id, patch.members)
  } else {
    members = currentMembers
  }
  invalidateRoutingGroupCache(group.slug)
  return { ...group, members }
}

/** 删除路由组（成员级联删除）。被别的路由组当成员引用时抛 Error('ROUTING_GROUP_IN_USE:<slugs>')。 */
export async function deleteRoutingGroup(id: string): Promise<boolean> {
  const target = await db
    .select({ slug: aiRelayRoutingGroups.slug })
    .from(aiRelayRoutingGroups)
    .where(eq(aiRelayRoutingGroups.id, id))
    .limit(1)
  const slug = target[0]?.slug
  if (!slug) return false
  const referencing = await findRoutingGroupsReferencing(slug)
  if (referencing.length > 0) {
    throw new Error(`ROUTING_GROUP_IN_USE:${referencing.map((g) => g.slug).join(',')}`)
  }
  const deleted = await db
    .delete(aiRelayRoutingGroups)
    .where(eq(aiRelayRoutingGroups.id, id))
    .returning({ id: aiRelayRoutingGroups.id, slug: aiRelayRoutingGroups.slug })
  for (const row of deleted) invalidateRoutingGroupCache(row.slug)
  return deleted.length > 0
}

/** 整组替换成员（先删后插，同一事务）。返回新成员行（已按 priority 排序）。 */
async function replaceRoutingGroupMembers(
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
