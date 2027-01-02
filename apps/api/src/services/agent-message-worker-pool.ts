// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { streamShardForTeam } from './agent-message-stream.js'

/**
 * AT6-P2-03 分片 worker 池：按 hash(team_id) 把团队固定映射到流分片，再把分片确定性地分给池内 worker。
 *
 * 分片归属规则：`shard % poolSize === poolIndex`（第 i 个 worker 拿 i, i+poolSize, …）。
 * - 同一团队的消息始终落同一条流分片（`streamShardForTeam`）；
 * - 同一分片只由一个槽位消费，槽位内多个进程/主机的部署由 Redis 消费组语义兜底；
 * - 池大小大于总分片数时自动收窄为总分片数，避免空槽位。
 */
export const AGENT_MESSAGE_WORKER_POOL_MAX_SIZE = 256

export interface AgentMessageWorkerPoolConfig {
  /** 池总槽位数（1..totalShards） */
  poolSize: number
  /** 当前 worker 槽位编号（0..poolSize-1） */
  poolIndex: number
  /** 全部分片数 */
  totalShards: number
  /** 当前槽位负责消费的分片号（升序、互不重叠、全池并集为 0..totalShards-1） */
  shards: number[]
}

function normalizeTotalShards(totalShards: number): number {
  if (!Number.isFinite(totalShards)) return 1
  return Math.max(1, Math.min(Math.trunc(totalShards), AGENT_MESSAGE_WORKER_POOL_MAX_SIZE))
}

function parsePoolSize(raw: unknown, totalShards: number): number {
  const value = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim())
  if (!Number.isInteger(value) || value < 1) return 1
  return Math.min(value, totalShards)
}

function parsePoolIndex(raw: unknown, poolSize: number): number {
  const value = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim())
  if (!Number.isInteger(value) || value < 0 || value >= poolSize) return 0
  return value
}

export function createAgentMessageWorkerPoolConfig(
  totalShards: number,
  poolSizeRaw?: unknown,
  poolIndexRaw?: unknown,
): AgentMessageWorkerPoolConfig {
  const total = normalizeTotalShards(totalShards)
  const poolSize = parsePoolSize(poolSizeRaw, total)
  const poolIndex = parsePoolIndex(poolIndexRaw, poolSize)
  const shards: number[] = []
  for (let shard = poolIndex; shard < total; shard += poolSize) shards.push(shard)
  return { poolSize, poolIndex, totalShards: total, shards }
}

/** 从环境变量解析当前 worker 的分片归属（AGENT_MESSAGE_WORKER_POOL_SIZE / _INDEX） */
export function resolveAgentMessageWorkerPoolConfig(
  env: NodeJS.ProcessEnv = process.env,
  totalShards: number,
): AgentMessageWorkerPoolConfig {
  return createAgentMessageWorkerPoolConfig(
    totalShards,
    env.AGENT_MESSAGE_WORKER_POOL_SIZE,
    env.AGENT_MESSAGE_WORKER_POOL_INDEX,
  )
}

/** 判断某分片是否归当前槽位消费 */
export function isShardOwnedByWorker(shard: number, poolSize: number, poolIndex: number): boolean {
  if (!Number.isInteger(shard) || shard < 0 || !Number.isInteger(poolSize) || poolSize < 1) {
    return false
  }
  if (!Number.isInteger(poolIndex) || poolIndex < 0 || poolIndex >= poolSize) return false
  return shard % poolSize === poolIndex
}

/** 团队所属 worker 池槽位（先 hash(team_id) 选分片，再按分片归属映射到槽位） */
export function workerPoolSlotForTeam(
  teamId: string,
  totalShards: number,
  poolSize: number,
): number {
  const total = normalizeTotalShards(totalShards)
  const size = parsePoolSize(poolSize, total)
  return streamShardForTeam(teamId, total) % size
}
