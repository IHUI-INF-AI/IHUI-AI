// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AT6-P2-03 分片 worker 池（hash(team_id) → 分片 → 池槽位）纯配置/归属测试。
 */
import { describe, expect, it } from 'vitest'
import {
  createAgentMessageWorkerPoolConfig,
  isShardOwnedByWorker,
  resolveAgentMessageWorkerPoolConfig,
  workerPoolSlotForTeam,
} from '../src/services/agent-message-worker-pool.js'
import { streamShardForTeam } from '../src/services/agent-message-stream.js'

const TEAM = '11111111-1111-4111-8111-111111111111'

describe('AT6-P2-03 分片 worker 池配置', () => {
  it('① 默认单槽位拥有全部分片；环境变量按 shard % poolSize === poolIndex 分配且并集全覆盖不重叠', () => {
    const single = resolveAgentMessageWorkerPoolConfig({} as NodeJS.ProcessEnv, 8)
    expect(single).toMatchObject({ poolSize: 1, poolIndex: 0, totalShards: 8 })
    expect(single.shards).toEqual([0, 1, 2, 3, 4, 5, 6, 7])

    const two0 = resolveAgentMessageWorkerPoolConfig(
      {
        AGENT_MESSAGE_WORKER_POOL_SIZE: '2',
        AGENT_MESSAGE_WORKER_POOL_INDEX: '0',
      } as NodeJS.ProcessEnv,
      4,
    )
    const two1 = resolveAgentMessageWorkerPoolConfig(
      {
        AGENT_MESSAGE_WORKER_POOL_SIZE: '2',
        AGENT_MESSAGE_WORKER_POOL_INDEX: '1',
      } as NodeJS.ProcessEnv,
      4,
    )
    expect(two0.shards).toEqual([0, 2])
    expect(two1.shards).toEqual([1, 3])
    expect([...two0.shards, ...two1.shards].sort((a, b) => a - b)).toEqual([0, 1, 2, 3])

    const union = new Set<number>()
    for (let index = 0; index < 4; index += 1) {
      const cfg = createAgentMessageWorkerPoolConfig(8, 4, index)
      expect(cfg.shards).toEqual([index, index + 4])
      for (const shard of cfg.shards) {
        expect(union.has(shard)).toBe(false)
        union.add(shard)
      }
    }
    expect([...union].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('② 非法配置安全回落：池大小夹到总分片数、非法槽位回落 0、总分片异常归一为 1', () => {
    const clamped = createAgentMessageWorkerPoolConfig(4, 999, 1)
    expect(clamped).toMatchObject({ poolSize: 4, poolIndex: 1 })
    expect(clamped.shards).toEqual([1])

    const badIndex = createAgentMessageWorkerPoolConfig(4, 2, 9)
    expect(badIndex).toMatchObject({ poolSize: 2, poolIndex: 0 })
    expect(badIndex.shards).toEqual([0, 2])

    const badStrings = createAgentMessageWorkerPoolConfig(4, 'abc', '-1')
    expect(badStrings).toMatchObject({ poolSize: 1, poolIndex: 0 })
    expect(badStrings.shards).toEqual([0, 1, 2, 3])

    expect(createAgentMessageWorkerPoolConfig(0, 2, 0)).toMatchObject({
      poolSize: 1,
      poolIndex: 0,
      totalShards: 1,
      shards: [0],
    })
  })

  it('③ 团队槽位稳定：workerPoolSlotForTeam = streamShardForTeam % poolSize，且分片归该槽位所有', () => {
    for (let i = 0; i < 20; i += 1) {
      const teamId = `${TEAM}-${i}`
      const shard = streamShardForTeam(teamId, 8)
      const slot = workerPoolSlotForTeam(teamId, 8, 4)
      expect(slot).toBe(shard % 4)
      expect(isShardOwnedByWorker(shard, 4, slot)).toBe(true)
      expect(isShardOwnedByWorker(shard, 4, (slot + 1) % 4)).toBe(false)
    }
    expect(isShardOwnedByWorker(-1, 2, 0)).toBe(false)
    expect(isShardOwnedByWorker(0, 2, 2)).toBe(false)
  })
})
