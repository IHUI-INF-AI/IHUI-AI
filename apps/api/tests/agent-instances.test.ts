// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { randomUUID } from 'node:crypto'
import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentInstance } from '@ihui/database'
import type {
  AgentHeartbeatRecord,
  AgentInstanceListFilter,
  AgentInstanceRepository,
} from '../src/db/agent-instance-queries.js'
import { normalizeHeartbeatRecords } from '../src/db/agent-instance-queries.js'

/**
 * AT6-P1-02（6 万席位专项）：agent_instances 席位心跳表
 * - 服务层：批量 upsert 校验、同批去重、检索游标、在线窗口、离线清扫、总览统计；
 * - 路由层：内部票闸门、动作分派、错误码映射。
 */

const { checkInternalServiceToken } = vi.hoisted(() => ({
  checkInternalServiceToken: vi.fn(),
}))

vi.mock('../src/plugins/internal-service-token.js', () => ({
  checkInternalServiceToken: (...args: unknown[]) => checkInternalServiceToken(...args),
}))

import {
  AGENT_HEARTBEAT_MAX_BATCH,
  AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
  AgentInstanceError,
  agentInstanceService,
  createAgentInstanceService,
} from '../src/services/agent-instance-service.js'
import { agentInstancesInternalRoutes } from '../src/routes/agent-instances-internal.js'

function makeFakeRepo() {
  const rows = new Map<string, AgentInstance>()
  const clock = { now: new Date('2026-12-31T00:00:00.000Z') }
  const repo: AgentInstanceRepository = {
    async upsertHeartbeats(beats: AgentHeartbeatRecord[]) {
      for (const beat of beats) {
        const prev = rows.get(beat.instanceKey)
        rows.set(beat.instanceKey, {
          id: prev?.id ?? randomUUID(),
          instanceKey: beat.instanceKey,
          agentId: beat.agentId,
          teamId: beat.teamId ?? null,
          parentKey: beat.parentKey ?? null,
          tier: beat.tier ?? 'seat',
          status: beat.status ?? 'online',
          capabilities: beat.capabilities ?? [],
          metadata: beat.metadata ?? {},
          heartbeatSeq: Math.max(prev?.heartbeatSeq ?? 0, beat.heartbeatSeq ?? 0),
          lastHeartbeatAt: clock.now,
          createdAt: prev?.createdAt ?? clock.now,
          updatedAt: clock.now,
        })
      }
      return beats.length
    },
    async listInstances(filter: AgentInstanceListFilter) {
      let list = [...rows.values()].sort((a, b) => a.instanceKey.localeCompare(b.instanceKey))
      const since = filter.onlineSince
      if (since) {
        list = list.filter(
          (r) => r.status === 'online' && r.lastHeartbeatAt.getTime() >= since.getTime(),
        )
      }
      if (filter.tier) list = list.filter((r) => r.tier === filter.tier)
      if (filter.parentKey) list = list.filter((r) => r.parentKey === filter.parentKey)
      if (filter.teamId) list = list.filter((r) => r.teamId === filter.teamId)
      if (filter.agentId) list = list.filter((r) => r.agentId === filter.agentId)
      const afterKey = filter.afterKey
      if (afterKey) list = list.filter((r) => r.instanceKey > afterKey)
      return filter.limit !== undefined ? list.slice(0, filter.limit) : list
    },
    async markStaleOffline(cutoff: Date) {
      let marked = 0
      for (const row of rows.values()) {
        if (row.status === 'online' && row.lastHeartbeatAt.getTime() < cutoff.getTime()) {
          row.status = 'offline'
          row.updatedAt = clock.now
          marked++
        }
      }
      return marked
    },
    async countInstances(options) {
      const since = options.onlineSince
      let list = [...rows.values()]
      if (since) {
        list = list.filter(
          (r) => r.status === 'online' && r.lastHeartbeatAt.getTime() >= since.getTime(),
        )
      }
      if (options.tier) list = list.filter((r) => r.tier === options.tier)
      if (options.parentKey) list = list.filter((r) => r.parentKey === options.parentKey)
      return list.length
    },
  }
  const service = createAgentInstanceService({ repo, now: () => clock.now })
  return { repo, rows, clock, service }
}

describe('AT6-P1-02 席位心跳服务', () => {
  it('单批 1,000 条心跳一次 upsert 全部落库（目标 1,000/s 的批量形态）', async () => {
    const { service, rows } = makeFakeRepo()
    const beats = Array.from({ length: AGENT_HEARTBEAT_MAX_BATCH }, (_, i) => ({
      instanceKey: `seat:01-001-${String(i).padStart(4, '0')}`,
      agentId: `agent-${i}`,
      tier: 'seat',
      parentKey: 'group:01-001',
      heartbeatSeq: i,
    }))
    const result = await service.heartbeat(beats)
    expect(result).toMatchObject({ applied: 1000, received: 1000, deduped: 1000 })
    expect(result.onlineWindowMs).toBe(AGENT_HEARTBEAT_ONLINE_WINDOW_MS)
    expect(rows.size).toBe(1000)
  })

  it('空批 / 超 1,000 条 → 400 HEARTBEAT_BATCH_INVALID', async () => {
    const { service } = makeFakeRepo()
    await expect(service.heartbeat([])).rejects.toMatchObject({
      statusCode: 400,
      code: 'HEARTBEAT_BATCH_INVALID',
    })
    await expect(service.heartbeat(undefined)).rejects.toMatchObject({
      statusCode: 400,
      code: 'HEARTBEAT_BATCH_INVALID',
    })
    const tooMany = Array.from({ length: AGENT_HEARTBEAT_MAX_BATCH + 1 }, (_, i) => ({
      instanceKey: `seat:${i}`,
      agentId: 'a',
    }))
    await expect(service.heartbeat(tooMany)).rejects.toMatchObject({
      statusCode: 400,
      code: 'HEARTBEAT_BATCH_INVALID',
    })
  })

  it('同批重复 instanceKey 以最后一条为准：去重不报错，序号/层级取最新', async () => {
    const { service, rows } = makeFakeRepo()
    const result = await service.heartbeat([
      { instanceKey: 'seat:dup', agentId: 'a', tier: 'seat', heartbeatSeq: 1 },
      { instanceKey: 'seat:dup', agentId: 'a', tier: 'group', heartbeatSeq: 9 },
    ])
    expect(result).toMatchObject({ applied: 1, received: 2, deduped: 1 })
    expect(rows.get('seat:dup')).toMatchObject({ tier: 'group', heartbeatSeq: 9 })
  })

  it('任一条不合法整批 400，并点名第几条、哪个字段，一行都不落库', async () => {
    const { service, rows } = makeFakeRepo()
    const good = { instanceKey: 'seat:ok', agentId: 'a' }
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ instanceKey: '', agentId: 'a' }, 'instanceKey'],
      [{ instanceKey: 'has space', agentId: 'a' }, 'instanceKey'],
      [{ instanceKey: 'seat:x', agentId: '' }, 'agentId'],
      [{ instanceKey: 'seat:x', agentId: 'a', tier: 'ceo' }, 'tier'],
      [{ instanceKey: 'seat:x', agentId: 'a', status: 'sleeping' }, 'status'],
      [{ instanceKey: 'seat:x', agentId: 'a', parentKey: 'seat:x' }, 'parentKey'],
      [{ instanceKey: 'seat:x', agentId: 'a', teamId: 'not-uuid' }, 'teamId'],
      [
        { instanceKey: 'seat:x', agentId: 'a', capabilities: Array.from({ length: 33 }, (_, i) => `c${i}`) },
        'capabilities',
      ],
      [{ instanceKey: 'seat:x', agentId: 'a', metadata: { blob: 'x'.repeat(5000) } }, 'metadata'],
      [{ instanceKey: 'seat:x', agentId: 'a', heartbeatSeq: -1 }, 'heartbeatSeq'],
      [{ instanceKey: 'seat:x', agentId: 'a', heartbeatSeq: 1.5 }, 'heartbeatSeq'],
    ]
    for (const [bad, field] of cases) {
      const error = await service.heartbeat([good, bad]).catch((e) => e)
      expect(error).toBeInstanceOf(AgentInstanceError)
      expect(error).toMatchObject({
        statusCode: 400,
        code: 'HEARTBEAT_ENTRY_INVALID',
        details: { index: 1, field },
      })
    }
    expect(rows.size).toBe(0)
  })

  it('list 按 instanceKey 游标翻页不重不漏；过滤条件（online/tier/parentKey）生效', async () => {
    const { service, clock } = makeFakeRepo()
    clock.now = new Date('2026-12-31T00:00:00.000Z')
    await service.heartbeat([
      { instanceKey: 'seat:a', agentId: 'ag-a', tier: 'seat', parentKey: 'group:1' },
      { instanceKey: 'seat:b', agentId: 'ag-b', tier: 'seat', parentKey: 'group:1' },
      { instanceKey: 'seat:c', agentId: 'ag-c', tier: 'seat', parentKey: 'group:2' },
      { instanceKey: 'seat:d', agentId: 'ag-d', tier: 'seat', parentKey: 'group:1' },
      { instanceKey: 'seat:e', agentId: 'ag-e', tier: 'group', parentKey: 'dept:1' },
    ])

    const seen: string[] = []
    let cursor: string | undefined
    let pages = 0
    for (;;) {
      const page = await service.list({ limit: 2, ...(cursor ? { cursor } : {}) })
      expect(page.items.length).toBeLessThanOrEqual(2)
      seen.push(...page.items.map((r) => r.instanceKey))
      pages++
      if (!page.nextCursor) break
      cursor = page.nextCursor
      if (pages > 10) throw new Error('席位分页没有收敛')
    }
    expect(pages).toBe(3)
    expect(seen).toEqual(['seat:a', 'seat:b', 'seat:c', 'seat:d', 'seat:e'])

    const underGroup1 = await service.list({ parentKey: 'group:1' })
    expect(underGroup1.items.map((r) => r.instanceKey)).toEqual(['seat:a', 'seat:b', 'seat:d'])

    const groups = await service.list({ tier: 'group' })
    expect(groups.items.map((r) => r.instanceKey)).toEqual(['seat:e'])
  })

  it('90s 在线窗口：窗口内的心跳算在线，过窗的掉线；可离线清扫并可统计', async () => {
    const { service, clock, rows } = makeFakeRepo()
    const t0 = new Date('2026-12-31T00:00:00.000Z')
    clock.now = t0
    await service.heartbeat([
      { instanceKey: 'seat:alive', agentId: 'a' },
      { instanceKey: 'seat:stale-1', agentId: 'b' },
      { instanceKey: 'seat:stale-2', agentId: 'c' },
    ])
    // 30 秒后 alive 又跳了一次，其余两个没再跳
    clock.now = new Date(t0.getTime() + 30_000)
    await service.heartbeat([{ instanceKey: 'seat:alive', agentId: 'a', heartbeatSeq: 1 }])
    // 再过 70 秒：距 t0 已 100s（超过 90s 窗口），距 alive 上次心跳 70s（仍在窗口内）
    clock.now = new Date(t0.getTime() + 100_000)

    const online = await service.list({ online: true })
    expect(online.items.map((r) => r.instanceKey)).toEqual(['seat:alive'])

    expect(await service.stats()).toMatchObject({ total: 3, online: 1 })

    const swept = await service.sweepOffline()
    expect(swept.markedOffline).toBe(2)
    expect(swept.cutoff).toBe(new Date(clock.now.getTime() - 90_000).toISOString())
    expect(rows.get('seat:stale-1')?.status).toBe('offline')
    expect(rows.get('seat:stale-2')?.status).toBe('offline')
    expect(rows.get('seat:alive')?.status).toBe('online')

    // 再扫一次不会重复计数
    expect((await service.sweepOffline()).markedOffline).toBe(0)
  })

  it('坏游标 → 400 INSTANCE_CURSOR_INVALID', async () => {
    const { service } = makeFakeRepo()
    await expect(service.list({ cursor: 'has space' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'INSTANCE_CURSOR_INVALID',
    })
  })
})

const SEAT_ROW: AgentInstance = {
  id: '11111111-1111-4111-8111-111111111111',
  instanceKey: 'seat:01-001-0001',
  agentId: 'agent-1',
  teamId: null,
  parentKey: 'group:01-001',
  tier: 'seat',
  status: 'online',
  capabilities: ['code'],
  metadata: {},
  heartbeatSeq: 7,
  lastHeartbeatAt: new Date('2026-12-31T00:00:00.000Z'),
  createdAt: new Date('2026-12-31T00:00:00.000Z'),
  updatedAt: new Date('2026-12-31T00:00:00.000Z'),
}

async function buildApp() {
  const app = Fastify()
  await app.register(agentInstancesInternalRoutes, { prefix: '/api/internal/agent-instances' })
  await app.ready()
  return app
}

describe('AT6-P1-02 席位心跳内部面路由', () => {
  beforeEach(() => {
    checkInternalServiceToken.mockImplementation(async () => true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    checkInternalServiceToken.mockReset()
  })

  it('无内部票拒绝（401），不触达服务层', async () => {
    checkInternalServiceToken.mockImplementationOnce(
      async (_request: unknown, reply: { status: (code: number) => { send: (body: unknown) => void } }) => {
        reply.status(401).send({ code: 401, message: '请先登录' })
        return false
      },
    )
    const heartbeat = vi.spyOn(agentInstanceService, 'heartbeat')
    const app = await buildApp()
    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'stats' },
    })
    expect(response.statusCode).toBe(401)
    expect(heartbeat).not.toHaveBeenCalled()
    expect(checkInternalServiceToken).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      scope: 'agent-instances',
    })
    await app.close()
  })

  it('heartbeat 批量上报透传给服务并原样回结果', async () => {
    const heartbeat = vi.spyOn(agentInstanceService, 'heartbeat').mockResolvedValue({
      applied: 2,
      received: 2,
      deduped: 2,
      onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
    })
    const app = await buildApp()
    const beats = [
      { instanceKey: 'seat:1', agentId: 'a' },
      { instanceKey: 'seat:2', agentId: 'b', tier: 'seat' },
    ]
    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'heartbeat', beats },
    })
    expect(response.statusCode).toBe(200)
    expect(heartbeat).toHaveBeenCalledWith(beats)
    expect(response.json().data.result).toMatchObject({ applied: 2, received: 2 })
    await app.close()
  })

  it('heartbeat 缺 beats → 400 HEARTBEAT_BATCH_INVALID', async () => {
    const app = await buildApp()
    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'heartbeat' },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json().errorCode).toBe('HEARTBEAT_BATCH_INVALID')
    await app.close()
  })

  it('list 透传过滤条件与游标，结果裁剪成操作面形状并带 nextCursor', async () => {
    const list = vi
      .spyOn(agentInstanceService, 'list')
      .mockResolvedValue({ items: [SEAT_ROW], nextCursor: 'seat:01-001-0001' })
    const app = await buildApp()
    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'list', online: true, tier: 'seat', limit: 2, cursor: 'seat:a' },
    })
    expect(response.statusCode).toBe(200)
    expect(list).toHaveBeenCalledWith({
      online: true,
      tier: 'seat',
      limit: 2,
      cursor: 'seat:a',
    })
    const result = response.json().data.result
    expect(result.nextCursor).toBe('seat:01-001-0001')
    expect(result.items[0]).toMatchObject({
      instanceKey: 'seat:01-001-0001',
      agentId: 'agent-1',
      tier: 'seat',
      status: 'online',
    })
    expect(result.items[0].metadata).toBeUndefined()
    await app.close()
  })

  it('stats / sweep_offline 动作分派', async () => {
    vi.spyOn(agentInstanceService, 'stats').mockResolvedValue({
      total: 60000,
      online: 59000,
      onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
    })
    vi.spyOn(agentInstanceService, 'sweepOffline').mockResolvedValue({
      markedOffline: 12,
      cutoff: '2026-12-31T00:00:00.000Z',
      onlineWindowMs: AGENT_HEARTBEAT_ONLINE_WINDOW_MS,
    })
    const app = await buildApp()
    const stats = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'stats' },
    })
    expect(stats.json().data.result).toMatchObject({ total: 60000, online: 59000 })
    const sweep = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'sweep_offline' },
    })
    expect(sweep.json().data.result).toMatchObject({ markedOffline: 12 })
    await app.close()
  })

  it('服务层 AgentInstanceError 映射成同状态码 + errorCode + details', async () => {
    vi.spyOn(agentInstanceService, 'heartbeat').mockRejectedValue(
      new AgentInstanceError(400, 'HEARTBEAT_ENTRY_INVALID', '第 1 条心跳的 tier 不合法', {
        index: 0,
        field: 'tier',
      }),
    )
    const app = await buildApp()
    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-instances/ops',
      payload: { action: 'heartbeat', beats: [{ instanceKey: 'seat:1', agentId: 'a', tier: 'seat' }] },
    })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      errorCode: 'HEARTBEAT_ENTRY_INVALID',
      details: { index: 0, field: 'tier' },
    })
    await app.close()
  })
})

describe('AT6-P3-03 心跳落库规范化（防并发批量 upsert 死锁）', () => {
  it('按 instanceKey 升序排列，同一 instanceKey 只保留最后一条', () => {
    const beats: AgentHeartbeatRecord[] = [
      { instanceKey: 'seat:c', agentId: 'a', heartbeatSeq: 1 },
      { instanceKey: 'seat:a', agentId: 'a', heartbeatSeq: 2 },
      { instanceKey: 'seat:c', agentId: 'a', heartbeatSeq: 9 },
      { instanceKey: 'seat:b', agentId: 'a', heartbeatSeq: 3 },
    ]
    const normalized = normalizeHeartbeatRecords(beats)
    expect(normalized.map((b) => b.instanceKey)).toEqual(['seat:a', 'seat:b', 'seat:c'])
    expect(normalized.find((b) => b.instanceKey === 'seat:c')?.heartbeatSeq).toBe(9)
    expect(normalizeHeartbeatRecords([])).toEqual([])
  })
})
