// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​​​​​‌‍‍‌​​​‌​‌‍‍​‌‌​​‌‌‌‍​‌​​‌‌‌​‍‍​‌​‌‌‌‌​‍‍‌​‌​‌‌​‍‍​​‌‌​‌‌​⁠

import type { AgentInstance, AgentInstanceStatus, AgentSeatTier } from '@ihui/database'
import {
  postgresAgentInstanceRepository,
  type AgentHeartbeatRecord,
  type AgentInstanceRepository,
} from '../db/agent-instance-queries.js'

/**
 * 6 万席位专项 AT6-P1-02（2026-12-31）：席位心跳与检索服务。
 *
 * 口径（李总 2026-12-30 确认）：6 万 = 可寻址席位，不是 6 万模型并发推理。
 * 容量模型（docs/agent-team-60000-roadmap.md §2）：6 万席位 × 30s 心跳 = 2,000 次/秒。
 * 本服务把一次心跳请求收成「一批最多 1,000 条」的批量 upsert，配合 PG 单条
 * `INSERT ... ON CONFLICT DO UPDATE` 把往返压到 1 次。
 */

/** 单批心跳上限：1,000 条/批（6 万席位 30s 心跳 = 2,000 次/秒 → 2 批/秒/实例即可扛住） */
export const AGENT_HEARTBEAT_MAX_BATCH = 1000
/** 在线判定窗口：30s 心跳的 3 倍容忍（90s 没心跳 = 判离线） */
export const AGENT_HEARTBEAT_ONLINE_WINDOW_MS = 90_000
export const AGENT_INSTANCE_PAGE_DEFAULT = 50
export const AGENT_INSTANCE_PAGE_MAX = 200

const TIERS: readonly AgentSeatTier[] = ['hq', 'dept', 'group', 'seat']
const STATUSES: readonly AgentInstanceStatus[] = ['online', 'offline', 'draining']
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type AgentInstanceErrorCode =
  | 'HEARTBEAT_BATCH_INVALID'
  | 'HEARTBEAT_ENTRY_INVALID'
  | 'INSTANCE_CURSOR_INVALID'

export class AgentInstanceError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: AgentInstanceErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'AgentInstanceError'
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function badEntry(index: number, field: string, reason: string): AgentInstanceError {
  return new AgentInstanceError(
    400,
    'HEARTBEAT_ENTRY_INVALID',
    `第 ${index + 1} 条心跳的 ${field} 不合法：${reason}`,
    { index, field },
  )
}

/** 把一条原始心跳清洗成仓储层要的干净形状；任何字段不合法立刻 400 并点名第几条、哪个字段 */
function cleanBeat(raw: unknown, index: number): AgentHeartbeatRecord {
  if (!isPlainObject(raw)) throw badEntry(index, 'beat', '必须是对象')

  const instanceKey = typeof raw.instanceKey === 'string' ? raw.instanceKey.trim() : ''
  if (instanceKey.length === 0 || instanceKey.length > 160 || /\s/.test(instanceKey)) {
    throw badEntry(index, 'instanceKey', '必填，1-160 字符且不能含空白')
  }
  const agentId = typeof raw.agentId === 'string' ? raw.agentId.trim() : ''
  if (agentId.length === 0 || agentId.length > 128) {
    throw badEntry(index, 'agentId', '必填，1-128 字符')
  }

  let tier: AgentSeatTier | undefined
  if (raw.tier !== undefined) {
    if (typeof raw.tier !== 'string' || !(TIERS as readonly string[]).includes(raw.tier)) {
      throw badEntry(index, 'tier', '只能是 hq / dept / group / seat')
    }
    tier = raw.tier as AgentSeatTier
  }

  let status: AgentInstanceStatus | undefined
  if (raw.status !== undefined) {
    if (typeof raw.status !== 'string' || !(STATUSES as readonly string[]).includes(raw.status)) {
      throw badEntry(index, 'status', '只能是 online / offline / draining')
    }
    status = raw.status as AgentInstanceStatus
  }

  let parentKey: string | null | undefined
  if (raw.parentKey === null) {
    parentKey = null
  } else if (raw.parentKey !== undefined) {
    const key = typeof raw.parentKey === 'string' ? raw.parentKey.trim() : ''
    if (key.length === 0 || key.length > 160 || /\s/.test(key)) {
      throw badEntry(index, 'parentKey', '必须为 1-160 字符且不含空白')
    }
    if (key === instanceKey) throw badEntry(index, 'parentKey', '不能指向自己')
    parentKey = key
  }

  let teamId: string | null | undefined
  if (raw.teamId === null) {
    teamId = null
  } else if (raw.teamId !== undefined) {
    if (typeof raw.teamId !== 'string' || !UUID_RE.test(raw.teamId)) {
      throw badEntry(index, 'teamId', '必须是 uuid')
    }
    teamId = raw.teamId
  }

  let capabilities: string[] | undefined
  if (raw.capabilities !== undefined) {
    if (!Array.isArray(raw.capabilities) || raw.capabilities.length > 32) {
      throw badEntry(index, 'capabilities', '必须是最多 32 项的能力标签数组')
    }
    const cleaned = new Set<string>()
    for (const cap of raw.capabilities) {
      const text = typeof cap === 'string' ? cap.trim() : ''
      if (text.length === 0 || text.length > 64) {
        throw badEntry(index, 'capabilities', '每项须为 1-64 字符字符串')
      }
      cleaned.add(text)
    }
    capabilities = [...cleaned]
  }

  let metadata: Record<string, unknown> | undefined
  if (raw.metadata !== undefined) {
    if (!isPlainObject(raw.metadata)) throw badEntry(index, 'metadata', '必须是对象')
    let bytes: number
    try {
      bytes = Buffer.byteLength(JSON.stringify(raw.metadata), 'utf8')
    } catch {
      throw badEntry(index, 'metadata', '无法序列化为 JSON')
    }
    if (bytes > 4096) throw badEntry(index, 'metadata', '序列化后不得超过 4096 字节')
    metadata = raw.metadata
  }

  let heartbeatSeq: number | undefined
  if (raw.heartbeatSeq !== undefined) {
    if (
      typeof raw.heartbeatSeq !== 'number' ||
      !Number.isSafeInteger(raw.heartbeatSeq) ||
      raw.heartbeatSeq < 0
    ) {
      throw badEntry(index, 'heartbeatSeq', '必须是非负整数')
    }
    heartbeatSeq = raw.heartbeatSeq
  }

  return {
    instanceKey,
    agentId,
    ...(teamId !== undefined ? { teamId } : {}),
    ...(parentKey !== undefined ? { parentKey } : {}),
    ...(tier !== undefined ? { tier } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(capabilities !== undefined ? { capabilities } : {}),
    ...(metadata !== undefined ? { metadata } : {}),
    ...(heartbeatSeq !== undefined ? { heartbeatSeq } : {}),
  }
}

export interface AgentInstanceListQuery {
  /** true = 只看在线（status='online' 且 90s 内有过心跳） */
  online?: boolean
  tier?: AgentSeatTier
  parentKey?: string
  teamId?: string
  agentId?: string
  limit?: number
  /** 上一页返回的 nextCursor（即上一页最后一条的 instanceKey） */
  cursor?: string
}

export interface AgentInstanceServiceOptions {
  repo?: AgentInstanceRepository
  now?: () => Date
}

export function createAgentInstanceService(options: AgentInstanceServiceOptions = {}) {
  const repo = options.repo ?? postgresAgentInstanceRepository
  const now = options.now ?? (() => new Date())

  function windowStart(at: Date): Date {
    return new Date(at.getTime() - AGENT_HEARTBEAT_ONLINE_WINDOW_MS)
  }

  function normalizeLimit(limit: number | undefined): number {
    if (limit === undefined || !Number.isFinite(limit)) return AGENT_INSTANCE_PAGE_DEFAULT
    return Math.min(Math.max(Math.trunc(limit), 1), AGENT_INSTANCE_PAGE_MAX)
  }

  return {
    /**
     * 批量心跳 upsert。
     * - 单批 1..1000 条；同批内重复 instanceKey 以最后一条为准（不报错，按最新状态算）；
     * - 任一条不合法整批 400（不静默丢弃坏数据，details 带 index/field 便于定位）。
     */
    async heartbeat(
      beats: unknown,
    ): Promise<{ applied: number; received: number; deduped: number; onlineWindowMs: number }> {
      if (!Array.isArray(beats) || beats.length === 0) {
        throw new AgentInstanceError(400, 'HEARTBEAT_BATCH_INVALID', 'beats 必须是非空数组')
      }
      if (beats.length > AGENT_HEARTBEAT_MAX_BATCH) {
        throw new AgentInstanceError(
          400,
          'HEARTBEAT_BATCH_INVALID',
          `单批最多 ${AGENT_HEARTBEAT_MAX_BATCH} 条心跳，本次 ${beats.length} 条`,
          { max: AGENT_HEARTBEAT_MAX_BATCH, received: beats.length },
        )
      }
      const unique = new Map<string, AgentHeartbeatRecord>()
      beats.forEach((raw, index) => {
        const cleaned = cleanBeat(raw, index)
        unique.set(cleaned.instanceKey, cleaned)
      })
      const list = [...unique.values()]
      const applied = await repo.upsertHeartbeats(list)
      return {
        applied,
        received: beats.length,
        deduped: list.length,
        onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
      }
    },

    /** 席位检索：keyset 游标，按 instanceKey 升序，单页默认 50、上限 200 */
    async list(
      query: AgentInstanceListQuery = {},
    ): Promise<{ items: AgentInstance[]; nextCursor: string | null }> {
      if (query.cursor !== undefined && (query.cursor.length > 160 || /\s/.test(query.cursor))) {
        throw new AgentInstanceError(400, 'INSTANCE_CURSOR_INVALID', '游标必须是上一页返回的 instanceKey')
      }
      const limit = normalizeLimit(query.limit)
      const rows = await repo.listInstances({
        ...(query.online ? { onlineSince: windowStart(now()) } : {}),
        ...(query.tier ? { tier: query.tier } : {}),
        ...(query.parentKey ? { parentKey: query.parentKey } : {}),
        ...(query.teamId ? { teamId: query.teamId } : {}),
        ...(query.agentId ? { agentId: query.agentId } : {}),
        limit: limit + 1,
        ...(query.cursor ? { afterKey: query.cursor } : {}),
      })
      const hasMore = rows.length > limit
      const items = hasMore ? rows.slice(0, limit) : rows
      const last = items[items.length - 1]
      return { items, nextCursor: hasMore && last ? last.instanceKey : null }
    },

    /** 离线清扫：把超过 90s 没有心跳且仍在线的席位标 offline */
    async sweepOffline(
      at?: Date,
    ): Promise<{ markedOffline: number; cutoff: string; onlineWindowMs: number }> {
      const cutoff = windowStart(at ?? now())
      const markedOffline = await repo.markStaleOffline(cutoff)
      return {
        markedOffline,
        cutoff: cutoff.toISOString(),
        onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
      }
    },

    /** 席位总览：总数 + 当前在线数 */
    async stats(): Promise<{ total: number; online: number; onlineWindowMs: number }> {
      const onlineSince = windowStart(now())
      const [total, online] = await Promise.all([
        repo.countInstances({}),
        repo.countInstances({ onlineSince }),
      ])
      return { total, online, onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS }
    },
  }
}

export type AgentInstanceService = ReturnType<typeof createAgentInstanceService>

/** 路由层默认实例（真实 PostgreSQL 仓库） */
export const agentInstanceService = createAgentInstanceService()
