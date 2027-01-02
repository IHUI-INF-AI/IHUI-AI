// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AT6-P2-02 Agent 消息传输层（agent_messages 分区真相源 + Redis Streams 消费组）单元测试。
 *
 * 用内存仓储 + 假流替身验证协议语义（不依赖真 PG/Redis，真库真流验证见验收脚本）：
 * - 发布：pending 落库 + 入队唤醒；幂等重放返回 duplicated 且不再入队；hopDepth >3 拒绝；
 * - Redis 唤醒失败不影响受理（PG 真相源 + 回收扫描兜底）；
 * - 投递：消费组条目 → 写收件箱（沿用预生成 id/createdAt）→ 标 delivered → ACK；
 *   已投递/已死信条目跳过；查无此消息转死信并 ACK；
 * - 失败：递增 attempts 标 failed 留待重领，达到上限标 dead + 写死信流 + ACK；
 * - 回收：只重排早于阈值且 pending/failed 的消息；
 * - 分片：hash(team_id) 稳定落片，配置解析带上下限。
 */

import { describe, expect, it } from 'vitest'
import type {
  AgentMessage,
  AgentMessageStatus,
  AgentTeamInboxEntry,
  AgentTeamInboxPayload,
} from '@ihui/database'
import type {
  AgentMessageRef,
  AgentMessageRepository,
  InsertAgentMessageInput,
} from '../src/db/agent-message-queries.js'
import type { AgentTeamRepository } from '../src/db/agent-team-queries.js'
import {
  AGENT_MESSAGE_MAX_HOP_DEPTH,
  createAgentMessageFabricService,
} from '../src/services/agent-message-fabric-service.js'
import {
  resolveAgentMessageStreamConfig,
  streamShardForTeam,
  type AgentMessageStream,
  type AgentMessageStreamEntry,
} from '../src/services/agent-message-stream.js'

const TEAM = '11111111-1111-4111-8111-111111111111'

function createFakeMessageRepo(initial: AgentMessage[] = []) {
  const rows = new Map<string, AgentMessage>()
  for (const row of initial) rows.set(row.id, { ...row })
  const calls = { insert: 0, delivered: 0, failed: 0, retryable: 0, retryableLimit: 0 }

  const repo: AgentMessageRepository = {
    async insertBatch(inputs: InsertAgentMessageInput[]) {
      calls.insert += 1
      const inserted: AgentMessage[] = []
      for (const input of inputs) {
        if (rows.has(input.id)) continue
        const row: AgentMessage = {
          id: input.id,
          teamId: input.teamId,
          fromMemberKind: input.fromMemberKind,
          fromMemberId: input.fromMemberId,
          toMemberKind: input.toMemberKind,
          toMemberId: input.toMemberId,
          topic: input.topic,
          kind: input.kind,
          payload: input.payload,
          status: 'pending',
          idempotencyKey: input.idempotencyKey,
          attempts: 0,
          hopDepth: input.hopDepth,
          lastError: null,
          createdAt: input.createdAt,
          deliveredAt: null,
        }
        rows.set(row.id, row)
        inserted.push(row)
      }
      return inserted
    },
    async findByKeys(teamId, keys) {
      const wanted = new Set(keys)
      return [...rows.values()].filter(
        (row) => row.teamId === teamId && wanted.has(row.idempotencyKey),
      )
    },
    async findByIds(ids, window) {
      const wanted = new Set(ids)
      return [...rows.values()].filter((row) => {
        if (!wanted.has(row.id)) return false
        if (!window) return true
        const t = row.createdAt.getTime()
        return t >= window.from.getTime() && t <= window.to.getTime()
      })
    },
    async markDelivered(refs: AgentMessageRef[], at) {
      calls.delivered += 1
      let count = 0
      for (const ref of refs) {
        const row = rows.get(ref.id)
        if (!row) continue
        row.status = 'delivered'
        row.deliveredAt = at
        row.attempts += 1
        count += 1
      }
      return count
    },
    async markFailed(ref, error, maxAttempts) {
      calls.failed += 1
      const row = rows.get(ref.id)
      if (!row) return { attempts: 0, dead: false }
      row.attempts += 1
      row.lastError = error
      row.status = row.attempts >= maxAttempts ? 'dead' : 'failed'
      return { attempts: row.attempts, dead: row.status === 'dead' }
    },
    async findRetryable(olderThan, limit) {
      calls.retryable += 1
      calls.retryableLimit = limit
      return [...rows.values()]
        .filter(
          (row) =>
            (row.status === 'pending' || row.status === 'failed') &&
            row.createdAt.getTime() < olderThan.getTime(),
        )
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(0, limit)
    },
    async countByStatus() {
      const totals: Record<AgentMessageStatus, number> = {
        pending: 0,
        delivered: 0,
        failed: 0,
        dead: 0,
      }
      for (const row of rows.values()) totals[row.status] += 1
      return totals
    },
    async recentWindowStats() {
      return {
        published: 0,
        delivered: 0,
        latencySamples: 0,
        p50Ms: null,
        p95Ms: null,
        p99Ms: null,
      }
    },
    async countPendingByRecipient(teamId) {
      const pending = new Map<string, number>()
      for (const row of rows.values()) {
        if (row.teamId !== teamId) continue
        if (row.status !== 'pending' && row.status !== 'failed') continue
        const key = `${row.toMemberKind}:${row.toMemberId}`
        pending.set(key, (pending.get(key) ?? 0) + 1)
      }
      return pending
    },
    async ensurePartitions() {
      return 0
    },
    async prunePartitions() {
      return 0
    },
  }
  return { repo, rows, calls }
}

function createFakeInboxRepo() {
  const inbox = new Map<string, AgentTeamInboxEntry>()
  const calls = { find: 0, batch: 0 }
  let failNextInsert: Error | null = null
  const repo = {
    async findInboxByKey(teamId: string, idempotencyKey: string) {
      calls.find += 1
      for (const entry of inbox.values()) {
        if (entry.teamId === teamId && entry.idempotencyKey === idempotencyKey) return entry
      }
      return null
    },
    async insertInboxBatch(
      inputs: Array<{
        id?: string
        createdAt?: Date
        teamId: string
        fromMemberKind: 'agent' | 'human'
        fromMemberId: string
        toMemberKind: 'agent' | 'human'
        toMemberId: string
        kind: 'message' | 'handoff' | 'system'
        idempotencyKey: string
        payload: AgentTeamInboxPayload
      }>,
    ) {
      calls.batch += 1
      if (failNextInsert) {
        const err = failNextInsert
        failNextInsert = null
        throw err
      }
      return inputs.map((input) => {
        const existing = [...inbox.values()].find(
          (entry) => entry.teamId === input.teamId && entry.idempotencyKey === input.idempotencyKey,
        )
        if (existing) return { entry: existing, duplicated: true }
        const entry: AgentTeamInboxEntry = {
          id: input.id ?? `generated-${input.idempotencyKey}`,
          teamId: input.teamId,
          fromMemberKind: input.fromMemberKind,
          fromMemberId: input.fromMemberId,
          toMemberKind: input.toMemberKind,
          toMemberId: input.toMemberId,
          kind: input.kind,
          idempotencyKey: input.idempotencyKey,
          payload: input.payload,
          readAt: null,
          createdAt: input.createdAt ?? new Date(),
        }
        inbox.set(entry.id, entry)
        return { entry, duplicated: false }
      })
    },
  }
  return {
    repo: repo as unknown as AgentTeamRepository,
    inbox,
    calls,
    failNext: (err: Error) => {
      failNextInsert = err
    },
  }
}

function createFakeStream() {
  const enqueued: Array<{ id: string; teamId: string; createdAt: Date }> = []
  const dead: Array<Record<string, unknown>> = []
  let failEnqueue: Error | null = null
  const config = resolveAgentMessageStreamConfig({
    AGENT_MESSAGE_STREAM_PREFIX: 'test:agent-msg',
    AGENT_MESSAGE_STREAM_SHARDS: '4',
  } as NodeJS.ProcessEnv)
  const stream: AgentMessageStream = {
    config,
    streamKey: (shard) => `test:agent-msg:s${shard}`,
    async ensureGroups() {},
    async ensureGroupForShard() {},
    async enqueue(messages) {
      if (failEnqueue) {
        const err = failEnqueue
        failEnqueue = null
        throw err
      }
      enqueued.push(...messages)
      return messages.length
    },
    async readGroup() {
      return []
    },
    async ack() {
      return 0
    },
    async claimStale() {
      return []
    },
    async deadLetter(entry) {
      dead.push(entry)
    },
    async stats() {
      return { group: config.group, deadKey: config.deadKey, deadLength: dead.length, shards: [] }
    },
  }
  return {
    stream,
    enqueued,
    dead,
    failNextEnqueue: (err: Error) => {
      failEnqueue = err
    },
  }
}

function messageRow(overrides: Partial<AgentMessage> = {}): AgentMessage {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    teamId: TEAM,
    fromMemberKind: 'human',
    fromMemberId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    toMemberKind: 'agent',
    toMemberId: 'agent-c',
    topic: '',
    kind: 'message',
    payload: { text: 'hello' },
    status: 'pending',
    idempotencyKey: 'idem-1',
    attempts: 0,
    hopDepth: 0,
    lastError: null,
    createdAt: new Date('2026-12-31T12:00:00.000Z'),
    deliveredAt: null,
    ...overrides,
  } as AgentMessage
}

function streamEntry(row: AgentMessage, streamId = '1-0'): AgentMessageStreamEntry {
  return {
    streamId,
    shard: 0,
    messageId: row.id,
    teamId: row.teamId,
    createdAt: row.createdAt,
    raw: { id: row.id, teamId: row.teamId, createdAt: row.createdAt.toISOString() },
  }
}

describe('AT6-P2-02 消息分片与配置', () => {
  it('① hash(team_id) 稳定落片且在范围内；环境变量分片数有上下限、前缀派生消费组与死信键', () => {
    const a = streamShardForTeam(TEAM, 8)
    expect(a).toBe(streamShardForTeam(TEAM, 8))
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThan(8)
    expect(streamShardForTeam(TEAM, 1)).toBe(0)

    const config = resolveAgentMessageStreamConfig({
      AGENT_MESSAGE_STREAM_PREFIX: 'custom:msg',
      AGENT_MESSAGE_STREAM_SHARDS: '9999',
      AGENT_MESSAGE_STREAM_MAXLEN: '0',
    } as NodeJS.ProcessEnv)
    expect(config.shards).toBe(256)
    expect(config.prefix).toBe('custom:msg')
    expect(config.group).toBe('custom:msg:workers')
    expect(config.deadKey).toBe('custom:msg:dead')
    expect(config.maxLen).toBe(0)
  })
})

describe('AT6-P2-02 发布（PG 真相源 + Streams 唤醒）', () => {
  it('② 发布 2 条：落 pending 分区消息并逐条唤醒；重放同幂等键返回 duplicated 且不再入队', async () => {
    const fakeRepo = createFakeMessageRepo()
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
    })
    const input = {
      teamId: TEAM,
      fromMemberKind: 'human' as const,
      fromMemberId: 'user-1',
      toMemberKind: 'agent' as const,
      toMemberId: 'agent-c',
      kind: 'message' as const,
      idempotencyKey: 'pub-1',
      payload: { text: '一' },
      topic: 'team:alpha',
      hopDepth: 1,
    }
    const first = await fabric.publishInboxBatch([
      input,
      { ...input, toMemberId: 'agent-d', idempotencyKey: 'pub-2', payload: { text: '二' } },
    ])
    expect(first.map((item) => item.duplicated)).toEqual([false, false])
    expect(first[0]!.entry.id).toBeTruthy()
    expect(first[0]!.entry.createdAt).toBeInstanceOf(Date)
    expect(fakeRepo.rows.size).toBe(2)
    const stored = [...fakeRepo.rows.values()].find((row) => row.idempotencyKey === 'pub-1')!
    expect(stored).toMatchObject({ status: 'pending', topic: 'team:alpha', hopDepth: 1 })
    expect(fakeStream.enqueued).toHaveLength(2)
    expect(fakeStream.enqueued.map((e) => e.id)).toContain(first[0]!.entry.id)

    const replay = await fabric.publishInboxBatch([input])
    expect(replay[0]!.duplicated).toBe(true)
    expect(replay[0]!.entry.id).toBe(first[0]!.entry.id)
    expect(fakeRepo.rows.size).toBe(2)
    expect(fakeStream.enqueued).toHaveLength(2)
  })

  it('③ hopDepth 超过 3 或跨团队混批 → 400，零写入零入队', async () => {
    const fakeRepo = createFakeMessageRepo()
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
    })
    const base = {
      teamId: TEAM,
      fromMemberKind: 'human' as const,
      fromMemberId: 'user-1',
      toMemberKind: 'agent' as const,
      toMemberId: 'agent-c',
      kind: 'message' as const,
      idempotencyKey: 'hop-1',
      payload: { text: 'x' },
    }
    const tooDeep = await fabric
      .publishInboxBatch([{ ...base, hopDepth: AGENT_MESSAGE_MAX_HOP_DEPTH + 1 }])
      .catch((e) => e)
    expect(tooDeep).toMatchObject({ statusCode: 400, code: 'MESSAGE_HOP_DEPTH_EXCEEDED' })
    const mixed = await fabric
      .publishInboxBatch([base, { ...base, teamId: '33333333-3333-4333-8333-333333333333' }])
      .catch((e) => e)
    expect(mixed).toMatchObject({ statusCode: 400, code: 'TEAM_ACTION_INVALID' })
    expect(fakeRepo.rows.size).toBe(0)
    expect(fakeStream.enqueued).toHaveLength(0)
  })

  it('④ Redis 唤醒失败不影响受理：消息仍以 pending 落 PG，回收扫描可重新入队', async () => {
    const fakeRepo = createFakeMessageRepo()
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    fakeStream.failNextEnqueue(new Error('redis down'))
    const warnings: string[] = []
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
      log: { warn: (_payload, msg) => warnings.push(msg) },
    })
    const result = await fabric.publishInboxBatch([
      {
        teamId: TEAM,
        fromMemberKind: 'human',
        fromMemberId: 'user-1',
        toMemberKind: 'agent',
        toMemberId: 'agent-c',
        kind: 'message',
        idempotencyKey: 'pub-redis-down',
        payload: { text: '仍然受理' },
      },
    ])
    expect(result[0]!.duplicated).toBe(false)
    expect(fakeRepo.rows.size).toBe(1)
    expect(warnings.join('|')).toContain('enqueue failed')

    // 让 created_at 早于回收阈值（strictly older），再触发回收扫描
    await new Promise((resolve) => setTimeout(resolve, 5))
    const recovered = await fabric.recoverPending({ olderThanMs: 0, limit: 100 })
    expect(recovered).toBe(1)
    expect(fakeStream.enqueued).toHaveLength(1)
  })
})

describe('AT6-P2-02 消费投递（写回收件箱 + 状态机 + 死信）', () => {
  it('⑤ 投递一条 pending 消息：按预生成 id/createdAt 写回收件箱、标 delivered、返回 ACK；重复条目跳过', async () => {
    const row = messageRow()
    const fakeRepo = createFakeMessageRepo([row])
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
    })
    const outcome = await fabric.deliverEntries([streamEntry(row)])
    expect(outcome).toMatchObject({ delivered: 1, failed: 0, dead: 0 })
    expect(outcome.ackStreamIds).toEqual(['1-0'])
    expect(fakeRepo.rows.get(row.id)).toMatchObject({ status: 'delivered', attempts: 1 })
    const entry = fakeInbox.inbox.get(row.id)!
    expect(entry).toMatchObject({
      id: row.id,
      createdAt: row.createdAt,
      teamId: TEAM,
      idempotencyKey: 'idem-1',
      payload: { text: 'hello' },
    })

    // 同一条流条目再投一次（如回收扫描重复入队）：已 delivered → 不再写收件箱，仅 ACK
    const before = fakeInbox.calls.batch
    const again = await fabric.deliverEntries([streamEntry(row, '2-0')])
    expect(again).toMatchObject({ delivered: 0, dead: 0 })
    expect(again.ackStreamIds).toEqual(['2-0'])
    expect(fakeInbox.calls.batch).toBe(before)
  })

  it('⑥ 流里查无此消息（伪造/脏条目）→ 写死信并 ACK，不拖住消费组', async () => {
    const fakeRepo = createFakeMessageRepo()
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
    })
    const outcome = await fabric.deliverEntries([
      {
        streamId: '9-0',
        shard: 0,
        messageId: '44444444-4444-4444-8444-444444444444',
        teamId: TEAM,
        createdAt: new Date(),
        raw: {},
      },
    ])
    expect(outcome).toMatchObject({ delivered: 0, dead: 1 })
    expect(outcome.ackStreamIds).toEqual(['9-0'])
    expect(fakeStream.dead[0]).toMatchObject({ reason: 'message_not_found' })
  })

  it('⑦ 投递失败：第一次标 failed 不 ACK 留待重领；达到上限标 dead + 写死信 + ACK', async () => {
    const row = messageRow()
    const fakeRepo = createFakeMessageRepo([row])
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
      maxAttempts: 2,
    })

    fakeInbox.failNext(new Error('inbox write failed'))
    const first = await fabric.deliverEntries([streamEntry(row, '10-0')])
    expect(first).toMatchObject({ delivered: 0, failed: 1, dead: 0 })
    expect(first.ackStreamIds).toEqual([])
    expect(fakeRepo.rows.get(row.id)).toMatchObject({ status: 'failed', attempts: 1 })

    fakeInbox.failNext(new Error('still failing'))
    const second = await fabric.deliverEntries([streamEntry(row, '10-0')])
    expect(second).toMatchObject({ delivered: 0, failed: 0, dead: 1 })
    expect(second.ackStreamIds).toEqual(['10-0'])
    expect(fakeRepo.rows.get(row.id)).toMatchObject({ status: 'dead', attempts: 2 })
    expect(fakeStream.dead[0]).toMatchObject({
      messageId: row.id,
      attempts: 2,
      reason: 'still failing',
    })
  })
})

describe('AT6-P2-02 回收扫描', () => {
  it('⑧ 只重排早于阈值且 pending/failed 的消息：新的 pending 与已投递消息跳过，limit 生效', async () => {
    const now = Date.now()
    const oldPending = messageRow({
      id: '55555555-5555-4555-8555-555555555551',
      idempotencyKey: 'old-pending',
      status: 'pending',
      createdAt: new Date(now - 60_000),
    })
    const oldFailed = messageRow({
      id: '55555555-5555-4555-8555-555555555552',
      idempotencyKey: 'old-failed',
      status: 'failed',
      attempts: 1,
      createdAt: new Date(now - 50_000),
    })
    const freshPending = messageRow({
      id: '55555555-5555-4555-8555-555555555553',
      idempotencyKey: 'fresh-pending',
      status: 'pending',
      createdAt: new Date(now - 5_000),
    })
    const delivered = messageRow({
      id: '55555555-5555-4555-8555-555555555554',
      idempotencyKey: 'delivered',
      status: 'delivered',
      createdAt: new Date(now - 90_000),
    })
    const fakeRepo = createFakeMessageRepo([oldPending, oldFailed, freshPending, delivered])
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
    })
    const count = await fabric.recoverPending({ olderThanMs: 30_000, limit: 10 })
    expect(count).toBe(2)
    expect(fakeStream.enqueued.map((e) => e.id).sort()).toEqual(
      [oldPending.id, oldFailed.id].sort(),
    )
    expect(fakeRepo.calls.retryable).toBe(1)

    const stats = await fabric.stats()
    expect(stats.messages).toMatchObject({ pending: 2, failed: 1, delivered: 1, dead: 0 })
    expect(stats.config.maxHopDepth).toBe(3)
  })

  it('⑨ 分片池回收只重排归本槽位的团队消息：scanLimit 放大取候选、limit 截断、跨片团队不重复入队', async () => {
    const now = Date.now()
    const targetShard = streamShardForTeam(TEAM, 4)
    let otherTeam = 'team-other-0'
    for (let i = 1; streamShardForTeam(otherTeam, 4) === targetShard; i += 1) {
      otherTeam = `team-other-${i}`
    }
    const own1 = messageRow({
      id: '66666666-6666-4666-8666-666666666661',
      idempotencyKey: 'own-1',
      createdAt: new Date(now - 90_000),
    })
    const own2 = messageRow({
      id: '66666666-6666-4666-8666-666666666662',
      idempotencyKey: 'own-2',
      createdAt: new Date(now - 80_000),
    })
    const other = messageRow({
      id: '66666666-6666-4666-8666-666666666663',
      idempotencyKey: 'other-1',
      teamId: otherTeam,
      createdAt: new Date(now - 100_000),
    })
    const fakeRepo = createFakeMessageRepo([own1, own2, other])
    const fakeInbox = createFakeInboxRepo()
    const fakeStream = createFakeStream()
    const fabric = createAgentMessageFabricService({
      repo: fakeRepo.repo,
      inboxRepo: fakeInbox.repo,
      stream: fakeStream.stream,
    })
    const count = await fabric.recoverPending({
      olderThanMs: 30_000,
      limit: 1,
      scanLimit: 5,
      shardFilter: (teamId) => streamShardForTeam(teamId, 4) === targetShard,
    })
    expect(count).toBe(1)
    expect(fakeRepo.calls.retryableLimit).toBe(5)
    expect(fakeStream.enqueued.map((e) => e.id)).toEqual([own1.id])

    // 无归属过滤时按原 limit 取最早的跨片消息（保持旧行为）
    const all = await fabric.recoverPending({ olderThanMs: 30_000, limit: 2 })
    expect(all).toBe(2)
    expect(fakeStream.enqueued.slice(1).map((e) => e.id)).toEqual([other.id, own1.id])
  })
})
