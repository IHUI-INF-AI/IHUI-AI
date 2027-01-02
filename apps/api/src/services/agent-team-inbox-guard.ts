// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​​​​​‌‍‍‌​​​‌​‌‍‍​‌‌​​‌‌‌‍​‌​​‌‌‌​‍‍​‌​‌‌‌‌​‍‍‌​‌​‌‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent Team 收件箱「每发送者限流 + 收件人队列上限背压」（6 万席位专项 AT6-P1-05）。
 *
 * 立因：AT6-P1-04 让一次调用最多可投 500 条，若没有每发送者配额，一个席位就能在
 * 一秒内把整队的收件箱灌满；若没有收件人队列上限，不消费消息的席位会被无限堆积。
 *
 * 两层保护：
 * 1. 每发送者令牌桶（按 团队+发送者 分桶）：容量 = senderLimit，按 senderWindowMs 匀速回充；
 *    整批投递要么一次扣足 N 个令牌，要么整批拒绝（429 INBOX_SENDER_RATE_LIMITED，
 *    details.retryAfterMs 告诉调用方多久后够令牌）。
 * 2. 收件人未读上限：由服务层查未读积压后比对 recipientPendingLimit（默认 100），
 *    积压 + 本次投递量会超限就整批拒绝（429 INBOX_RECIPIENT_BACKPRESSURED）。
 *    这里不静默丢弃消息，也不偷偷把消息挪走：调用方拿到 429 与幂等键后自行退避重试，
 *    重试命中幂等键不会重复入箱。
 *
 * 计数在进程内（同步、零网络往返，不拖慢投递）；多进程部署时每个进程各持一份配额，
 * 水平扩展的共享限流留给 P2/P3（Redis Streams / 分片 worker）阶段统一做。
 */
export const AGENT_TEAM_INBOX_SENDER_LIMIT = 3000
export const AGENT_TEAM_INBOX_SENDER_WINDOW_MS = 60_000
export const AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT = 100

/** 桶表上限：超过后一次淘汰最早写入的一批，6 万席位长跑不会无限涨内存 */
const DEFAULT_MAX_BUCKETS = 50_000
const EVICT_COUNT = 5_000

export interface AgentTeamInboxGuardOptions {
  /** 每个发送者在窗口内可投的消息条数（令牌桶容量） */
  senderLimit?: number
  /** 令牌桶回充窗口（毫秒） */
  senderWindowMs?: number
  /** 单个收件人未读队列上限（条） */
  recipientPendingLimit?: number
  maxBuckets?: number
  /** 测试注入时钟；生产用 Date.now */
  now?: () => number
}

export interface InboxSenderRateDecision {
  allowed: boolean
  limit: number
  /** 放行后桶里还剩多少令牌（向下取整） */
  remaining: number
  /** 被拒时：多久后令牌才够这次请求；放行时为 0 */
  retryAfterMs: number
  windowMs: number
}

export interface AgentTeamInboxGuard {
  readonly senderLimit: number
  readonly senderWindowMs: number
  readonly recipientPendingLimit: number
  /** 原子预扣 count 个令牌；不够就整次不放行（不扣任何令牌） */
  consume(teamId: string, senderId: string, count: number): InboxSenderRateDecision
  /** 预扣后落库失败等异常时把令牌退回去，不让调用方白扣配额 */
  refund(teamId: string, senderId: string, count: number): void
}

interface TokenBucket {
  tokens: number
  updatedAt: number
}

function positiveInt(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : fallback
}

export function createAgentTeamInboxGuard(
  options: AgentTeamInboxGuardOptions = {},
): AgentTeamInboxGuard {
  const senderLimit = positiveInt(options.senderLimit, AGENT_TEAM_INBOX_SENDER_LIMIT)
  const senderWindowMs = positiveInt(options.senderWindowMs, AGENT_TEAM_INBOX_SENDER_WINDOW_MS)
  const recipientPendingLimit = positiveInt(
    options.recipientPendingLimit,
    AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT,
  )
  const maxBuckets = positiveInt(options.maxBuckets, DEFAULT_MAX_BUCKETS)
  const now = options.now ?? (() => Date.now())
  const refillPerMs = senderLimit / senderWindowMs
  const buckets = new Map<string, TokenBucket>()

  function bucketKey(teamId: string, senderId: string): string {
    return `${teamId}:${senderId}`
  }

  /** 按经过的时间把桶回充到当前时刻（不超过容量），不改桶表 */
  function refilled(key: string, at: number): TokenBucket {
    const current = buckets.get(key)
    if (!current) return { tokens: senderLimit, updatedAt: at }
    const elapsed = Math.max(0, at - current.updatedAt)
    return {
      tokens: Math.min(senderLimit, current.tokens + elapsed * refillPerMs),
      updatedAt: at,
    }
  }

  function store(key: string, bucket: TokenBucket): void {
    if (!buckets.has(key) && buckets.size >= maxBuckets) {
      // Map 按插入顺序迭代：删最早写入的一批，防 6 万席位长跑时无限增长
      let removed = 0
      for (const oldest of buckets.keys()) {
        buckets.delete(oldest)
        if (++removed >= EVICT_COUNT) break
      }
    }
    buckets.set(key, bucket)
  }

  return {
    senderLimit,
    senderWindowMs,
    recipientPendingLimit,

    consume(teamId, senderId, count) {
      const key = bucketKey(teamId, senderId)
      const at = now()
      const bucket = refilled(key, at)
      const cost = Math.max(1, Math.floor(count))
      if (bucket.tokens + 1e-9 >= cost) {
        bucket.tokens = Math.max(0, bucket.tokens - cost)
        store(key, bucket)
        return {
          allowed: true,
          limit: senderLimit,
          remaining: Math.floor(bucket.tokens),
          retryAfterMs: 0,
          windowMs: senderWindowMs,
        }
      }
      const deficit = cost - bucket.tokens
      const retryAfterMs = Math.max(1, Math.ceil(deficit / refillPerMs))
      // 记下已经算过的回充时刻，下次调用不重复算同一段经过时间
      store(key, bucket)
      return {
        allowed: false,
        limit: senderLimit,
        remaining: Math.floor(bucket.tokens),
        retryAfterMs,
        windowMs: senderWindowMs,
      }
    },

    refund(teamId, senderId, count) {
      const key = bucketKey(teamId, senderId)
      const at = now()
      const bucket = refilled(key, at)
      bucket.tokens = Math.min(senderLimit, bucket.tokens + Math.max(0, Math.floor(count)))
      store(key, bucket)
    },
  }
}
