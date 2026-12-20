// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路由组轮次记忆 / 会话保持（2026-12-21 立，对标 Magpie stays：auto / session / turn / off / strict）。
 *
 * 只存内存、不落库（重启清空、下一条消息重新决定，与 Magpie 同口径）：
 * - 键 = 路由组 slug + 会话键（API Key / 用户）+ 会话第一句用户消息哈希
 *   （子代理与主代理共用 session 但第一句不同 → 各自独立决定）；
 * - 值 = 这一轮开始时选定的模型、推理强度、命中的规则下标、开始时的用户发言哈希（turnKey）；
 * - 保留到会话最后一个请求之后 24 小时；容量上限 5000 条，超了先清过期再淘汰最久未用的。
 *
 * 保持语义（由 relay-routing-group.ts 编排）：
 * - turn：同一轮（同 turnKey）内的工具往返请求沿用本轮决定；新一轮重选；
 * - auto：同一轮沿用；跨轮在缓存仍值得保留的窗口（默认 10 分钟无请求）内沿用上次模型，过期重选；
 * - session：整个会话沿用首个决定（新一轮命中规则时规则仍优先）；
 * - off：不记忆，每次按规则与策略重选；
 * - strict：固定住在该会话的第一个决定上，绝不做成员级故障转移（失败直接交还给 Agent）。
 */

export const ROUTING_GROUP_SESSION_TTL_MS = 24 * 60 * 60 * 1000
/** auto 模式下跨轮沿用上次模型的最长空闲时间（对标 Magpie「厂商缓存还值得保留」；与本仓既有 30 分钟粘性口径一致）。 */
export const ROUTING_GROUP_AUTO_IDLE_MS = 30 * 60 * 1000
const SESSION_CACHE_MAX = 5_000

export interface RoutingGroupSessionEntry {
  model: string
  /** 命中规则指定的推理强度（没有则无） */
  effort?: string
  /** 命中的规则下标（-1 = 未命中规则） */
  ruleIndex: number
  /** 开始这一轮时的用户发言哈希 */
  turnKey: string
  decidedAt: number
  lastSeenAt: number
}

const sessions = new Map<string, RoutingGroupSessionEntry>()

/** 清空轮次记忆（单测用）。 */
export function resetRoutingGroupSessionForTest(): void {
  sessions.clear()
}

/** 会话记忆键：slug + 会话键 + 会话第一句哈希。 */
export function routingGroupSessionKey(
  slug: string,
  sessionKey: string,
  firstUserHash: string,
): string {
  return `${slug}\u0000${sessionKey}\u0000${firstUserHash}`
}

function pruneSessions(now: number): void {
  for (const [k, entry] of sessions) {
    if (entry.lastSeenAt + ROUTING_GROUP_SESSION_TTL_MS <= now) sessions.delete(k)
  }
  while (sessions.size >= SESSION_CACHE_MAX) {
    let oldestKey: string | null = null
    let oldestAt = Number.POSITIVE_INFINITY
    for (const [k, entry] of sessions) {
      if (entry.lastSeenAt < oldestAt) {
        oldestAt = entry.lastSeenAt
        oldestKey = k
      }
    }
    if (oldestKey === null) break
    sessions.delete(oldestKey)
  }
}

export interface RecallRoutingGroupSessionArgs {
  slug: string
  sessionKey: string
  firstUserHash: string
  /** 本轮用户发言哈希：与记录相同 = 同一轮的后续请求（工具往返） */
  turnKey: string
  now?: number
}

export interface RecalledRoutingGroupSession extends RoutingGroupSessionEntry {
  /** true = 同一轮里的后续请求；false = 新一轮（用户刚发了新消息） */
  sameTurn: boolean
  /** 距最后一次请求的空闲毫秒数 */
  idleMs: number
}

/** 读取该会话上一次的决定（没有/过期返回 null）。命中时刷新 lastSeenAt（保留期按最后请求续 24h）。 */
export function recallRoutingGroupSession(
  args: RecallRoutingGroupSessionArgs,
): RecalledRoutingGroupSession | null {
  const now = args.now ?? Date.now()
  const key = routingGroupSessionKey(args.slug, args.sessionKey, args.firstUserHash)
  const entry = sessions.get(key)
  if (!entry) return null
  if (entry.lastSeenAt + ROUTING_GROUP_SESSION_TTL_MS <= now) {
    sessions.delete(key)
    return null
  }
  const idleMs = Math.max(0, now - entry.lastSeenAt)
  entry.lastSeenAt = now
  return {
    ...entry,
    // turnKey 为空串表示没带会话消息：不认作同一轮（否则会把无消息的调用粘死）
    sameTurn: args.turnKey !== '' && entry.turnKey === args.turnKey,
    idleMs,
  }
}

export interface RememberRoutingGroupSessionArgs {
  slug: string
  sessionKey: string
  firstUserHash: string
  turnKey: string
  model: string
  effort?: string
  ruleIndex?: number
  now?: number
}

/** 记下这一轮的决定（同一轮已存在时原地更新并保留原 decidedAt）。 */
export function rememberRoutingGroupSession(args: RememberRoutingGroupSessionArgs): void {
  const now = args.now ?? Date.now()
  pruneSessions(now)
  const key = routingGroupSessionKey(args.slug, args.sessionKey, args.firstUserHash)
  const prev = sessions.get(key)
  // Map 删除再插入保持「最近使用在尾部」
  sessions.delete(key)
  sessions.set(key, {
    model: args.model,
    ...(args.effort ? { effort: args.effort } : {}),
    ruleIndex: args.ruleIndex ?? -1,
    turnKey: args.turnKey,
    decidedAt: prev && prev.turnKey === args.turnKey ? prev.decidedAt : now,
    lastSeenAt: now,
  })
}

/** 读取当前会话记录（不刷新 lastSeenAt，预览/诊断用）。 */
export function peekRoutingGroupSession(
  slug: string,
  sessionKey: string,
  firstUserHash: string,
  now: number = Date.now(),
): RoutingGroupSessionEntry | null {
  const entry = sessions.get(routingGroupSessionKey(slug, sessionKey, firstUserHash))
  if (!entry) return null
  if (entry.lastSeenAt + ROUTING_GROUP_SESSION_TTL_MS <= now) return null
  return entry
}

/** 把已记忆的模型挪到尝试顺序第一位（成员已不在组里返回 null，由调用方回落）。 */
export function hoistMemberToFront<T extends { model: string }>(
  ordered: T[],
  model: string,
): T[] | null {
  const idx = ordered.findIndex((m) => m.model === model)
  if (idx < 0) return null
  if (idx === 0) return ordered
  const copy = ordered.slice()
  const [hit] = copy.splice(idx, 1)
  if (!hit) return null
  copy.unshift(hit)
  return copy
}

/**
 * 上下文溢出换成员（对标 Magpie「这一轮涨到当前模型上下文的 95% 时，只换到上下文更大的模型」）：
 * 当前成员上下文窗口已知且需用 ≥ 95% 时，从候选里挑上下文最大（且比当前大）的那个；
 * 都不比当前大返回 null（留在原模型）。
 */
export function pickOverflowReplacement<T extends { model: string }>(
  ordered: T[],
  currentModel: string,
  neededTokens: number,
  contextOf: (model: string) => number | null,
): T | null {
  const current = contextOf(currentModel)
  if (!current || current <= 0 || neededTokens < current * 0.95) return null
  let best: T | null = null
  let bestCtx = current
  for (const member of ordered) {
    if (member.model === currentModel) continue
    const ctx = contextOf(member.model)
    if (ctx !== null && ctx > bestCtx) {
      best = member
      bestCtx = ctx
    }
  }
  return best
}
