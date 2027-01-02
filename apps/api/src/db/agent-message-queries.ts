// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​​‍‍‌‌‌‌​‌​‍‍​‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌‌‍‍‌‌​‌​​‌​‍‍‌‌‌​​‌‌‍‍​​‌‌‌​‌‍‌‌‍​‌​​​‌​‍‌‌​‌‌​‌‌​‌​​​‌‌‌‍​‌​‌​​‌‌‍​‌‌‌‌​‍​‌‌‌​​​‌‍‍​​‌‌‌​​‌‍​‌‌‌​‌‌‍​‌‌​‌​‍​‌‌​‌‌​‍‌‌‌​‌​‌⁠

import { and, asc, eq, gte, inArray, lt, lte, sql } from 'drizzle-orm'
import {
  agentMessages,
  type AgentMessage,
  type AgentMessageStatus,
  type AgentTeamInboxKind,
  type AgentTeamInboxPayload,
  type AgentTeamMemberKind,
} from '@ihui/database'
import { db } from './index.js'

/** 写入 agent_messages 的一行（id / createdAt 由服务层预生成，保证 API 响应与后续收件箱行一致） */
export interface InsertAgentMessageInput {
  id: string
  teamId: string
  fromMemberKind: AgentTeamMemberKind
  fromMemberId: string
  toMemberKind: AgentTeamMemberKind
  toMemberId: string
  topic: string
  kind: AgentTeamInboxKind
  payload: AgentTeamInboxPayload
  idempotencyKey: string
  hopDepth: number
  createdAt: Date
}

/** 分区表行定位引用：分区键 created_at 必须一起带上（主键 = id + created_at） */
export interface AgentMessageRef {
  id: string
  createdAt: Date
}

/** 观测窗口内的发布/投递计数与端到端延迟分位（AT6-P2-04） */
export interface AgentMessageWindowStats {
  published: number
  delivered: number
  latencySamples: number
  p50Ms: number | null
  p95Ms: number | null
  p99Ms: number | null
}

export interface AgentMessageRepository {
  /** 批量写入 pending 消息；返回真正插入的行（主键冲突跳过） */
  insertBatch(inputs: InsertAgentMessageInput[]): Promise<AgentMessage[]>
  /** 按 (team_id, idempotency_key) 回查已有消息（跨分区索引），用于发布幂等重放 */
  findByKeys(teamId: string, idempotencyKeys: string[]): Promise<AgentMessage[]>
  /** 按消息 id 取回（可选时间窗用于分区裁剪）；消费组 worker 投递前查真相源 */
  findByIds(ids: string[], window?: { from: Date; to: Date }): Promise<AgentMessage[]>
  /** 投递成功：标 delivered、delivered_at、attempts+1（一条 UPDATE，按 id+时间窗裁剪分区） */
  markDelivered(refs: AgentMessageRef[], at: Date): Promise<number>
  /** 投递失败：attempts+1；达到 maxAttempts 标 dead，否则标 failed 等重试 */
  markFailed(
    ref: AgentMessageRef,
    error: string,
    maxAttempts: number,
  ): Promise<{ attempts: number; dead: boolean }>
  /** 回收扫描：找出早于 olderThan 仍处 pending/failed 的消息（用于 Redis 丢失后重建入队） */
  findRetryable(olderThan: Date, limit: number): Promise<AgentMessage[]>
  /** 观测：按状态汇总消息数 */
  countByStatus(): Promise<Record<AgentMessageStatus, number>>
  /** 观测：since 之后创建的窗口内发布/投递数与端到端延迟分位（毫秒） */
  recentWindowStats(since: Date): Promise<AgentMessageWindowStats>
  /** 背压：某团队各收件人还在排队（pending/failed）的消息数，key = `${kind}:${memberId}` */
  countPendingByRecipient(teamId: string): Promise<Map<string, number>>
  /** 滚动建日分区（当前 UTC 日 + daysAhead，含 daysBack），返回新建个数 */
  ensurePartitions(daysAhead?: number, daysBack?: number): Promise<number>
  /** 裁剪早于 keepDays 天的日分区，返回删除个数 */
  prunePartitions(keepDays: number): Promise<number>
}

function positiveLimit(value: number, fallback: number, max: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback
  return Math.min(Math.trunc(value), max)
}

export const postgresAgentMessageRepository: AgentMessageRepository = {
  async insertBatch(inputs) {
    if (inputs.length === 0) return []
    const rows = await db
      .insert(agentMessages)
      .values(
        inputs.map((input) => ({
          id: input.id,
          teamId: input.teamId,
          fromMemberKind: input.fromMemberKind,
          fromMemberId: input.fromMemberId,
          toMemberKind: input.toMemberKind,
          toMemberId: input.toMemberId,
          topic: input.topic,
          kind: input.kind,
          payload: input.payload,
          status: 'pending' as const,
          idempotencyKey: input.idempotencyKey,
          attempts: 0,
          hopDepth: input.hopDepth,
          createdAt: input.createdAt,
        })),
      )
      .onConflictDoNothing()
      .returning()
    return rows
  },

  async findByKeys(teamId, idempotencyKeys) {
    const keys = [...new Set(idempotencyKeys)].filter((key) => key.length > 0)
    if (keys.length === 0) return []
    return db
      .select()
      .from(agentMessages)
      .where(and(eq(agentMessages.teamId, teamId), inArray(agentMessages.idempotencyKey, keys)))
      .orderBy(asc(agentMessages.createdAt), asc(agentMessages.id))
  },

  async findByIds(ids, window) {
    const unique = [...new Set(ids)].filter((id) => id.length > 0)
    if (unique.length === 0) return []
    const conditions = [inArray(agentMessages.id, unique)]
    if (window) {
      conditions.push(
        gte(agentMessages.createdAt, window.from),
        lte(agentMessages.createdAt, window.to),
      )
    }
    return db
      .select()
      .from(agentMessages)
      .where(and(...conditions))
  },

  async markDelivered(refs, at) {
    if (refs.length === 0) return 0
    const ids = refs.map((ref) => ref.id)
    const times = refs.map((ref) => ref.createdAt.getTime())
    const from = new Date(Math.min(...times) - 1000)
    const to = new Date(Math.max(...times) + 1000)
    const rows = await db
      .update(agentMessages)
      .set({
        status: 'delivered',
        deliveredAt: at,
        attempts: sql`${agentMessages.attempts} + 1`,
      })
      .where(
        and(
          inArray(agentMessages.id, ids),
          gte(agentMessages.createdAt, from),
          lte(agentMessages.createdAt, to),
        ),
      )
      .returning({ id: agentMessages.id })
    return rows.length
  },

  async markFailed(ref, error, maxAttempts) {
    const from = new Date(ref.createdAt.getTime() - 1000)
    const to = new Date(ref.createdAt.getTime() + 1000)
    const rows = await db
      .update(agentMessages)
      .set({
        attempts: sql`${agentMessages.attempts} + 1`,
        lastError: error.slice(0, 2000),
        status: sql`CASE WHEN ${agentMessages.attempts} + 1 >= ${maxAttempts} THEN 'dead' ELSE 'failed' END`,
      })
      .where(
        and(
          eq(agentMessages.id, ref.id),
          gte(agentMessages.createdAt, from),
          lte(agentMessages.createdAt, to),
        ),
      )
      .returning({ attempts: agentMessages.attempts, status: agentMessages.status })
    const row = rows[0]
    return { attempts: row?.attempts ?? 0, dead: row?.status === 'dead' }
  },

  async findRetryable(olderThan, limit) {
    const take = positiveLimit(limit, 1000, 5000)
    return db
      .select()
      .from(agentMessages)
      .where(
        and(
          inArray(agentMessages.status, ['pending', 'failed']),
          lt(agentMessages.createdAt, olderThan),
        ),
      )
      .orderBy(asc(agentMessages.createdAt), asc(agentMessages.id))
      .limit(take)
  },

  async countByStatus() {
    const totals: Record<AgentMessageStatus, number> = {
      pending: 0,
      delivered: 0,
      failed: 0,
      dead: 0,
    }
    const rows = await db
      .select({ status: agentMessages.status, count: sql<number>`count(*)::int` })
      .from(agentMessages)
      .groupBy(agentMessages.status)
    for (const row of rows) {
      if (row.status in totals) totals[row.status] = Number(row.count)
    }
    return totals
  },

  async recentWindowStats(since) {
    const rows = (await db.execute(sql`
      SELECT
        count(*)::int AS published,
        count(*) FILTER (WHERE status = 'delivered')::int AS delivered,
        count(*) FILTER (WHERE status = 'delivered' AND delivered_at IS NOT NULL)::int AS latency_samples,
        percentile_cont(0.5) WITHIN GROUP (
          ORDER BY EXTRACT(EPOCH FROM (delivered_at - created_at)) * 1000
        ) FILTER (WHERE status = 'delivered' AND delivered_at IS NOT NULL) AS p50_ms,
        percentile_cont(0.95) WITHIN GROUP (
          ORDER BY EXTRACT(EPOCH FROM (delivered_at - created_at)) * 1000
        ) FILTER (WHERE status = 'delivered' AND delivered_at IS NOT NULL) AS p95_ms,
        percentile_cont(0.99) WITHIN GROUP (
          ORDER BY EXTRACT(EPOCH FROM (delivered_at - created_at)) * 1000
        ) FILTER (WHERE status = 'delivered' AND delivered_at IS NOT NULL) AS p99_ms
      FROM agent_messages
      WHERE created_at >= ${since.toISOString()}::timestamptz
    `)) as unknown as Array<{
      published: number | string | null
      delivered: number | string | null
      latency_samples: number | string | null
      p50_ms: number | string | null
      p95_ms: number | string | null
      p99_ms: number | string | null
    }>
    const row = rows[0]
    const ms = (value: number | string | null | undefined): number | null => {
      if (value === null || value === undefined) return null
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) return null
      return Math.max(0, Math.round(parsed * 1000) / 1000)
    }
    return {
      published: Number(row?.published ?? 0),
      delivered: Number(row?.delivered ?? 0),
      latencySamples: Number(row?.latency_samples ?? 0),
      p50Ms: ms(row?.p50_ms),
      p95Ms: ms(row?.p95_ms),
      p99Ms: ms(row?.p99_ms),
    }
  },

  async countPendingByRecipient(teamId) {
    const pending = new Map<string, number>()
    const rows = await db
      .select({
        memberKind: agentMessages.toMemberKind,
        memberId: agentMessages.toMemberId,
        pending: sql<number>`count(*)::int`,
      })
      .from(agentMessages)
      .where(
        and(eq(agentMessages.teamId, teamId), inArray(agentMessages.status, ['pending', 'failed'])),
      )
      .groupBy(agentMessages.toMemberKind, agentMessages.toMemberId)
    for (const row of rows) {
      pending.set(`${row.memberKind}:${row.memberId}`, Number(row.pending))
    }
    return pending
  },

  async ensurePartitions(daysAhead = 2, daysBack = 0) {
    const rows = (await db.execute(sql`
      SELECT public.ensure_agent_messages_partitions(${daysBack}::int, ${daysAhead}::int) AS created
    `)) as unknown as Array<{ created: number }>
    return Number(rows[0]?.created ?? 0)
  },

  async prunePartitions(keepDays) {
    const rows = (await db.execute(sql`
      SELECT public.prune_agent_messages_partitions(${keepDays}::int) AS dropped
    `)) as unknown as Array<{ dropped: number }>
    return Number(rows[0]?.dropped ?? 0)
  },
}
