// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { AgentTeamObservabilitySnapshot } from '@ihui/shared/agent-teams'
import {
  postgresAgentMessageRepository,
  type AgentMessageRepository,
  type AgentMessageWindowStats,
} from '../db/agent-message-queries.js'
import {
  postgresAgentInstanceRepository,
  type AgentInstanceRepository,
} from '../db/agent-instance-queries.js'
import { AGENT_HEARTBEAT_ONLINE_WINDOW_MS } from './agent-instance-service.js'
import type { AgentMessageStreamStats } from './agent-message-stream.js'

/**
 * AT6-P2-04 观测看板聚合服务（2026-12-31 立）。
 *
 * 口径统一在这里落地，Web / RN / 小程序 / 内部 ops 读同一份快照：
 * - 在线席位：agent_instances 中 status='online' 且 90s 内有心跳的席位 / 总席位；
 * - 吞吐：窗口内创建的消息发布数与已投递数（按窗口秒数折算每秒速率）；
 * - 延迟：已投递消息的端到端耗时 delivered_at - created_at 的 P50/P95/P99（毫秒）；
 * - 积压：消息表 pending+failed 为待处理工作量，另给 Redis Streams 的未确认与滞后；
 * - 死信：消息表 dead 条数与死信流条目数分开列，避免同一消息在两边重复计数被混用。
 */
export const AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_DEFAULT = 60
export const AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_MAX = 3600

export interface AgentTeamObservabilityDeps {
  messageRepo?: Pick<AgentMessageRepository, 'countByStatus' | 'recentWindowStats'>
  instanceRepo?: Pick<AgentInstanceRepository, 'countInstances'>
  now?: () => Date
}

export interface AgentTeamObservabilityQuery {
  windowSec?: number
  streamStats?: AgentMessageStreamStats | null
}

export function normalizeObservabilityWindowSec(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') {
    return AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_DEFAULT
  }
  const parsed = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(parsed)) return AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_DEFAULT
  return Math.min(Math.max(Math.trunc(parsed), 1), AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_MAX)
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

const EMPTY_WINDOW: AgentMessageWindowStats = {
  published: 0,
  delivered: 0,
  latencySamples: 0,
  p50Ms: null,
  p95Ms: null,
  p99Ms: null,
}

export function createAgentTeamObservabilityService(deps: AgentTeamObservabilityDeps = {}) {
  const messageRepo = deps.messageRepo ?? postgresAgentMessageRepository
  const instanceRepo = deps.instanceRepo ?? postgresAgentInstanceRepository
  const now = deps.now ?? (() => new Date())

  return {
    async snapshot(
      query: AgentTeamObservabilityQuery = {},
    ): Promise<AgentTeamObservabilitySnapshot> {
      const windowSec = normalizeObservabilityWindowSec(query.windowSec)
      const generatedAt = now()
      const since = new Date(generatedAt.getTime() - windowSec * 1000)
      const onlineSince = new Date(generatedAt.getTime() - AGENT_HEARTBEAT_ONLINE_WINDOW_MS)

      const [messageCounts, windowStats, totalSeats, onlineSeats] = await Promise.all([
        messageRepo.countByStatus(),
        messageRepo.recentWindowStats(since),
        instanceRepo.countInstances({}),
        instanceRepo.countInstances({ onlineSince }),
      ])

      const stats = windowStats ?? EMPTY_WINDOW
      const streamStats = query.streamStats ?? null
      const shards = streamStats?.shards ?? []
      const streamPending = shards.reduce((sum, shard) => sum + shard.pending, 0)
      const streamLag = shards.reduce(
        (sum, shard) => sum + (shard.lag !== null ? shard.lag : shard.length),
        0,
      )
      const streamLength = shards.reduce((sum, shard) => sum + shard.length, 0)
      const consumers = shards.reduce((sum, shard) => sum + shard.consumers, 0)
      const activeShards = shards.filter((shard) => shard.consumers > 0).length
      const backlogTotal = messageCounts.pending + messageCounts.failed

      return {
        generatedAt: generatedAt.toISOString(),
        windowSec,
        seats: {
          online: onlineSeats,
          total: totalSeats,
          onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
        },
        throughput: {
          published: stats.published,
          delivered: stats.delivered,
          publishedPerSec: round2(stats.published / windowSec),
          deliveredPerSec: round2(stats.delivered / windowSec),
        },
        latency: {
          p50Ms: stats.p50Ms,
          p95Ms: stats.p95Ms,
          p99Ms: stats.p99Ms,
          samples: stats.latencySamples,
        },
        backlog: {
          pending: messageCounts.pending,
          failed: messageCounts.failed,
          total: backlogTotal,
          streamPending,
          streamLag,
        },
        dead: {
          messages: messageCounts.dead,
          streamEntries: streamStats?.deadLength ?? 0,
        },
        streams: {
          shards: shards.length,
          activeShards,
          consumers,
          length: streamLength,
          group: streamStats?.group ?? '',
        },
        messages: {
          pending: messageCounts.pending,
          delivered: messageCounts.delivered,
          failed: messageCounts.failed,
          dead: messageCounts.dead,
        },
      }
    },
  }
}

export type AgentTeamObservabilityService = ReturnType<typeof createAgentTeamObservabilityService>

/** 路由层默认实例（真实 PostgreSQL 仓储） */
export const agentTeamObservabilityService = createAgentTeamObservabilityService()
