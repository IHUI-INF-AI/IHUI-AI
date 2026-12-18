// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管协作团队内部操作面：鉴权、动作映射、两段式解散。
 *
 * 票面校验用 mock 替身，只验路由自己的判序；真实票面契约由
 * `internal-service-ticket` 与 ai-service 的快照测试各自钉住。
 */

import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { checkInternalServiceToken } = vi.hoisted(() => ({
  checkInternalServiceToken: vi.fn(),
}))

// 派单是跨服务真实调用(API→ai-service),这里只验路由自己的判序:该派时派一次、不该派时零次。
const { dispatchTeamMessage, dispatchTeamDiscussion } = vi.hoisted(() => ({
  dispatchTeamMessage: vi.fn(),
  dispatchTeamDiscussion: vi.fn(),
}))

vi.mock('../src/plugins/internal-service-token.js', () => ({
  checkInternalServiceToken: (...args: unknown[]) => checkInternalServiceToken(...args),
}))

vi.mock('../src/services/agent-team-dispatch.js', () => ({
  DISCUSSION_ROUNDS: 2,
  dispatchTeamMessage: (...args: unknown[]) => dispatchTeamMessage(...args),
  dispatchTeamDiscussion: (...args: unknown[]) => dispatchTeamDiscussion(...args),
}))

import { agentTeamsInternalRoutes } from '../src/routes/agent-teams-internal.js'
import { agentTeamService } from '../src/services/agent-team-service.js'

const TEAM = {
  id: '11111111-1111-4111-8111-111111111111',
  ownerId: 'user-1',
  name: '内容组',
  status: 'active',
  createdAt: new Date('2026-12-08T00:00:00.000Z'),
  dissolvedAt: null,
}

function member(memberId: string) {
  return {
    id: 'member-1',
    teamId: TEAM.id,
    memberKind: 'human',
    memberId,
    role: 'lead',
    joinedAt: new Date('2026-12-08T00:00:00.000Z'),
    leftAt: null,
  }
}

async function buildApp() {
  const app = Fastify()
  await app.register(agentTeamsInternalRoutes, { prefix: '/api/internal/agent-teams' })
  await app.ready()
  return app
}

beforeEach(() => {
  checkInternalServiceToken.mockImplementation(async (request: { userId?: string }) => {
    request.userId = 'user-1'
    return true
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  checkInternalServiceToken.mockReset()
  dispatchTeamMessage.mockReset()
  dispatchTeamDiscussion.mockReset()
})

describe('agent-teams internal ops', () => {
  it('无内部票时拒绝，且不触达服务层', async () => {
    checkInternalServiceToken.mockImplementationOnce(
      async (
        _request: unknown,
        reply: { status: (code: number) => { send: (body: unknown) => void } },
      ) => {
        reply.status(401).send({ code: 401, message: '请先登录' })
        return false
      },
    )
    const list = vi.spyOn(agentTeamService, 'listTeams')
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'list' },
    })

    expect(response.statusCode).toBe(401)
    expect(list).not.toHaveBeenCalled()
    await app.close()
  })

  it('list 只回团队摘要与成员数', async () => {
    const list = vi
      .spyOn(agentTeamService, 'listTeams')
      .mockResolvedValue([{ team: TEAM, memberCount: 3 }] as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'list', includeDissolved: true, limit: 10 },
    })

    expect(response.statusCode).toBe(200)
    expect(list).toHaveBeenCalledWith('user-1', { includeDissolved: true, limit: 10 })
    expect(response.json().data.result.items[0]).toMatchObject({
      id: TEAM.id,
      name: '内容组',
      memberCount: 3,
    })
    await app.close()
  })

  it('add_member 与 remove_member 透传成员身份', async () => {
    const added = {
      ...member('agent-1'),
      memberKind: 'agent',
      role: 'member',
    }
    const add = vi.spyOn(agentTeamService, 'addMember').mockResolvedValue(added as never)
    const remove = vi.spyOn(agentTeamService, 'removeMember').mockResolvedValue({
      ...added,
      leftAt: new Date('2026-12-08T00:05:00.000Z'),
    } as never)
    const app = await buildApp()

    const addResponse = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'add_member',
        teamId: TEAM.id,
        memberKind: 'agent',
        memberId: 'agent-1',
        role: 'member',
      },
    })
    const removeResponse = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'remove_member',
        teamId: TEAM.id,
        memberKind: 'agent',
        memberId: 'agent-1',
      },
    })

    expect(addResponse.statusCode).toBe(200)
    expect(add).toHaveBeenCalledWith('user-1', TEAM.id, {
      memberKind: 'agent',
      memberId: 'agent-1',
      role: 'member',
    })
    expect(removeResponse.statusCode).toBe(200)
    expect(remove).toHaveBeenCalledWith('user-1', TEAM.id, {
      memberKind: 'agent',
      memberId: 'agent-1',
    })
    await app.close()
  })

  it('dissolve 不带 confirm 只回预检，不真正解散', async () => {
    vi.spyOn(agentTeamService, 'getTeam').mockResolvedValue({
      team: TEAM,
      members: [member('user-1')],
    } as never)
    const dissolve = vi.spyOn(agentTeamService, 'dissolveTeam')
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'dissolve', teamId: TEAM.id },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().data.result.confirmRequired).toBe(true)
    expect(response.json().data.result.memberCount).toBe(1)
    expect(dissolve).not.toHaveBeenCalled()
    await app.close()
  })

  it('dissolve 带 confirm 才真正解散', async () => {
    vi.spyOn(agentTeamService, 'getTeam').mockResolvedValue({
      team: TEAM,
      members: [member('user-1')],
    } as never)
    const dissolve = vi.spyOn(agentTeamService, 'dissolveTeam').mockResolvedValue({
      ...TEAM,
      status: 'dissolved',
      dissolvedAt: new Date('2026-12-08T00:01:00.000Z'),
    } as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'dissolve', teamId: TEAM.id, confirm: true },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().data.result.dissolved).toBe(true)
    expect(dissolve).toHaveBeenCalledWith('user-1', TEAM.id)
    await app.close()
  })

  it('list_inbox 不给收件人时看全团队流水', async () => {
    const entry = {
      id: '22222222-2222-4222-8222-222222222222',
      teamId: TEAM.id,
      fromMemberKind: 'human',
      fromMemberId: 'user-1',
      toMemberKind: 'agent',
      toMemberId: 'agent-1',
      kind: 'message',
      payload: { text: '把周报框架先搭出来' },
      readAt: null,
      createdAt: new Date('2026-12-08T00:02:00.000Z'),
    }
    const listInbox = vi.spyOn(agentTeamService, 'listInbox').mockResolvedValue([entry] as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'list_inbox', teamId: TEAM.id },
    })

    expect(response.statusCode).toBe(200)
    expect(listInbox).toHaveBeenCalledWith('user-1', TEAM.id, undefined)
    expect(response.json().data.result).toMatchObject({
      total: 1,
      entries: [{ kind: 'message', text: '把周报框架先搭出来', read: false }],
    })
    await app.close()
  })

  it('send_message 以当前登录人为发件人，并带默认幂等键', async () => {
    const entry = {
      id: '33333333-3333-4333-8333-333333333333',
      teamId: TEAM.id,
      fromMemberKind: 'human',
      fromMemberId: 'user-1',
      toMemberKind: 'agent',
      toMemberId: 'agent-1',
      kind: 'message',
      payload: { text: '开始吧' },
      readAt: null,
      createdAt: new Date('2026-12-08T00:03:00.000Z'),
    }
    const send = vi
      .spyOn(agentTeamService, 'sendInbox')
      .mockResolvedValue({ entry, duplicated: false } as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'send_message',
        teamId: TEAM.id,
        toMemberKind: 'agent',
        toMemberId: 'agent-1',
        text: '开始吧',
      },
    })

    expect(response.statusCode).toBe(200)
    expect(send).toHaveBeenCalledTimes(1)
    const [, , input] = send.mock.calls[0] ?? []
    expect(input).toMatchObject({
      fromMember: { memberKind: 'human', memberId: 'user-1' },
      toMember: { memberKind: 'agent', memberId: 'agent-1' },
      kind: 'message',
      payload: { text: '开始吧' },
    })
    expect(String((input as { idempotencyKey: string }).idempotencyKey)).toMatch(/^tool_/)
    expect(response.json().data.result.duplicated).toBe(false)
    await app.close()
  })

  it('send_message 缺省不派单：只落库，一次都不调执行入口', async () => {
    const entry = {
      id: '33333333-3333-4333-8333-333333333334',
      teamId: TEAM.id,
      fromMemberKind: 'human',
      fromMemberId: 'user-1',
      toMemberKind: 'agent',
      toMemberId: 'agent-1',
      kind: 'message',
      payload: { text: '先记一笔' },
      readAt: null,
      createdAt: new Date('2026-12-08T00:04:00.000Z'),
    }
    vi.spyOn(agentTeamService, 'sendInbox').mockResolvedValue({ entry, duplicated: false } as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'send_message',
        teamId: TEAM.id,
        toMemberKind: 'agent',
        toMemberId: 'agent-1',
        text: '先记一笔',
      },
    })

    expect(response.statusCode).toBe(200)
    expect(dispatchTeamMessage).toHaveBeenCalledTimes(0)
    expect(response.json().data.result.dispatch).toBeUndefined()
    await app.close()
  })

  it('dispatch=true 时把这条正文派给收件智能体，并把结果带回', async () => {
    const entry = {
      id: '33333333-3333-4333-8333-333333333335',
      teamId: TEAM.id,
      fromMemberKind: 'human',
      fromMemberId: 'user-1',
      toMemberKind: 'agent',
      toMemberId: 'agent-1',
      kind: 'message',
      payload: { text: '把周报框架先搭出来' },
      readAt: null,
      createdAt: new Date('2026-12-08T00:05:00.000Z'),
    }
    vi.spyOn(agentTeamService, 'sendInbox').mockResolvedValue({ entry, duplicated: false } as never)
    dispatchTeamMessage.mockResolvedValue({ state: 'completed', entryId: 'reply-1' })
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'send_message',
        teamId: TEAM.id,
        toMemberKind: 'agent',
        toMemberId: 'agent-1',
        text: '把周报框架先搭出来',
        dispatch: true,
      },
    })

    expect(response.statusCode).toBe(200)
    expect(dispatchTeamMessage).toHaveBeenCalledTimes(1)
    expect(dispatchTeamMessage.mock.calls[0]?.[0]).toMatchObject({
      actorUserId: 'user-1',
      teamId: TEAM.id,
      agentId: 'agent-1',
      text: '把周报框架先搭出来',
      sourceEntryId: entry.id,
    })
    expect(response.json().data.result.dispatch).toEqual({ state: 'completed', entryId: 'reply-1' })
    await app.close()
  })

  it('dispatch=true 但收件人是人类时跳过执行，并明说原因', async () => {
    const entry = {
      id: '33333333-3333-4333-8333-333333333336',
      teamId: TEAM.id,
      fromMemberKind: 'human',
      fromMemberId: 'user-1',
      toMemberKind: 'human',
      toMemberId: 'user-1',
      kind: 'message',
      payload: { text: '备忘' },
      readAt: null,
      createdAt: new Date('2026-12-08T00:06:00.000Z'),
    }
    vi.spyOn(agentTeamService, 'sendInbox').mockResolvedValue({ entry, duplicated: false } as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'send_message',
        teamId: TEAM.id,
        toMemberKind: 'human',
        toMemberId: 'user-1',
        text: '备忘',
        dispatch: true,
      },
    })

    expect(response.statusCode).toBe(200)
    expect(dispatchTeamMessage).toHaveBeenCalledTimes(0)
    expect(response.json().data.result.dispatch).toMatchObject({ state: 'skipped' })
    await app.close()
  })

  it('mark_inbox_read 只透传 teamId 与 entryId', async () => {
    const entryId = '44444444-4444-4444-8444-444444444444'
    const entry = {
      id: entryId,
      teamId: TEAM.id,
      fromMemberKind: 'human',
      fromMemberId: 'user-1',
      toMemberKind: 'human',
      toMemberId: 'user-1',
      kind: 'system',
      payload: {},
      readAt: new Date('2026-12-08T00:04:00.000Z'),
      createdAt: new Date('2026-12-08T00:03:00.000Z'),
    }
    const mark = vi.spyOn(agentTeamService, 'markInboxRead').mockResolvedValue(entry as never)
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'mark_inbox_read', teamId: TEAM.id, entryId },
    })

    expect(response.statusCode).toBe(200)
    expect(mark).toHaveBeenCalledWith('user-1', TEAM.id, entryId)
    expect(response.json().data.result.entry.read).toBe(true)
    await app.close()
  })

  it('handoff 缺 sha256 时在路由层就拒绝，不触达服务层', async () => {
    const handoff = vi.spyOn(agentTeamService, 'handoff')
    const app = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'handoff',
        teamId: TEAM.id,
        toMemberKind: 'agent',
        toMemberId: 'agent-1',
        artifactPath: 'reports/weekly.md',
      },
    })

    expect(response.statusCode).toBeGreaterThanOrEqual(400)
    expect(handoff).not.toHaveBeenCalled()
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
