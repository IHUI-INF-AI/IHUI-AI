// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌‌‌​‍‍​‌​‌​​‌‌‌​‍​​‌‌​​‌‍‍​‌​‌‌‌​​​‍‍​‌‌‌‌​‍‍​‌​​‌⁠

import { createHash } from 'node:crypto'
import type { Redis } from 'ioredis'

/**
 * AT6-P2-02 Agent Team 消息传输：Redis Streams 分片 + 消费组。
 *
 * 设计要点：
 * - 按 hash(team_id) 把流分成 shards 条（同一团队的消息固定落在同一条流，便于后续
 *   P2-03 的分片 worker 池按团队亲和消费；多 worker 仍可加入同一消费组分担）。
 * - PG 的 `agent_messages` 是真相源：先落库 pending，再 XADD 唤醒消费组；流里只带
 *   id / teamId / createdAt（定位分区行所需），消息正文不回灌 Redis，避免双份正文。
 * - 消费组保证「至少一次」：处理成功才 XACK；超时未确认的待处理条目由 XAUTOCLAIM
 *   重新认领重试；重试耗尽的消息写入死信流并从待处理列表移除。
 */
export const AGENT_MESSAGE_STREAM_KEY_PREFIX = 'ihui:agent-messages'
export const AGENT_MESSAGE_STREAM_DEFAULT_SHARDS = 8
export const AGENT_MESSAGE_STREAM_MAX_SHARDS = 256
/** 单条流约保留 100 万条唤醒条目（正文不在流里，消息真相在 PG 分区表） */
export const AGENT_MESSAGE_STREAM_DEFAULT_MAXLEN = 1_000_000
export const AGENT_MESSAGE_DEAD_STREAM_MAXLEN = 100_000

export interface AgentMessageStreamConfig {
  /** 键前缀；测试/验证可用独立前缀隔离 */
  prefix: string
  /** 流分片数量（1..256） */
  shards: number
  /** 消费组名（所有 worker 共用同一组，组内多消费者分担） */
  group: string
  /** 死信流键 */
  deadKey: string
  /** 每条流的最大长度（近似裁剪，0 表示不裁剪） */
  maxLen: number
}

export function resolveAgentMessageStreamConfig(
  env: NodeJS.ProcessEnv = process.env,
): AgentMessageStreamConfig {
  const shardsRaw = Number(env.AGENT_MESSAGE_STREAM_SHARDS)
  const shards =
    Number.isInteger(shardsRaw) && shardsRaw > 0
      ? Math.min(shardsRaw, AGENT_MESSAGE_STREAM_MAX_SHARDS)
      : AGENT_MESSAGE_STREAM_DEFAULT_SHARDS
  const prefix = env.AGENT_MESSAGE_STREAM_PREFIX?.trim() || AGENT_MESSAGE_STREAM_KEY_PREFIX
  const maxLenRaw = Number(env.AGENT_MESSAGE_STREAM_MAXLEN)
  const maxLen =
    Number.isFinite(maxLenRaw) && maxLenRaw >= 0
      ? Math.min(Math.trunc(maxLenRaw), 10_000_000)
      : AGENT_MESSAGE_STREAM_DEFAULT_MAXLEN
  return { prefix, shards, group: `${prefix}:workers`, deadKey: `${prefix}:dead`, maxLen }
}

/** 团队 id → 流分片号（sha1 前 8 位十六进制取模，跨进程稳定） */
export function streamShardForTeam(teamId: string, shards: number): number {
  const safeShards = Math.max(1, Math.trunc(shards))
  const digest = createHash('sha1').update(teamId).digest('hex').slice(0, 8)
  return Number.parseInt(digest, 16) % safeShards
}

export function agentMessageStreamKey(prefix: string, shard: number): string {
  return `${prefix}:s${shard}`
}

/** 从 Redis Stream 条目解析出的唤醒信息（流只带定位字段，正文从 PG 取） */
export interface AgentMessageStreamEntry {
  streamId: string
  shard: number
  messageId: string
  teamId: string
  /** 解析失败为 null，由投递层按无效条目转死信 */
  createdAt: Date | null
  raw: Record<string, string>
}

export interface AgentMessageStreamShardStats {
  shard: number
  key: string
  length: number
  /** 消费组里尚未确认（PEL）的条目数；消费组不存在时为 0 */
  pending: number
  consumers: number
  /** 消费组滞后条数（Redis 7+ 提供；取不到为 null） */
  lag: number | null
  lastDeliveredId: string | null
}

export interface AgentMessageStreamStats {
  group: string
  deadKey: string
  deadLength: number
  shards: AgentMessageStreamShardStats[]
}

export interface AgentMessageStream {
  readonly config: AgentMessageStreamConfig
  streamKey(shard: number): string
  /** 为全部 shard 建消费组（幂等，MKSTREAM 允许流尚未存在） */
  ensureGroups(): Promise<void>
  ensureGroupForShard(shard: number): Promise<void>
  /** 批量 XADD 唤醒消费组；返回成功写入条数；管道中出现错误时抛错（调用方按 PG 真相源兜底） */
  enqueue(messages: Array<{ id: string; teamId: string; createdAt: Date }>): Promise<number>
  /** 从指定 shard 的消费组读新条目（BLOCK 阻塞；返回空数组表示本轮无新消息） */
  readGroup(
    shard: number,
    consumer: string,
    options: { count: number; blockMs: number },
  ): Promise<AgentMessageStreamEntry[]>
  /** 确认已处理条目，返回确认条数 */
  ack(shard: number, streamIds: string[]): Promise<number>
  /** 重新认领空闲超过 minIdleMs 的待确认条目（失败重试路径） */
  claimStale(
    shard: number,
    consumer: string,
    options: { minIdleMs: number; count: number },
  ): Promise<AgentMessageStreamEntry[]>
  /** 写入死信流（重试耗尽/无效条目） */
  deadLetter(entry: {
    streamId?: string
    messageId?: string
    teamId?: string
    reason: string
    attempts?: number
  }): Promise<void>
  /** 观测：各 shard 长度 / 待确认数 / 死信数 */
  stats(): Promise<AgentMessageStreamStats>
}

function parseFieldArray(fields: unknown): Record<string, string> {
  const raw: Record<string, string> = {}
  if (!Array.isArray(fields)) return raw
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const key = String(fields[i])
    const value = fields[i + 1]
    raw[key] = typeof value === 'string' ? value : String(value ?? '')
  }
  return raw
}

function parseStreamEntries(raw: unknown, shard: number): AgentMessageStreamEntry[] {
  if (!Array.isArray(raw)) return []
  const entries: AgentMessageStreamEntry[] = []
  for (const item of raw) {
    // XREADGROUP / XAUTOCLAIM 返回的每条是 [streamId, [field, value, ...]]
    if (!Array.isArray(item) || item.length < 2) continue
    const streamId = typeof item[0] === 'string' ? item[0] : String(item[0] ?? '')
    const rawFields = parseFieldArray(item[1])
    const createdAtRaw = rawFields.createdAt
    const createdAt = createdAtRaw ? new Date(createdAtRaw) : null
    entries.push({
      streamId,
      shard,
      messageId: rawFields.id ?? '',
      teamId: rawFields.teamId ?? '',
      createdAt: createdAt && !Number.isNaN(createdAt.getTime()) ? createdAt : null,
      raw: rawFields,
    })
  }
  return entries
}

function groupRecordFromInfo(groups: unknown, groupName: string): Record<string, string> | null {
  if (!Array.isArray(groups)) return null
  for (const entry of groups) {
    if (!Array.isArray(entry)) continue
    const record: Record<string, string> = {}
    for (let i = 0; i + 1 < entry.length; i += 2) {
      record[String(entry[i])] = String(entry[i + 1] ?? '')
    }
    if (record.name === groupName) return record
  }
  return null
}

export function createAgentMessageStream(
  redis: Redis,
  config: AgentMessageStreamConfig = resolveAgentMessageStreamConfig(),
): AgentMessageStream {
  const streamKey = (shard: number): string => agentMessageStreamKey(config.prefix, shard)

  function isBusyGroupError(err: unknown): boolean {
    const message = err instanceof Error ? err.message : String(err)
    return message.includes('BUSYGROUP')
  }

  return {
    config,
    streamKey,

    async ensureGroupForShard(shard) {
      try {
        await redis.call('XGROUP', 'CREATE', streamKey(shard), config.group, '0', 'MKSTREAM')
      } catch (err) {
        if (!isBusyGroupError(err)) throw err
      }
    },

    async ensureGroups() {
      for (let shard = 0; shard < config.shards; shard += 1) {
        await this.ensureGroupForShard(shard)
      }
    },

    async enqueue(messages) {
      if (messages.length === 0) return 0
      const pipeline = redis.pipeline()
      for (const message of messages) {
        const shard = streamShardForTeam(message.teamId, config.shards)
        const key = streamKey(shard)
        const args: Array<string> = []
        if (config.maxLen > 0) args.push('MAXLEN', '~', String(config.maxLen))
        args.push(
          '*',
          'id',
          message.id,
          'teamId',
          message.teamId,
          'createdAt',
          message.createdAt.toISOString(),
        )
        pipeline.call('XADD', key, ...args)
      }
      const results = await pipeline.exec()
      if (!results) throw new Error('agent-message stream pipeline exec returned null')
      let added = 0
      for (const [err, result] of results) {
        if (err) throw err
        if (result) added += 1
      }
      return added
    },

    async readGroup(shard, consumer, options) {
      const result = (await redis.call(
        'XREADGROUP',
        'GROUP',
        config.group,
        consumer,
        'COUNT',
        String(Math.max(1, options.count)),
        'BLOCK',
        String(Math.max(0, options.blockMs)),
        'STREAMS',
        streamKey(shard),
        '>',
      )) as unknown
      if (!Array.isArray(result) || result.length === 0) return []
      const first = result[0]
      if (!Array.isArray(first) || first.length < 2) return []
      return parseStreamEntries(first[1], shard)
    },

    async ack(shard, streamIds) {
      if (streamIds.length === 0) return 0
      const args: string[] = [streamKey(shard), config.group, ...streamIds]
      const count = await redis.call('XACK', ...args)
      return Number(count ?? 0)
    },

    async claimStale(shard, consumer, options) {
      const result = (await redis.call(
        'XAUTOCLAIM',
        streamKey(shard),
        config.group,
        consumer,
        String(Math.max(0, options.minIdleMs)),
        '0-0',
        'COUNT',
        String(Math.max(1, options.count)),
      )) as unknown
      if (!Array.isArray(result) || result.length < 2) return []
      return parseStreamEntries(result[1], shard)
    },

    async deadLetter(entry) {
      const fields = [
        'messageId',
        entry.messageId ?? '',
        'teamId',
        entry.teamId ?? '',
        'streamId',
        entry.streamId ?? '',
        'reason',
        entry.reason.slice(0, 1000),
        'attempts',
        String(entry.attempts ?? 0),
        'failedAt',
        new Date().toISOString(),
      ]
      await redis.call(
        'XADD',
        config.deadKey,
        'MAXLEN',
        '~',
        String(AGENT_MESSAGE_DEAD_STREAM_MAXLEN),
        '*',
        ...fields,
      )
    },

    async stats() {
      const shards: AgentMessageStreamShardStats[] = []
      for (let shard = 0; shard < config.shards; shard += 1) {
        const key = streamKey(shard)
        let length = 0
        try {
          length = Number(await redis.call('XLEN', key))
        } catch {
          length = 0
        }
        let pending = 0
        let consumers = 0
        let lag: number | null = null
        let lastDeliveredId: string | null = null
        try {
          const groups = (await redis.call('XINFO', 'GROUPS', key)) as unknown
          const record = groupRecordFromInfo(groups, config.group)
          if (record) {
            pending = Number(record.pending ?? 0)
            consumers = Number(record.consumers ?? 0)
            lastDeliveredId = record['last-delivered-id'] ?? null
            const lagRaw = record.lag
            lag =
              lagRaw !== undefined && lagRaw !== '' && Number.isFinite(Number(lagRaw))
                ? Number(lagRaw)
                : null
          }
        } catch {
          // 流或消费组不存在：按 0 计
        }
        shards.push({ shard, key, length, pending, consumers, lag, lastDeliveredId })
      }
      let deadLength = 0
      try {
        deadLength = Number(await redis.call('XLEN', config.deadKey))
      } catch {
        deadLength = 0
      }
      return { group: config.group, deadKey: config.deadKey, deadLength, shards }
    },
  }
}
