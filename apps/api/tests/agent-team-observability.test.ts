// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it, vi } from 'vitest'
import { createAgentTeamObservabilityService } from '../src/services/agent-team-observability-service.js'
import type { AgentMessageStreamStats } from '../src/services/agent-message-stream.js'

const NOW = new Date('2026-12-31T12:00:00.000Z')

function streamStats(overrides: Partial<AgentMessageStreamStats> = {}): AgentMessageStreamStats {
  return {
    group: 'ihui:agent-messages:workers',
    deadKey: 'ihui:agent-messages:dead',
    deadLength: 2,
    shards: [
      {
        shard: 0,
        key: 's0',
        length: 12,
        pending: 3,
        consumers: 1,
        lag: 4,
        lastDeliveredId: '1-0',
      },
      {
        shard: 1,
        key: 's1',
        length: 8,
        pending: 2,
        consumers: 2,
        lag: 1,
        lastDeliveredId: '2-0',
      },
      {
        shard: 2,
        key: 's2',
        length: 0,
        pending: 0,
        consumers: 0,
        lag: null,
        lastDeliveredId: null,
      },
    ],
    ...overrides,
  }
}

describe('createAgentTeamObservabilityService', () => {
  it('汇总在线席位、窗口吞吐、延迟分位、积压与死信，并把窗口截止时间传给仓储', async () => {
    const messageRepo = {
      countByStatus: vi.fn(async () => ({
        pending: 7,
        delivered: 120,
        failed: 2,
        dead: 1,
      })),
      recentWindowStats: vi.fn(async () => ({
        published: 60,
        delivered: 48,
        latencySamples: 46,
        p50Ms: 12.3456,
        p95Ms: 80,
        p99Ms: 180.5,
      })),
    }
    const instanceRepo = {
      countInstances: vi.fn().mockResolvedValueOnce(60).mockResolvedValueOnce(42),
    }
    const service = createAgentTeamObservabilityService({
      messageRepo,
      instanceRepo,
      now: () => NOW,
    })

    const snapshot = await service.snapshot({ windowSec: 60, streamStats: streamStats() })

    expect(messageRepo.recentWindowStats).toHaveBeenCalledWith(new Date(NOW.getTime() - 60_000))
    expect(instanceRepo.countInstances).toHaveBeenNthCalledWith(1, {})
    expect(instanceRepo.countInstances).toHaveBeenNthCalledWith(2, {
      onlineSince: new Date(NOW.getTime() - 90_000),
    })
    expect(snapshot).toEqual({
      generatedAt: NOW.toISOString(),
      windowSec: 60,
      seats: { online: 42, total: 60, onlineWindowMs: 90_000 },
      throughput: {
        published: 60,
        delivered: 48,
        publishedPerSec: 1,
        deliveredPerSec: 0.8,
      },
      latency: { p50Ms: 12.3456, p95Ms: 80, p99Ms: 180.5, samples: 46 },
      backlog: {
        pending: 7,
        failed: 2,
        total: 9,
        streamPending: 5,
        streamLag: 5,
      },
      dead: { messages: 1, streamEntries: 2 },
      streams: {
        shards: 3,
        activeShards: 2,
        consumers: 3,
        length: 20,
        group: 'ihui:agent-messages:workers',
      },
      messages: { pending: 7, delivered: 120, failed: 2, dead: 1 },
    })
  })

  it('没有流快照时仍返回完整快照，流指标全部按 0 计', async () => {
    const service = createAgentTeamObservabilityService({
      messageRepo: {
        countByStatus: vi.fn(async () => ({ pending: 0, delivered: 0, failed: 0, dead: 0 })),
        recentWindowStats: vi.fn(async () => ({
          published: 0,
          delivered: 0,
          latencySamples: 0,
          p50Ms: null,
          p95Ms: null,
          p99Ms: null,
        })),
      },
      instanceRepo: { countInstances: vi.fn(async () => 0) },
      now: () => NOW,
    })

    const snapshot = await service.snapshot()
    expect(snapshot.windowSec).toBe(60)
    expect(snapshot.streams).toEqual({
      shards: 0,
      activeShards: 0,
      consumers: 0,
      length: 0,
      group: '',
    })
    expect(snapshot.backlog).toMatchObject({ streamPending: 0, streamLag: 0 })
    expect(snapshot.dead).toEqual({ messages: 0, streamEntries: 0 })
  })

  it('窗口秒数越界或非法时夹到 1..3600 或回落 60', async () => {
    const repo = {
      countByStatus: vi.fn(async () => ({ pending: 0, delivered: 0, failed: 0, dead: 0 })),
      recentWindowStats: vi.fn(async () => ({
        published: 10,
        delivered: 10,
        latencySamples: 10,
        p50Ms: 1,
        p95Ms: 2,
        p99Ms: 3,
      })),
      instanceRepo: { countInstances: vi.fn(async () => 0) },
      now: () => NOW,
    }
    const service = createAgentTeamObservabilityService({
      messageRepo: repo,
      instanceRepo: { countInstances: vi.fn(async () => 0) },
      now: () => NOW,
    })

    const tooBig = await service.snapshot({ windowSec: 99_999 })
    expect(tooBig.windowSec).toBe(3600)
    expect(repo.recentWindowStats).toHaveBeenCalledWith(new Date(NOW.getTime() - 3_600_000))

    const tooSmall = await service.snapshot({ windowSec: -5 })
    expect(tooSmall.windowSec).toBe(1)

    const nan = await service.snapshot({ windowSec: 'abc' })
    expect(nan.windowSec).toBe(60)
  })
})
