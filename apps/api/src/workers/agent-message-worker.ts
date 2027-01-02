// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​​‌​‍‌‍​⁠

import { randomUUID } from 'node:crypto'
import { hostname } from 'node:os'
import type { FastifyInstance } from 'fastify'
import type { Redis } from 'ioredis'
import { postgresAgentMessageRepository } from '../db/agent-message-queries.js'
import { createRedisClient } from '../plugins/redis.js'
import { createAgentMessageFabricRuntime } from '../services/agent-message-fabric-runtime.js'
import {
  createAgentMessageStream,
  resolveAgentMessageStreamConfig,
  streamShardForTeam,
  type AgentMessageStreamConfig,
} from '../services/agent-message-stream.js'
import {
  createAgentMessageWorkerPoolConfig,
  resolveAgentMessageWorkerPoolConfig,
} from '../services/agent-message-worker-pool.js'

/** 按天分区滚动维护间隔：每 6 小时把未来 2 天的日分区补齐（幂等） */
const PARTITION_ENSURE_EVERY_MS = 6 * 60 * 60 * 1000

/**
 * AT6-P2-02/P2-03 消息传输层消费组 worker（分片池）。
 *
 * 每个 worker 进程：
 * - 只消费分给自己的流分片（`shard % poolSize === poolIndex`），同一团队的消息固定由对应槽位处理；
 * - 为每条分片流建立一个独立阻塞连接（XREADGROUP BLOCK 会占住连接，不能复用主 Redis 客户端）；
 * - 同一消费组内多进程共存兜底（槽位内可水平扩副本，Redis 自动分担 + XAUTOCLAIM 认领）；
 * - 周期用 XAUTOCLAIM 重新认领空闲过久的待确认条目（至少一次重试）；
 * - 周期只回收自己槽位负责团队的 PG pending/failed 消息（Redis 丢数据自愈）。
 */
export interface AgentMessageWorkerOptions {
  config?: AgentMessageStreamConfig
  consumerName?: string
  /** 分片池总槽位数（缺省读 AGENT_MESSAGE_WORKER_POOL_SIZE，默认 1） */
  poolSize?: number
  /** 当前槽位编号（缺省读 AGENT_MESSAGE_WORKER_POOL_INDEX，默认 0） */
  poolIndex?: number
  blockMs?: number
  batchSize?: number
  claimIdleMs?: number
  claimEveryMs?: number
  requeueEveryMs?: number
  requeueAfterMs?: number
  requeueLimit?: number
  maxAttempts?: number
}

export interface AgentMessageWorkerHandle {
  readonly consumerName: string
  /** 总分片数（全部槽位合计） */
  readonly shards: number
  /** 当前 worker 槽位负责的分片号 */
  readonly ownedShards: number[]
  readonly poolSize: number
  readonly poolIndex: number
  /** 进程是否仍在正常消费（停机关停时变 false，供 worker /health 检查） */
  isRunning(): boolean
  stop(): Promise<void>
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    timer.unref?.()
  })
}

export function startAgentMessageWorker(
  server: FastifyInstance,
  options: AgentMessageWorkerOptions = {},
): AgentMessageWorkerHandle | null {
  if (process.env.AGENT_MESSAGE_FABRIC_WORKER === 'false') return null

  const config = options.config ?? resolveAgentMessageStreamConfig()
  const shards = config.shards
  const envPool = resolveAgentMessageWorkerPoolConfig(process.env, shards)
  const pool =
    options.poolSize !== undefined || options.poolIndex !== undefined
      ? createAgentMessageWorkerPoolConfig(
          shards,
          options.poolSize ?? envPool.poolSize,
          options.poolIndex ?? envPool.poolIndex,
        )
      : envPool
  const ownedShards = pool.shards
  const ownedShardSet = new Set(ownedShards)
  const consumerName =
    options.consumerName ??
    `agent-msg-${hostname()}-${process.pid}-p${pool.poolIndex}of${pool.poolSize}-${randomUUID().slice(0, 8)}`
  const blockMs = Math.max(50, options.blockMs ?? 1000)
  const batchSize = Math.max(1, options.batchSize ?? 100)
  const claimIdleMs = Math.max(1000, options.claimIdleMs ?? 30_000)
  const claimEveryMs = Math.max(1000, options.claimEveryMs ?? 15_000)
  const requeueEveryMs = Math.max(1000, options.requeueEveryMs ?? 15_000)
  const requeueAfterMs = Math.max(0, options.requeueAfterMs ?? 30_000)
  const requeueLimit = Math.max(1, options.requeueLimit ?? 1000)

  const runtime = createAgentMessageFabricRuntime(server.redis, {
    config,
    log: server.log,
    ...(options.maxAttempts !== undefined ? { maxAttempts: options.maxAttempts } : {}),
  })

  let stopped = false
  const clients: Redis[] = []
  const loops: Promise<void>[] = []

  // 只为自己负责的分片建消费组（全池所有槽位启动后并集覆盖全部分片）
  for (const shard of ownedShards) {
    void runtime.stream.ensureGroupForShard(shard).catch((err: unknown) => {
      server.log.warn(
        { err: err instanceof Error ? err.message : String(err), shard },
        'agent-message stream ensure group failed; loop will retry on NOGROUP',
      )
    })
  }

  async function runShard(shard: number): Promise<void> {
    const shardClient = createRedisClient((err) => {
      if (!stopped) server.log.warn({ err }, 'agent-message shard redis client error')
    })
    clients.push(shardClient)
    const shardStream = createAgentMessageStream(shardClient, config)
    let lastClaimAt = Date.now()
    while (!stopped) {
      try {
        const entries = await shardStream.readGroup(shard, consumerName, {
          count: batchSize,
          blockMs,
        })
        if (entries.length > 0) {
          const outcome = await runtime.fabric.deliverEntries(entries)
          if (outcome.ackStreamIds.length > 0) {
            await shardStream.ack(shard, outcome.ackStreamIds)
          }
        }
        if (Date.now() - lastClaimAt >= claimEveryMs) {
          lastClaimAt = Date.now()
          const stale = await shardStream.claimStale(shard, consumerName, {
            minIdleMs: claimIdleMs,
            count: batchSize,
          })
          if (stale.length > 0) {
            const outcome = await runtime.fabric.deliverEntries(stale)
            if (outcome.ackStreamIds.length > 0) {
              await shardStream.ack(shard, outcome.ackStreamIds)
            }
          }
        }
      } catch (err) {
        if (stopped) break
        const message = err instanceof Error ? err.message : String(err)
        if (message.includes('NOGROUP')) {
          try {
            await shardStream.ensureGroupForShard(shard)
          } catch (groupErr) {
            server.log.warn(
              { err: groupErr instanceof Error ? groupErr.message : String(groupErr), shard },
              'agent-message group create failed',
            )
          }
        } else {
          server.log.warn({ err: message, shard }, 'agent-message worker loop error')
        }
        await sleep(1000)
      }
    }
  }

  for (const shard of ownedShards) {
    loops.push(runShard(shard))
  }

  let sweeping = false
  const sweepTimer = setInterval(() => {
    if (stopped || sweeping) return
    sweeping = true
    void runtime.fabric
      .recoverPending({
        olderThanMs: requeueAfterMs,
        limit: requeueLimit,
        shardFilter: (teamId) => ownedShardSet.has(streamShardForTeam(teamId, shards)),
        scanLimit: Math.min(requeueLimit * pool.poolSize, 5000),
      })
      .then((count) => {
        if (count > 0) server.log.info({ count }, 'agent-message pending rows re-enqueued')
      })
      .catch((err: unknown) => {
        server.log.warn(
          { err: err instanceof Error ? err.message : String(err) },
          'agent-message recovery sweep failed',
        )
      })
      .finally(() => {
        sweeping = false
      })
  }, requeueEveryMs)
  sweepTimer.unref?.()

  // 滚动补齐未来 2 天的日分区（启动即做一次 + 每 6 小时一次，幂等；避免新日期落默认分区）
  const ensurePartitions = () => {
    void postgresAgentMessageRepository
      .ensurePartitions(2, 0)
      .then((count) => {
        if (count > 0) server.log.info({ count }, 'agent-message partitions ensured')
      })
      .catch((err: unknown) => {
        server.log.warn(
          { err: err instanceof Error ? err.message : String(err) },
          'agent-message partition ensure failed',
        )
      })
  }
  ensurePartitions()
  const partitionTimer = setInterval(ensurePartitions, PARTITION_ENSURE_EVERY_MS)
  partitionTimer.unref?.()

  server.log.info(
    {
      shards,
      ownedShards,
      poolSize: pool.poolSize,
      poolIndex: pool.poolIndex,
      consumer: consumerName,
      group: config.group,
      prefix: config.prefix,
    },
    'agent-message fabric worker started',
  )

  return {
    consumerName,
    shards,
    ownedShards,
    poolSize: pool.poolSize,
    poolIndex: pool.poolIndex,
    isRunning: () => !stopped,
    async stop() {
      if (stopped) return
      stopped = true
      clearInterval(sweepTimer)
      clearInterval(partitionTimer)
      for (const client of clients) {
        try {
          client.disconnect()
        } catch {
          /* ignore */
        }
      }
      await Promise.allSettled(loops)
    },
  }
}
