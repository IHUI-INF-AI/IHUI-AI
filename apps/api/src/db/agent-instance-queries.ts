// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​​​​​‌‍‍‌​​​‌​‌‍‍​‌​‌​‌‌‌‍‍​‌‌‌​‌‌‌‍‍‌​‌‌‌‌​‍‍​​‌‌​‌‌​⁠

import { and, asc, eq, gt, gte, lt, sql, type SQL } from 'drizzle-orm'
import {
  agentInstances,
  type AgentInstance,
  type AgentInstanceStatus,
  type AgentSeatTier,
} from '@ihui/database'
import { db } from './index.js'

/**
 * 6 万席位专项 AT6-P1-02（2026-12-31）：agent_instances 仓储层。
 *
 * 心跳批量 upsert 的冲突目标 = instance_key 唯一索引（单条 SQL 写一整批，
 * 不逐条 SELECT-then-INSERT，避免 1,000 条/秒时打满往返）。
 * 列表读面做 keyset 游标：排序键 instanceKey 全局唯一且不变，游标就是上一页最后一条的 instanceKey。
 */

/** 一条席位心跳（服务层校验后的干净形状） */
export interface AgentHeartbeatRecord {
  instanceKey: string
  agentId: string
  teamId?: string | null
  parentKey?: string | null
  tier?: AgentSeatTier
  status?: AgentInstanceStatus
  capabilities?: string[]
  metadata?: Record<string, unknown>
  heartbeatSeq?: number
}

/** 席位检索过滤条件（全部可选，可组合） */
export interface AgentInstanceListFilter {
  /** 给了就只返回「status='online' 且 lastHeartbeatAt ≥ onlineSince」的在线席位 */
  onlineSince?: Date
  tier?: AgentSeatTier
  parentKey?: string
  teamId?: string
  agentId?: string
  limit?: number
  /** keyset 游标：只取 instance_key > afterKey 的行 */
  afterKey?: string
}

export interface AgentInstanceRepository {
  /** 批量 upsert 心跳，返回写入（新增 + 更新）的行数 */
  upsertHeartbeats(beats: AgentHeartbeatRecord[]): Promise<number>
  listInstances(filter: AgentInstanceListFilter): Promise<AgentInstance[]>
  /** 把 lastHeartbeatAt < cutoff 且仍在线的席位标成 offline，返回被标数 */
  markStaleOffline(cutoff: Date): Promise<number>
  countInstances(options: { onlineSince?: Date; tier?: AgentSeatTier; parentKey?: string }): Promise<number>
}

/**
 * 心跳批次落库前的规范化：同一 instanceKey 只留最后一条（与上报语义一致），
 * 并按 instanceKey 升序排列。升序插入/更新与唯一索引同序加行锁，避免多个
 * 批量心跳请求在重叠席位集合上因加锁顺序相反触发 PostgreSQL 死锁
 * （AT6-P3-03 冒烟实测 1,000 条/批并发心跳出现 deadlock detected）。
 */
export function normalizeHeartbeatRecords(
  beats: AgentHeartbeatRecord[],
): AgentHeartbeatRecord[] {
  const byKey = new Map<string, AgentHeartbeatRecord>()
  for (const beat of beats) byKey.set(beat.instanceKey, beat)
  return [...byKey.values()].sort((a, b) =>
    a.instanceKey < b.instanceKey ? -1 : a.instanceKey > b.instanceKey ? 1 : 0,
  )
}

export const postgresAgentInstanceRepository: AgentInstanceRepository = {
  async upsertHeartbeats(beats) {
    const normalized = normalizeHeartbeatRecords(beats)
    if (normalized.length === 0) return 0
    const now = new Date()
    const rows = normalized.map((beat) => ({
      instanceKey: beat.instanceKey,
      agentId: beat.agentId,
      teamId: beat.teamId ?? null,
      parentKey: beat.parentKey ?? null,
      tier: beat.tier ?? 'seat',
      status: beat.status ?? 'online',
      capabilities: beat.capabilities ?? [],
      metadata: beat.metadata ?? {},
      heartbeatSeq: beat.heartbeatSeq ?? 0,
      lastHeartbeatAt: now,
      updatedAt: now,
    }))
    const written = await db
      .insert(agentInstances)
      .values(rows)
      .onConflictDoUpdate({
        target: agentInstances.instanceKey,
        set: {
          agentId: sql`excluded.agent_id`,
          teamId: sql`excluded.team_id`,
          parentKey: sql`excluded.parent_key`,
          tier: sql`excluded.tier`,
          status: sql`excluded.status`,
          capabilities: sql`excluded.capabilities`,
          metadata: sql`excluded.metadata`,
          // 只进不退：乱序到达的旧心跳不能把序号冲小，也不能把心跳时间拨回去
          heartbeatSeq: sql`GREATEST(${agentInstances.heartbeatSeq}, excluded.heartbeat_seq)`,
          lastHeartbeatAt: sql`GREATEST(${agentInstances.lastHeartbeatAt}, excluded.last_heartbeat_at)`,
          updatedAt: sql`excluded.updated_at`,
        },
      })
      .returning({ id: agentInstances.id })
    return written.length
  },

  async listInstances(filter) {
    const conditions: SQL[] = []
    if (filter.onlineSince) {
      conditions.push(eq(agentInstances.status, 'online'))
      conditions.push(gte(agentInstances.lastHeartbeatAt, filter.onlineSince))
    }
    if (filter.tier) conditions.push(eq(agentInstances.tier, filter.tier))
    if (filter.parentKey) conditions.push(eq(agentInstances.parentKey, filter.parentKey))
    if (filter.teamId) conditions.push(eq(agentInstances.teamId, filter.teamId))
    if (filter.agentId) conditions.push(eq(agentInstances.agentId, filter.agentId))
    if (filter.afterKey) conditions.push(gt(agentInstances.instanceKey, filter.afterKey))
    const query = db
      .select()
      .from(agentInstances)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(agentInstances.instanceKey))
    return filter.limit !== undefined ? query.limit(filter.limit) : query
  },

  async markStaleOffline(cutoff) {
    const rows = await db
      .update(agentInstances)
      .set({ status: 'offline', updatedAt: new Date() })
      .where(and(eq(agentInstances.status, 'online'), lt(agentInstances.lastHeartbeatAt, cutoff)))
      .returning({ id: agentInstances.id })
    return rows.length
  },

  async countInstances(options) {
    const conditions: SQL[] = []
    if (options.onlineSince) {
      conditions.push(eq(agentInstances.status, 'online'))
      conditions.push(gte(agentInstances.lastHeartbeatAt, options.onlineSince))
    }
    if (options.tier) conditions.push(eq(agentInstances.tier, options.tier))
    if (options.parentKey) conditions.push(eq(agentInstances.parentKey, options.parentKey))
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentInstances)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
    return rows[0]?.count ?? 0
  },
}
