// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 6 万席位专项 AT6-P1-04：收件箱批量投递 API + 幂等键。
 *
 * 覆盖：
 * - 批量投递 1..500 条：整批校验 → 一次收件人资格查询 → 一次批量落库（不逐条回表）；
 * - 幂等：重复投递同一批不新增行、逐条标记 duplicated；部分重放只补新增的那几条；
 * - 整批原子校验：重复幂等键 / handoff 混入 / 向他人人类收件箱投递 / 收件人不在队 →
 *   400/403 点名第几条，且零写入；
 * - 路由：POST /agent-teams/:id/inbox/batch 的信封、空批/超批 400（zod 校验）、鉴权后成员校验 404。
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyError, FastifyRequest } from 'fastify'
import Fastify from 'fastify'

const mocks = vi.hoisted(() => {
  type Ref = { memberKind: 'human' | 'agent'; memberId: string }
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
    memberKind: 'human' | 'agent'
    memberId: string
    role: 'lead' | 'member'
    joinedAt: Date
    leftAt: Date | null
  }
  type InboxRow = {
    id: string
    teamId: string
    fromMemberKind: 'human' | 'agent'
    fromMemberId: string
    toMemberKind: 'human' | 'agent'
    toMemberId: string
    kind: 'message' | 'system' | 'handoff'
    idempotencyKey: string
    payload: Record<string, unknown>
    readAt: Date | null
    createdAt: Date
  }
  type InsertInput = {
    teamId: string
    fromMemberKind: 'human' | 'agent'
    fromMemberId: string
    toMemberKind: 'human' | 'agent'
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
  const calls = { findActive: 0, batch: 0 }

  const repo = {
    async createTeamWithLead(input: { ownerId: string; name: string }) {
      const team: TeamRow = {
        id: uuid(),
        ownerId: input.ownerId,
        name: input.name,
        status: 'active',
        createdAt: new Date(),
        dissolvedAt: null,
      }
      teams.set(team.id, team)
      const lead: MemberRow = {
        id: uuid(),
        teamId: team.id,
        memberKind: 'human',
        memberId: input.ownerId,
        role: 'lead',
        joinedAt: new Date(),
        leftAt: null,
      }
      members.push(lead)
      return { team, lead }
    },
    async findTeamById(teamId: string) {
      return teams.get(teamId) ?? null
    },
    async findMember(teamId: string, ref: Ref, options?: { activeOnly?: boolean }) {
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
    async insertMember(input: {
      teamId: string
      memberKind: 'human' | 'agent'
      memberId: string
      role: 'lead' | 'member'
    }) {
      const row: MemberRow = {
        id: uuid(),
        teamId: input.teamId,
        memberKind: input.memberKind,
        memberId: input.memberId,
        role: input.role,
        joinedAt: new Date(),
        leftAt: null,
      }
      members.push(row)
      return row
    },
    async findActiveMemberKeys(teamId: string, refs: Ref[]) {
      calls.findActive += 1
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
    /** AT6-P1-05 背压：按收件人统计未读条数 */
    async countUnreadInboxByRecipient(teamId: string, refs: Ref[]) {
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
    async insertInboxBatch(inputs: InsertInput[]) {
      calls.batch += 1
      const results: Array<{ entry: InboxRow; duplicated: boolean }> = []
      for (const input of inputs) {
        const existing = inbox.find(
          (e) => e.teamId === input.teamId && e.idempotencyKey === input.idempotencyKey,
        )
        if (existing) {
          results.push({ entry: existing, duplicated: true })
          continue
        }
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
          createdAt: new Date(),
        }
        inbox.push(entry)
        results.push({ entry, duplicated: false })
      }
      return results
    },
  }

  const reset = () => {
    teams.clear()
    members.length = 0
    inbox.length = 0
    calls.findActive = 0
    calls.batch = 0
    seq = 0
  }

  return { repo, inbox, calls, reset, authenticate: vi.fn() }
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
import {
  AGENT_TEAM_INBOX_BATCH_MAX,
  createAgentTeamService,
} from '../src/services/agent-team-service.js'
import { createAgentTeamInboxGuard } from '../src/services/agent-team-inbox-guard.js'

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const USER_B = 'bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb'
const OUTSIDER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const AGENT_C = 'agent-c'
const AGENT_D = 'agent-d'

const server = Fastify({ logger: false })
let currentActor = ''
let teamId = ''

async function seedTeam() {
  const { team } = await mocks.repo.createTeamWithLead({ ownerId: USER_A, name: '批量投递团队' })
  teamId = team.id
  await mocks.repo.insertMember({ teamId, memberKind: 'human', memberId: USER_B, role: 'member' })
  await mocks.repo.insertMember({ teamId, memberKind: 'agent', memberId: AGENT_C, role: 'member' })
  await mocks.repo.insertMember({ teamId, memberKind: 'agent', memberId: AGENT_D, role: 'member' })
}

function service() {
  // 本文件聚焦 P1-04 批量语义：把 P1-05 的限流/背压上限调高，专项测试见 agent-team-inbox-governance.test.ts
  return createAgentTeamService({
    repo: mocks.repo as unknown as AgentTeamRepository,
    inboxGuard: createAgentTeamInboxGuard({ senderLimit: 100_000, recipientPendingLimit: 100_000 }),
  })
}

beforeAll(async () => {
  // 与生产 server.ts 的 errorHandler 同口径：ZodError（zod 校验失败）→ 400
  server.setErrorHandler((error: FastifyError, _request, reply) => {
    const statusCode =
      error.name === 'ZodError'
        ? 400
        : error.statusCode && error.statusCode >= 400 && error.statusCode < 600
          ? error.statusCode
          : 500
    reply.status(statusCode).send({ code: statusCode, message: error.message })
  })
  await server.register(agentTeamRoutes)
  await server.ready()
})

afterAll(async () => {
  await server.close()
})

beforeEach(async () => {
  vi.clearAllMocks()
  mocks.reset()
  currentActor = USER_A
  mocks.authenticate.mockImplementation(async (request: FastifyRequest) => {
    request.userId = currentActor
  })
  await seedTeam()
})

describe('收件箱批量投递：投递与幂等', () => {
  it('① 一批 3 条（两个智能体 + 自己）一次校验一次落库，信封与逐条结果齐全', async () => {
    const res = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: {
        items: [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            payload: { text: '给 C 的任务' },
            idempotencyKey: 'batch-1-c',
          },
          {
            toMember: { memberKind: 'agent', memberId: AGENT_D },
            kind: 'system',
            payload: { text: '给 D 的通知' },
            idempotencyKey: 'batch-1-d',
          },
          {
            toMember: { memberKind: 'human', memberId: USER_A },
            payload: { text: '给自己留档' },
            idempotencyKey: 'batch-1-self',
          },
        ],
      },
    })
    expect(res.statusCode).toBe(200)
    const data = res.json().data
    expect(data.total).toBe(3)
    expect(data.inserted).toBe(3)
    expect(data.duplicated).toBe(0)
    expect(data.items.map((i: { index: number }) => i.index)).toEqual([0, 1, 2])
    expect(data.items.map((i: { idempotencyKey: string }) => i.idempotencyKey)).toEqual([
      'batch-1-c',
      'batch-1-d',
      'batch-1-self',
    ])
    expect(data.items.every((i: { duplicated: boolean }) => i.duplicated === false)).toBe(true)
    expect(data.items[1].entry.kind).toBe('system')
    // 发送人恒为当前登录成员（不接收 fromMember，无冒名）
    expect(
      mocks.inbox.every((e) => e.fromMemberKind === 'human' && e.fromMemberId === USER_A),
    ).toBe(true)
    expect(mocks.inbox).toHaveLength(3)
    // 收件人资格只查一次、落库只走一次批量
    expect(mocks.calls.findActive).toBe(1)
    expect(mocks.calls.batch).toBe(1)
  })

  it('② 重放同一批：一行不增，逐条 duplicated=true', async () => {
    const items = [
      {
        toMember: { memberKind: 'agent', memberId: AGENT_C },
        payload: { text: '重放我' },
        idempotencyKey: 'replay-1',
      },
      {
        toMember: { memberKind: 'agent', memberId: AGENT_D },
        payload: { text: '重放我 2' },
        idempotencyKey: 'replay-2',
      },
    ]
    const first = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: { items },
    })
    expect(first.json().data.inserted).toBe(2)
    const second = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: { items },
    })
    expect(second.statusCode).toBe(200)
    expect(second.json().data).toMatchObject({ total: 2, inserted: 0, duplicated: 2 })
    expect(
      second.json().data.items.every((i: { duplicated: boolean }) => i.duplicated === true),
    ).toBe(true)
    expect(mocks.inbox).toHaveLength(2)
  })

  it('③ 部分重放：旧键命中已有条目、新键照常写入，结果按入参顺序逐条区分', async () => {
    const svc = service()
    await svc.sendInboxBatch(USER_A, teamId, [
      {
        toMember: { memberKind: 'agent', memberId: AGENT_C },
        kind: 'message',
        payload: { text: '第一次' },
        idempotencyKey: 'partial-old',
      },
    ])
    const result = await svc.sendInboxBatch(USER_A, teamId, [
      {
        toMember: { memberKind: 'agent', memberId: AGENT_D },
        kind: 'message',
        payload: { text: '第二次新' },
        idempotencyKey: 'partial-new',
      },
      {
        toMember: { memberKind: 'agent', memberId: AGENT_C },
        kind: 'message',
        payload: { text: '第一次' },
        idempotencyKey: 'partial-old',
      },
    ])
    expect(result).toMatchObject({ total: 2, inserted: 1, duplicated: 1 })
    expect(result.items[0]?.duplicated).toBe(false)
    expect(result.items[0]?.entry.toMemberId).toBe(AGENT_D)
    expect(result.items[1]?.duplicated).toBe(true)
    expect(result.items[1]?.entry.toMemberId).toBe(AGENT_C)
    expect(mocks.inbox).toHaveLength(2)
  })

  it('④ 同一批内幂等键重复 → 400 点名第几条与首次出现位置，零写入', async () => {
    const res = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: {
        items: [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            payload: { text: 'a' },
            idempotencyKey: 'dup-key',
          },
          {
            toMember: { memberKind: 'agent', memberId: AGENT_D },
            payload: { text: 'b' },
            idempotencyKey: 'dup-key',
          },
        ],
      },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().errorCode).toBe('INBOX_BATCH_DUPLICATE_KEY')
    expect(res.json().details).toMatchObject({ index: 1, firstIndex: 0, idempotencyKey: 'dup-key' })
    expect(mocks.inbox).toHaveLength(0)
    expect(mocks.calls.batch).toBe(0)
  })
})

describe('收件箱批量投递：整批校验拒绝（零写入）', () => {
  it('⑤ 向他人的人类收件箱投递 → 403 INBOX_RECIPIENT_NOT_SELF 且点名第几条', async () => {
    const res = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: {
        items: [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            payload: { text: '合法第一条' },
            idempotencyKey: 'ok-1',
          },
          {
            toMember: { memberKind: 'human', memberId: USER_B },
            payload: { text: '越权' },
            idempotencyKey: 'bad-2',
          },
        ],
      },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().errorCode).toBe('INBOX_RECIPIENT_NOT_SELF')
    expect(res.json().details).toMatchObject({ index: 1 })
    expect(mocks.inbox).toHaveLength(0)
  })

  it('⑥ 收件人不在队 → 403 NOT_TEAM_MEMBER 点名首条位置，零写入', async () => {
    const svc = service()
    const error = await svc
      .sendInboxBatch(USER_A, teamId, [
        {
          toMember: { memberKind: 'agent', memberId: AGENT_C },
          kind: 'message',
          payload: { text: 'ok' },
          idempotencyKey: 'k-ok',
        },
        {
          toMember: { memberKind: 'agent', memberId: 'agent-ghost' },
          kind: 'message',
          payload: { text: 'ghost' },
          idempotencyKey: 'k-ghost',
        },
        {
          toMember: { memberKind: 'agent', memberId: 'agent-ghost' },
          kind: 'message',
          payload: { text: 'ghost again' },
          idempotencyKey: 'k-ghost-2',
        },
      ])
      .catch((e) => e)
    expect(error).toMatchObject({ statusCode: 403, code: 'NOT_TEAM_MEMBER' })
    expect(error.details).toMatchObject({ index: 1 })
    expect(mocks.inbox).toHaveLength(0)
    expect(mocks.calls.batch).toBe(0)
  })

  it('⑦ handoff 混进批量 → 400 HANDOFF_REQUIRES_ENDPOINT 点名第几条，零写入', async () => {
    const svc = service()
    const error = await svc
      .sendInboxBatch(USER_A, teamId, [
        {
          toMember: { memberKind: 'agent', memberId: AGENT_C },
          kind: 'message',
          payload: { text: 'ok' },
          idempotencyKey: 'h-ok',
        },
        {
          toMember: { memberKind: 'agent', memberId: AGENT_D },
          kind: 'handoff',
          payload: { artifactPath: 'x' },
          idempotencyKey: 'h-bad',
        },
      ])
      .catch((e) => e)
    expect(error).toMatchObject({ statusCode: 400, code: 'HANDOFF_REQUIRES_ENDPOINT' })
    expect(error.details).toMatchObject({ index: 1 })
    expect(mocks.inbox).toHaveLength(0)
  })

  it('⑧ 非本团队成员调用 → 404 TEAM_NOT_FOUND（不泄露团队存在性）', async () => {
    currentActor = OUTSIDER
    const res = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: {
        items: [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            payload: { text: 'outsider' },
            idempotencyKey: 'outsider-1',
          },
        ],
      },
    })
    expect(res.statusCode).toBe(404)
    expect(res.json().errorCode).toBe('TEAM_NOT_FOUND')
    expect(mocks.inbox).toHaveLength(0)
  })

  it('⑨ 空批 / 超批 → 400（zod 校验失败，与生产 errorHandler 同口径）；服务层直调空批 → 400 TEAM_ACTION_INVALID', async () => {
    const empty = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: { items: [] },
    })
    expect(empty.statusCode).toBe(400)

    const tooMany = await server.inject({
      method: 'POST',
      url: `/agent-teams/${teamId}/inbox/batch`,
      payload: {
        items: Array.from({ length: AGENT_TEAM_INBOX_BATCH_MAX + 1 }, (_, i) => ({
          toMember: { memberKind: 'agent', memberId: AGENT_C },
          payload: { text: `第 ${i} 条` },
          idempotencyKey: `overflow-${i}`,
        })),
      },
    })
    expect(tooMany.statusCode).toBe(400)
    expect(mocks.inbox).toHaveLength(0)

    const svc = service()
    const error = await svc.sendInboxBatch(USER_A, teamId, []).catch((e) => e)
    expect(error).toMatchObject({ statusCode: 400, code: 'TEAM_ACTION_INVALID' })
  })

  it('⑩ 同一批 500 条（上限）可一次投递成功，且只做一次资格查询 + 一次批量写', async () => {
    const svc = service()
    const items = Array.from({ length: AGENT_TEAM_INBOX_BATCH_MAX }, (_, i) => ({
      toMember:
        i % 2 === 0
          ? { memberKind: 'agent' as const, memberId: AGENT_C }
          : { memberKind: 'agent' as const, memberId: AGENT_D },
      kind: 'message' as const,
      payload: { text: `扇出第 ${i} 条` },
      idempotencyKey: `fanout-${i}`,
    }))
    const result = await svc.sendInboxBatch(USER_A, teamId, items)
    expect(result).toMatchObject({
      total: AGENT_TEAM_INBOX_BATCH_MAX,
      inserted: AGENT_TEAM_INBOX_BATCH_MAX,
      duplicated: 0,
    })
    expect(mocks.calls.findActive).toBe(1)
    expect(mocks.calls.batch).toBe(1)
    expect(mocks.inbox).toHaveLength(AGENT_TEAM_INBOX_BATCH_MAX)
  })
})

describe('AT6-P2-02 收件箱批量异步投递（enqueueInboxBatch）', () => {
  function fakePublisher() {
    const calls = { publish: 0, queued: 0, inputs: [] as Record<string, unknown>[] }
    return {
      calls,
      publisher: {
        async publishInboxBatch(inputs: Array<Record<string, unknown>>) {
          calls.publish += 1
          calls.inputs = inputs
          return inputs.map((input, index) => ({
            entry: {
              id: `00000000-0000-4000-9000-${String(index + 1).padStart(12, '0')}`,
              teamId: input.teamId as string,
              fromMemberKind: input.fromMemberKind as 'human',
              fromMemberId: input.fromMemberId as string,
              toMemberKind: input.toMemberKind as 'agent',
              toMemberId: input.toMemberId as string,
              kind: 'message' as const,
              idempotencyKey: input.idempotencyKey as string,
              payload: input.payload as Record<string, unknown>,
              readAt: null,
              createdAt: new Date('2026-12-31T12:00:00.000Z'),
            },
            duplicated: false,
          }))
        },
        async countQueuedByRecipient() {
          calls.queued += 1
          return new Map<string, number>()
        },
      },
    }
  }

  it('① 与同步批量同一套校验：不写本地收件箱，把带 topic/hopDepth 的输入交给发布器', async () => {
    const svc = service()
    const { publisher, calls } = fakePublisher()
    const result = await svc.enqueueInboxBatch(
      USER_A,
      teamId,
      [
        {
          toMember: { memberKind: 'agent', memberId: AGENT_C },
          kind: 'message',
          payload: { text: '异步一' },
          idempotencyKey: 'async-1',
          topic: 'team:alpha',
          hopDepth: 2,
        },
        {
          toMember: { memberKind: 'agent', memberId: AGENT_D },
          kind: 'message',
          payload: { text: '异步二' },
          idempotencyKey: 'async-2',
        },
      ],
      undefined,
      publisher,
    )
    expect(result).toMatchObject({ total: 2, inserted: 2, duplicated: 0 })
    expect(calls.queued).toBe(1)
    expect(calls.publish).toBe(1)
    expect(calls.inputs[0]).toMatchObject({ topic: 'team:alpha', hopDepth: 2 })
    expect(calls.inputs[1]).not.toHaveProperty('topic')
    expect(mocks.inbox).toHaveLength(0)
    expect(mocks.calls.batch).toBe(0)
  })

  it('② hopDepth 超过 3 直接 400 MESSAGE_HOP_DEPTH_EXCEEDED，发布器一次都不调', async () => {
    const svc = service()
    const { publisher, calls } = fakePublisher()
    const error = await svc
      .enqueueInboxBatch(
        USER_A,
        teamId,
        [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            kind: 'message',
            payload: { text: '越界' },
            idempotencyKey: 'hop-4',
            hopDepth: 4,
          },
        ],
        undefined,
        publisher,
      )
      .catch((e) => e)
    expect(error).toMatchObject({ statusCode: 400, code: 'MESSAGE_HOP_DEPTH_EXCEEDED' })
    expect(calls.publish).toBe(0)
  })

  it('③ 发布器异常时把刚预扣的发送者令牌退回（同批发两次只花一次配额）', async () => {
    const guard = createAgentTeamInboxGuard({
      senderLimit: 1,
      senderWindowMs: 60_000,
      recipientPendingLimit: 100,
    })
    const svc = createAgentTeamService({
      repo: mocks.repo as unknown as AgentTeamRepository,
      inboxGuard: guard,
    })
    const broken = {
      async publishInboxBatch(): Promise<never> {
        throw new Error('stream down')
      },
    }
    const first = await svc
      .enqueueInboxBatch(
        USER_A,
        teamId,
        [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            kind: 'message',
            payload: { text: '失败退款' },
            idempotencyKey: 'refund-1',
          },
        ],
        undefined,
        broken,
      )
      .catch((e) => e)
    expect(first).toBeInstanceOf(Error)
    const { publisher } = fakePublisher()
    const second = await svc.enqueueInboxBatch(
      USER_A,
      teamId,
      [
        {
          toMember: { memberKind: 'agent', memberId: AGENT_C },
          kind: 'message',
          payload: { text: '重试成功' },
          idempotencyKey: 'refund-2',
        },
      ],
      undefined,
      publisher,
    )
    expect(second.inserted).toBe(1)
  })

  it('④ 传输队列中已排队的条数计入收件人背压：已排 100 条再异步发 → 429，不扣令牌不发布', async () => {
    const guard = createAgentTeamInboxGuard({
      senderLimit: 100,
      senderWindowMs: 60_000,
      recipientPendingLimit: 100,
    })
    const svc = createAgentTeamService({
      repo: mocks.repo as unknown as AgentTeamRepository,
      inboxGuard: guard,
    })
    const { publisher, calls } = fakePublisher()
    publisher.countQueuedByRecipient = async () => new Map([[`agent:${AGENT_C}`, 100]])
    const error = await svc
      .enqueueInboxBatch(
        USER_A,
        teamId,
        [
          {
            toMember: { memberKind: 'agent', memberId: AGENT_C },
            kind: 'message',
            payload: { text: '压满了' },
            idempotencyKey: 'backpressure-1',
          },
        ],
        undefined,
        publisher,
      )
      .catch((e) => e)
    expect(error).toMatchObject({ statusCode: 429, code: 'INBOX_RECIPIENT_BACKPRESSURED' })
    expect(calls.publish).toBe(0)
  })
})
