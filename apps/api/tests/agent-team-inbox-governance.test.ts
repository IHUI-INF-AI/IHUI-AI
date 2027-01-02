// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 6 万席位专项 AT6-P1-05：每发送者限流 + 收件人队列上限背压。
 *
 * 覆盖：
 * - 令牌桶守卫：按次/按批预扣（不够整批拒）、到点回充、团队/发送者分桶独立、refund 退回、桶表淘汰；
 * - 单条投递：超配额 429 INBOX_SENDER_RATE_LIMITED（带 retryAfterMs）、收件人未读满 429
 *   INBOX_RECIPIENT_BACKPRESSURED（标已读后恢复）、背压/落库失败均退回令牌；
 * - 批量投递：按条数预扣配额、同批同收件人合并计算、跨收件人整批拒绝并点名 index、零写入；
 * - 路由层：429 响应体带 errorCode/details，限流 429 同时写标准 Retry-After 头。
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyRequest } from 'fastify'
import Fastify from 'fastify'

const mocks = vi.hoisted(() => {
  type Kind = 'human' | 'agent'
  type Ref = { memberKind: Kind; memberId: string }
  type TeamRow = {
    id: string
    ownerId: string
    name: string
    status: 'active' | 'dissolved'
    createdAt: Date
    dissolvedAt: Date | null
  }
  type MemberRow = {
    id: string
    teamId: string
    memberKind: Kind
    memberId: string
    role: 'lead' | 'member'
    joinedAt: Date
    leftAt: Date | null
  }
  type InboxRow = {
    id: string
    teamId: string
    fromMemberKind: Kind
    fromMemberId: string
    toMemberKind: Kind
    toMemberId: string
    kind: 'message' | 'system' | 'handoff'
    idempotencyKey: string
    payload: Record<string, unknown>
    readAt: Date | null
    createdAt: Date
  }
  type InsertInput = {
    teamId: string
    fromMemberKind: Kind
    fromMemberId: string
    toMemberKind: Kind
    toMemberId: string
    kind: 'message' | 'system' | 'handoff'
    idempotencyKey: string
    payload: Record<string, unknown>
  }

  let seq = 0
  const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`
  const teams = new Map<string, TeamRow>()
  const members: MemberRow[] = []
  const inbox: InboxRow[] = []
  const calls = { unread: 0, insert: 0, batch: 0, findMember: 0, activeMemberKeys: 0 }
  let failNextInsert = false

  function insertInboxRow(input: InsertInput): { entry: InboxRow; duplicated: boolean } {
    const existing = inbox.find(
      (e) => e.teamId === input.teamId && e.idempotencyKey === input.idempotencyKey,
    )
    if (existing) return { entry: existing, duplicated: true }
    const entry: InboxRow = {
      id: uuid(),
      teamId: input.teamId,
      fromMemberKind: input.fromMemberKind,
      fromMemberId: input.fromMemberId,
      toMemberKind: input.toMemberKind,
      toMemberId: input.toMemberId,
      kind: input.kind,
      idempotencyKey: input.idempotencyKey,
      payload: input.payload,
      readAt: null,
      createdAt: new Date(seq),
    }
    inbox.push(entry)
    return { entry, duplicated: false }
  }

  const repo = {
    async createTeamWithLead(input: { ownerId: string; name: string }) {
      const team: TeamRow = {
        id: uuid(),
        ownerId: input.ownerId,
        name: input.name,
        status: 'active',
        createdAt: new Date(seq + 1),
        dissolvedAt: null,
      }
      teams.set(team.id, team)
      const lead: MemberRow = {
        id: uuid(),
        teamId: team.id,
        memberKind: 'human',
        memberId: input.ownerId,
        role: 'lead',
        joinedAt: new Date(seq + 1),
        leftAt: null,
      }
      members.push(lead)
      return { team, lead }
    },
    async findTeamById(teamId: string) {
      return teams.get(teamId) ?? null
    },
    async findMember(teamId: string, ref: Ref, options?: { activeOnly?: boolean }) {
      calls.findMember += 1
      return (
        members.find(
          (m) =>
            m.teamId === teamId &&
            m.memberKind === ref.memberKind &&
            m.memberId === ref.memberId &&
            (!(options?.activeOnly ?? true) || m.leftAt === null),
        ) ?? null
      )
    },
    async listMembers(
      teamId: string,
      options?: {
        activeOnly?: boolean
        limit?: number
        after?: { at: Date; id: string }
      },
    ) {
      let rows = members.filter(
        (m) => m.teamId === teamId && (!(options?.activeOnly ?? true) || m.leftAt === null),
      )
      rows = rows.sort(
        (a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || a.id.localeCompare(b.id),
      )
      const after = options?.after
      if (after) {
        rows = rows.filter(
          (m) =>
            m.joinedAt.getTime() > after.at.getTime() ||
            (m.joinedAt.getTime() === after.at.getTime() && m.id > after.id),
        )
      }
      return options?.limit !== undefined ? rows.slice(0, options.limit) : rows
    },
    async countActiveMembers(teamId: string) {
      return members.filter((m) => m.teamId === teamId && m.leftAt === null).length
    },
    async countActiveLeads(teamId: string) {
      return members.filter((m) => m.teamId === teamId && m.role === 'lead' && m.leftAt === null)
        .length
    },
    async insertMember(input: {
      teamId: string
      memberKind: Kind
      memberId: string
      role: 'lead' | 'member'
    }) {
      const row: MemberRow = {
        id: uuid(),
        teamId: input.teamId,
        memberKind: input.memberKind,
        memberId: input.memberId,
        role: input.role,
        joinedAt: new Date(seq + 1),
        leftAt: null,
      }
      members.push(row)
      return row
    },
    async findActiveTeamByMember(ref: Ref) {
      const member = members.find(
        (m) => m.memberKind === ref.memberKind && m.memberId === ref.memberId && m.leftAt === null,
      )
      if (!member) return null
      const team = teams.get(member.teamId)
      return team && team.status === 'active' ? { team, member } : null
    },
    async findActiveMemberKeys(teamId: string, refs: Ref[]) {
      calls.activeMemberKeys += 1
      const keys = new Set<string>()
      for (const m of members) {
        if (m.teamId !== teamId || m.leftAt !== null) continue
        for (const ref of refs) {
          if (m.memberKind === ref.memberKind && m.memberId === ref.memberId) {
            keys.add(`${m.memberKind}:${m.memberId}`)
          }
        }
      }
      return keys
    },
    async countUnreadInboxByRecipient(teamId: string, refs: Ref[]) {
      calls.unread += 1
      const pending = new Map<string, number>()
      for (const ref of refs) {
        const label = `${ref.memberKind}:${ref.memberId}`
        if (pending.has(label)) continue
        const n = inbox.filter(
          (e) =>
            e.teamId === teamId &&
            e.toMemberKind === ref.memberKind &&
            e.toMemberId === ref.memberId &&
            e.readAt === null,
        ).length
        if (n > 0) pending.set(label, n)
      }
      return pending
    },
    async insertInbox(input: InsertInput) {
      if (failNextInsert) {
        failNextInsert = false
        throw new Error('simulated insert failure')
      }
      calls.insert += 1
      return insertInboxRow(input)
    },
    async insertInboxBatch(inputs: InsertInput[]) {
      if (failNextInsert) {
        failNextInsert = false
        throw new Error('simulated insert failure')
      }
      calls.batch += 1
      return inputs.map((input) => insertInboxRow(input))
    },
    async findInboxById(teamId: string, id: string) {
      return inbox.find((e) => e.teamId === teamId && e.id === id) ?? null
    },
    async markInboxRead(
      teamId: string,
      id: string,
      readAt: Date,
      to?: { memberKind: Kind; memberId: string },
    ) {
      const entry = inbox.find((e) => e.teamId === teamId && e.id === id)
      if (!entry) return null
      if (to && (entry.toMemberKind !== to.memberKind || entry.toMemberId !== to.memberId)) {
        return null
      }
      entry.readAt = readAt
      return entry
    },
  }

  const reset = () => {
    teams.clear()
    members.length = 0
    inbox.length = 0
    calls.unread = 0
    calls.insert = 0
    calls.batch = 0
    calls.findMember = 0
    calls.activeMemberKeys = 0
    failNextInsert = false
    seq = 0
  }

  /** 直接向某团队塞 n 名智能体成员（压测路由层 500 条/批时不必逐个走 addMember） */
  const seedAgents = (teamId: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      seq += 1
      members.push({
        id: uuid(),
        teamId,
        memberKind: 'agent',
        memberId: `seat-${i}`,
        role: 'member',
        joinedAt: new Date(seq),
        leftAt: null,
      })
    }
  }

  return {
    repo,
    inbox,
    calls,
    reset,
    seedAgents,
    failNextInsertOnce: () => {
      failNextInsert = true
    },
    authenticate: vi.fn(),
  }
})

vi.mock('../src/db/agent-team-queries.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/db/agent-team-queries.js')>()
  return { ...actual, postgresAgentTeamRepository: mocks.repo }
})

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: mocks.authenticate,
  default: vi.fn(),
}))

import { agentTeamRoutes } from '../src/routes/agent-team.js'
import type { AgentTeamRepository } from '../src/db/agent-team-queries.js'
import { AgentTeamError, createAgentTeamService } from '../src/services/agent-team-service.js'
import {
  AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT,
  AGENT_TEAM_INBOX_SENDER_LIMIT,
  AGENT_TEAM_INBOX_SENDER_WINDOW_MS,
  createAgentTeamInboxGuard,
} from '../src/services/agent-team-inbox-guard.js'

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const AGENT_B = { memberKind: 'agent' as const, memberId: 'agent-b' }
const AGENT_C = { memberKind: 'agent' as const, memberId: 'agent-c' }
const AGENT_D = { memberKind: 'agent' as const, memberId: 'agent-d' }

function makeService(
  opts: { senderLimit?: number; senderWindowMs?: number; recipientPendingLimit?: number } = {},
) {
  let nowMs = 1_000_000
  const guard = createAgentTeamInboxGuard({
    senderLimit: opts.senderLimit ?? 5,
    senderWindowMs: opts.senderWindowMs ?? 60_000,
    recipientPendingLimit: opts.recipientPendingLimit ?? 3,
    now: () => nowMs,
  })
  const service = createAgentTeamService({
    repo: mocks.repo as unknown as AgentTeamRepository,
    inboxGuard: guard,
  })
  return {
    service,
    guard,
    advance: (ms: number) => {
      nowMs += ms
    },
  }
}

async function seed(service: ReturnType<typeof createAgentTeamService>): Promise<string> {
  const { team } = await service.createTeam(USER_A, '限流背压测试队')
  await service.addMember(USER_A, team.id, { ...AGENT_B, role: 'member' })
  await service.addMember(USER_A, team.id, { ...AGENT_C, role: 'member' })
  await service.addMember(USER_A, team.id, { ...AGENT_D, role: 'member' })
  return team.id
}

function sendInput(to: { memberKind: 'agent'; memberId: string }, key: string) {
  return {
    fromMember: { memberKind: 'human' as const, memberId: USER_A },
    toMember: to,
    kind: 'message' as const,
    payload: { text: key },
    idempotencyKey: key,
  }
}

function batchItem(to: { memberKind: 'agent'; memberId: string }, key: string) {
  return {
    toMember: to,
    kind: 'message' as const,
    payload: { text: key },
    idempotencyKey: key,
  }
}

beforeEach(() => {
  mocks.reset()
})

describe('令牌桶限流守卫（纯函数）', () => {
  it('满桶按次扣减；扣光拒绝并给出重试时间，到点回充后恢复', () => {
    let now = 0
    const guard = createAgentTeamInboxGuard({
      senderLimit: 2,
      senderWindowMs: 1000,
      now: () => now,
    })
    expect(guard.consume('t1', 'u1', 1)).toMatchObject({
      allowed: true,
      remaining: 1,
      limit: 2,
      windowMs: 1000,
    })
    expect(guard.consume('t1', 'u1', 1)).toMatchObject({ allowed: true, remaining: 0 })
    const blocked = guard.consume('t1', 'u1', 1)
    expect(blocked).toMatchObject({ allowed: false, remaining: 0, retryAfterMs: 500 })
    now = 499
    expect(guard.consume('t1', 'u1', 1).allowed).toBe(false)
    now = 500
    expect(guard.consume('t1', 'u1', 1)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('批量预扣整次成败：令牌不够整批拒绝且一个都不扣', () => {
    const guard = createAgentTeamInboxGuard({ senderLimit: 5, senderWindowMs: 60_000 })
    expect(guard.consume('t', 'u', 4)).toMatchObject({ allowed: true, remaining: 1 })
    const rejected = guard.consume('t', 'u', 2)
    expect(rejected.allowed).toBe(false)
    expect(rejected.retryAfterMs).toBe(12_000)
    expect(guard.consume('t', 'u', 1)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('不同团队 / 不同发送者各自分桶；refund 把令牌退回', () => {
    const guard = createAgentTeamInboxGuard({ senderLimit: 2, senderWindowMs: 60_000 })
    expect(guard.consume('team-a', 'u', 2).allowed).toBe(true)
    expect(guard.consume('team-a', 'u', 1).allowed).toBe(false)
    expect(guard.consume('team-b', 'u', 1).allowed).toBe(true)
    expect(guard.consume('team-a', 'other', 1).allowed).toBe(true)
    guard.refund('team-a', 'u', 2)
    expect(guard.consume('team-a', 'u', 2)).toMatchObject({ allowed: true, remaining: 0 })
  })

  it('桶表超过上限时淘汰最旧的一批，新键仍可正常从满桶开始', () => {
    const guard = createAgentTeamInboxGuard({
      senderLimit: 1,
      senderWindowMs: 60_000,
      maxBuckets: 2,
      now: () => 0,
    })
    expect(guard.consume('t', 'a', 1).allowed).toBe(true)
    expect(guard.consume('t', 'b', 1).allowed).toBe(true)
    expect(guard.consume('t', 'a', 1).allowed).toBe(false)
    expect(guard.consume('t', 'c', 1).allowed).toBe(true)
    expect(guard.consume('t', 'a', 1).allowed).toBe(true)
  })

  it('默认口径与常量一致', () => {
    const guard = createAgentTeamInboxGuard()
    expect(guard.senderLimit).toBe(AGENT_TEAM_INBOX_SENDER_LIMIT)
    expect(guard.senderWindowMs).toBe(AGENT_TEAM_INBOX_SENDER_WINDOW_MS)
    expect(guard.recipientPendingLimit).toBe(AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT)
  })
})

describe('单条投递：每发送者限流 + 收件人未读背压', () => {
  it('超出每发送者配额 → 429 INBOX_SENDER_RATE_LIMITED 并点名 retryAfterMs，零写入；到点后放行', async () => {
    const { service, advance } = makeService({
      senderLimit: 2,
      senderWindowMs: 60_000,
      recipientPendingLimit: 100,
    })
    const teamId = await seed(service)
    await service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'rate-1'))
    await service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'rate-2'))
    const err = await service
      .sendInbox(USER_A, teamId, sendInput(AGENT_B, 'rate-3'))
      .catch((e) => e)
    expect(err).toBeInstanceOf(AgentTeamError)
    expect(err).toMatchObject({
      statusCode: 429,
      code: 'INBOX_SENDER_RATE_LIMITED',
      details: { limit: 2, windowMs: 60_000, requested: 1, retryAfterMs: 30_000 },
    })
    expect(mocks.inbox).toHaveLength(2)

    advance(29_999)
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'rate-3')),
    ).rejects.toMatchObject({ statusCode: 429, code: 'INBOX_SENDER_RATE_LIMITED' })

    advance(1)
    const sent = await service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'rate-3'))
    expect(sent.duplicated).toBe(false)
    expect(mocks.inbox).toHaveLength(3)
  })

  it('收件人未读达到上限 → 429 INBOX_RECIPIENT_BACKPRESSURED；其他收件人不受影响，标已读后恢复', async () => {
    const { service } = makeService({ senderLimit: 100, recipientPendingLimit: 3 })
    const teamId = await seed(service)
    const entries = []
    for (let i = 0; i < 3; i += 1) {
      const sent = await service.sendInbox(USER_A, teamId, sendInput(AGENT_B, `bp-${i}`))
      entries.push(sent.entry)
    }
    const err = await service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'bp-3')).catch((e) => e)
    expect(err).toMatchObject({
      statusCode: 429,
      code: 'INBOX_RECIPIENT_BACKPRESSURED',
      details: {
        recipient: 'agent:agent-b',
        pending: 3,
        requested: 1,
        limit: 3,
        index: 0,
      },
    })
    expect(mocks.inbox).toHaveLength(3)
    // 背压按收件人隔离：B 满了不影响给 C 发
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'bp-c')),
    ).resolves.toMatchObject({ duplicated: false })
    // lead 替智能体把一条标已读 → 腾出一格后可继续投递
    await service.markInboxRead(USER_A, teamId, entries[0]!.id)
    const after = await service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'bp-3'))
    expect(after.duplicated).toBe(false)
    expect(mocks.inbox).toHaveLength(5)
  })

  it('背压拒绝后刚预扣的令牌退回（不是扣了不退）', async () => {
    const { service, guard } = makeService({ senderLimit: 10, recipientPendingLimit: 1 })
    const teamId = await seed(service)
    await service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'fill-b'))
    const err = await service
      .sendInbox(USER_A, teamId, sendInput(AGENT_B, 'over-b'))
      .catch((e) => e)
    expect(err).toMatchObject({ statusCode: 429, code: 'INBOX_RECIPIENT_BACKPRESSURED' })
    // 容量 10 只成功用了 1 个；被拒那一次预扣的 1 个已退回，还能整额扣满 9 个
    const probe = guard.consume(teamId, USER_A, 9)
    expect(probe.allowed).toBe(true)
    expect(probe.remaining).toBe(0)
  })

  it('落库抛错时把令牌退回，重试不白扣配额', async () => {
    const { service, guard } = makeService({ senderLimit: 2, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    mocks.failNextInsertOnce()
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_B, 'fail-single')),
    ).rejects.toThrow('simulated insert failure')
    expect(mocks.inbox).toHaveLength(0)
    expect(guard.consume(teamId, USER_A, 2).allowed).toBe(true)
  })
})

describe('批量投递：按条数预扣配额 + 整批背压', () => {
  it('一批按条数扣令牌；不够整批 429 且零写入、不扣令牌', async () => {
    const { service } = makeService({
      senderLimit: 5,
      senderWindowMs: 60_000,
      recipientPendingLimit: 100,
    })
    const teamId = await seed(service)
    const first = await service.sendInboxBatch(USER_A, teamId, [
      batchItem(AGENT_B, 'b1'),
      batchItem(AGENT_C, 'b2'),
      batchItem(AGENT_D, 'b3'),
    ])
    expect(first.inserted).toBe(3)
    const err = await service
      .sendInboxBatch(USER_A, teamId, [
        batchItem(AGENT_B, 'b4'),
        batchItem(AGENT_B, 'b5'),
        batchItem(AGENT_B, 'b6'),
      ])
      .catch((e) => e)
    expect(err).toMatchObject({
      statusCode: 429,
      code: 'INBOX_SENDER_RATE_LIMITED',
      details: { limit: 5, windowMs: 60_000, requested: 3 },
    })
    expect(mocks.inbox).toHaveLength(3)
    // 被拒整批没有扣令牌：剩下的 2 个还能凑一批
    await expect(
      service.sendInboxBatch(USER_A, teamId, [batchItem(AGENT_B, 'b4'), batchItem(AGENT_B, 'b5')]),
    ).resolves.toMatchObject({ inserted: 2 })
    const err2 = await service
      .sendInboxBatch(USER_A, teamId, [batchItem(AGENT_C, 'b7')])
      .catch((e) => e)
    expect(err2).toMatchObject({
      statusCode: 429,
      code: 'INBOX_SENDER_RATE_LIMITED',
      details: { requested: 1, retryAfterMs: 12_000 },
    })
    expect(mocks.inbox).toHaveLength(5)
  })

  it('同批同收件人合并计数；任一收件人超限整批拒绝、点名首个越界条目、零写入、令牌退回', async () => {
    const { service, guard } = makeService({ senderLimit: 100, recipientPendingLimit: 3 })
    const teamId = await seed(service)
    await service.sendInboxBatch(USER_A, teamId, [
      batchItem(AGENT_C, 'g1'),
      batchItem(AGENT_C, 'g2'),
      batchItem(AGENT_B, 'g3'),
    ])
    // D 一次 3 条刚好顶到上限 → 放行
    const second = await service.sendInboxBatch(USER_A, teamId, [
      batchItem(AGENT_D, 'g4'),
      batchItem(AGENT_D, 'g5'),
      batchItem(AGENT_D, 'g6'),
    ])
    expect(second.inserted).toBe(3)
    expect(mocks.inbox).toHaveLength(6)
    // B 加 1 条没超（1+1=2）；D 加 2 条超（3+2=5>3）→ 整批拒绝，index 指向 D 的首条（1）
    const err = await service
      .sendInboxBatch(USER_A, teamId, [
        batchItem(AGENT_B, 'g7'),
        batchItem(AGENT_D, 'g8'),
        batchItem(AGENT_D, 'g9'),
      ])
      .catch((e) => e)
    expect(err).toMatchObject({
      statusCode: 429,
      code: 'INBOX_RECIPIENT_BACKPRESSURED',
      details: { recipient: 'agent:agent-d', pending: 3, requested: 2, limit: 3, index: 1 },
    })
    expect(mocks.inbox).toHaveLength(6)
    // 这一批预扣的 3 个令牌已退回：容量 100 只成功用了 6 个，还能整额扣满 94 个
    const probe = guard.consume(teamId, USER_A, 94)
    expect(probe.allowed).toBe(true)
    expect(probe.remaining).toBe(0)
  })

  it('批量落库抛错时整批令牌退回', async () => {
    const { service, guard } = makeService({ senderLimit: 4, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    mocks.failNextInsertOnce()
    await expect(
      service.sendInboxBatch(USER_A, teamId, [
        batchItem(AGENT_B, 'e1'),
        batchItem(AGENT_C, 'e2'),
        batchItem(AGENT_D, 'e3'),
      ]),
    ).rejects.toThrow('simulated insert failure')
    expect(mocks.inbox).toHaveLength(0)
    expect(guard.consume(teamId, USER_A, 4).allowed).toBe(true)
  })
})

describe('路由层 429 与 Retry-After', () => {
  const server = Fastify({ logger: false })
  let currentActor = USER_A

  beforeAll(async () => {
    await server.register(agentTeamRoutes)
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.reset()
    currentActor = USER_A
    mocks.authenticate.mockImplementation(async (request: FastifyRequest) => {
      request.userId = currentActor
    })
  })

  it('收件人背压 429：信封带 errorCode 与逐字段 details，零写入', async () => {
    const { team } = await mocks.repo.createTeamWithLead({ ownerId: USER_A, name: '路由背压队' })
    await mocks.repo.insertMember({
      teamId: team.id,
      memberKind: 'agent',
      memberId: 'agent-x',
      role: 'member',
    })
    const items = Array.from({ length: AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT + 1 }, (_, i) => ({
      toMember: { memberKind: 'agent', memberId: 'agent-x' },
      payload: { text: `x${i}` },
      idempotencyKey: `over-${i}`,
    }))
    const res = await server.inject({
      method: 'POST',
      url: `/agent-teams/${team.id}/inbox/batch`,
      payload: { items },
    })
    expect(res.statusCode).toBe(429)
    expect(res.json()).toMatchObject({
      code: 429,
      errorCode: 'INBOX_RECIPIENT_BACKPRESSURED',
      details: {
        recipient: 'agent:agent-x',
        pending: 0,
        requested: 101,
        limit: AGENT_TEAM_INBOX_RECIPIENT_PENDING_LIMIT,
        index: 0,
      },
    })
    expect(mocks.inbox).toHaveLength(0)
  })

  it('发送者配额耗尽 429：默认容量 3000 条/分钟，响应带 Retry-After 头，未写入第 7 批', async () => {
    const { team } = await mocks.repo.createTeamWithLead({ ownerId: USER_A, name: '路由限流队' })
    mocks.seedAgents(team.id, 500)
    const makeItems = (batch: number) =>
      Array.from({ length: 500 }, (_, i) => ({
        toMember: { memberKind: 'agent', memberId: `seat-${i}` },
        payload: { text: `第 ${batch} 批` },
        idempotencyKey: `rl-${batch}-${i}`,
      }))
    for (let batch = 0; batch < 6; batch += 1) {
      const res = await server.inject({
        method: 'POST',
        url: `/agent-teams/${team.id}/inbox/batch`,
        payload: { items: makeItems(batch) },
      })
      expect(res.statusCode).toBe(200)
    }
    expect(mocks.inbox).toHaveLength(AGENT_TEAM_INBOX_SENDER_LIMIT)
    const blocked = await server.inject({
      method: 'POST',
      url: `/agent-teams/${team.id}/inbox/batch`,
      payload: { items: makeItems(6) },
    })
    expect(blocked.statusCode).toBe(429)
    const body = blocked.json()
    expect(body).toMatchObject({
      code: 429,
      errorCode: 'INBOX_SENDER_RATE_LIMITED',
      details: {
        limit: AGENT_TEAM_INBOX_SENDER_LIMIT,
        windowMs: AGENT_TEAM_INBOX_SENDER_WINDOW_MS,
        requested: 500,
      },
    })
    expect(body.details.retryAfterMs).toBeGreaterThan(0)
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1)
    expect(mocks.inbox).toHaveLength(AGENT_TEAM_INBOX_SENDER_LIMIT)
  })
})

describe('席位级发送身份（AT6-P1-06）', () => {
  it('agent 席位以自己身份发送：from 是席位，限流计在 agent:<id> 桶，不占人类桶', async () => {
    const { service } = makeService({ senderLimit: 1, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    const seat = { memberKind: 'agent' as const, memberId: AGENT_B.memberId }

    const sent = await service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'seat-1'), {
      sender: seat,
    })
    expect(sent.entry.fromMemberKind).toBe('agent')
    expect(sent.entry.fromMemberId).toBe(AGENT_B.memberId)

    // 人类桶是独立的：同一团队、同一时刻人类本人仍可发满自己的 1 条
    const human = await service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'human-1'))
    expect(human.entry.fromMemberKind).toBe('human')
    expect(human.entry.fromMemberId).toBe(USER_A)

    // 席位桶已用完 → 429；换人类身份仍不能借用席位余量，人类桶也已用完
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'seat-2'), { sender: seat }),
    ).rejects.toMatchObject({ code: 'INBOX_SENDER_RATE_LIMITED', statusCode: 429 })
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'human-2')),
    ).rejects.toMatchObject({ code: 'INBOX_SENDER_RATE_LIMITED', statusCode: 429 })
  })

  it('指定不在队的 agent 席位：403 NOT_TEAM_MEMBER，零写入', async () => {
    const { service } = makeService({ senderLimit: 5, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'ghost-1'), {
        sender: { memberKind: 'agent', memberId: 'agent-ghost' },
      }),
    ).rejects.toMatchObject({ code: 'NOT_TEAM_MEMBER', statusCode: 403 })
    expect(mocks.inbox).toHaveLength(0)
  })

  it('人类冒名顶替（把 sender 写成别人）：403 INBOX_SENDER_FORBIDDEN，零写入', async () => {
    const { service } = makeService({ senderLimit: 5, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'imp-1'), {
        sender: { memberKind: 'human', memberId: 'user-someone-else' },
      }),
    ).rejects.toMatchObject({ code: 'INBOX_SENDER_FORBIDDEN', statusCode: 403 })
    expect(mocks.inbox).toHaveLength(0)
  })

  it('批量投递同样支持席位身份：整批 from 为该席位并按条数计入席位桶', async () => {
    const { service } = makeService({ senderLimit: 2, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    const seat = { memberKind: 'agent' as const, memberId: AGENT_B.memberId }

    const sent = await service.sendInboxBatch(
      USER_A,
      teamId,
      [batchItem(AGENT_C, 'b-1'), batchItem(AGENT_D, 'b-2')],
      { sender: seat },
    )
    expect(sent.inserted).toBe(2)
    expect(mocks.inbox.every((row) => row.fromMemberKind === 'agent')).toBe(true)
    expect(mocks.inbox.every((row) => row.fromMemberId === AGENT_B.memberId)).toBe(true)

    // 席位桶 2 条已用尽；人类桶未动，人类本人仍能批量发 2 条
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'seat-3'), { sender: seat }),
    ).rejects.toMatchObject({ code: 'INBOX_SENDER_RATE_LIMITED', statusCode: 429 })
    const human = await service.sendInboxBatch(USER_A, teamId, [
      batchItem(AGENT_C, 'hb-1'),
      batchItem(AGENT_D, 'hb-2'),
    ])
    expect(human.inserted).toBe(2)
  })

  it('席位单条发送只回表一次查成员资格（AT6-P1-08 热路径合并）', async () => {
    const { service } = makeService({ senderLimit: 10, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    const seat = { memberKind: 'agent' as const, memberId: AGENT_B.memberId }
    mocks.calls.findMember = 0
    mocks.calls.activeMemberKeys = 0

    const sent = await service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'hot-1'), {
      sender: seat,
    })
    expect(sent.entry.fromMemberKind).toBe('agent')
    expect(sent.entry.fromMemberId).toBe(AGENT_B.memberId)
    // 鉴权只查当前登录人本人这一行（findMember 1 次）；发送席位与收件人同队资格合并为 1 次 findActiveMemberKeys
    expect(mocks.calls.findMember).toBe(1)
    expect(mocks.calls.activeMemberKeys).toBe(1)
  })

  it('合并回表后队外席位发送仍 403 NOT_TEAM_MEMBER 且零写入（AT6-P1-08）', async () => {
    const { service } = makeService({ senderLimit: 10, recipientPendingLimit: 100 })
    const teamId = await seed(service)
    const ghost = { memberKind: 'agent' as const, memberId: 'agent-ghost' }
    await expect(
      service.sendInbox(USER_A, teamId, sendInput(AGENT_C, 'hot-2'), { sender: ghost }),
    ).rejects.toMatchObject({ code: 'NOT_TEAM_MEMBER', statusCode: 403 })
    expect(mocks.inbox).toHaveLength(0)
  })
})
