// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const {
  checkToken,
  dispatchTeamDiscussion,
  dispatchTeamMessage,
  getTeam,
  sendInbox,
  markInboxRead,
} = vi.hoisted(() => ({
  checkToken: vi.fn(),
  dispatchTeamDiscussion: vi.fn(),
  dispatchTeamMessage: vi.fn(),
  getTeam: vi.fn(),
  sendInbox: vi.fn(),
  markInboxRead: vi.fn(),
}))

vi.mock('../src/plugins/internal-service-token.js', () => ({
  checkInternalServiceToken: (...args: unknown[]) => checkToken(...args),
}))

vi.mock('../src/services/agent-team-dispatch.js', () => ({
  DISCUSSION_ROUNDS: 2,
  dispatchTeamMessage: (...args: unknown[]) => dispatchTeamMessage(...args),
  dispatchTeamDiscussion: (...args: unknown[]) => dispatchTeamDiscussion(...args),
}))

vi.mock('../src/services/agent-team-service.js', () => ({
  AgentTeamError: class AgentTeamError extends Error {
    code: string
    constructor(_status: number, code: string, message: string) {
      super(message)
      this.code = code
    }
  },
  agentTeamService: { getTeam, sendInbox, markInboxRead },
}))

import { agentTeamsInternalRoutes } from '../src/routes/agent-teams-internal.js'

const TEAM_ID = '11111111-1111-4111-8111-111111111111'
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function teamView(agentIds: string[]) {
  return {
    team: { id: TEAM_ID, ownerId: USER, name: '增长小队', status: 'active' },
    members: [
      {
        id: 'm1',
        teamId: TEAM_ID,
        memberKind: 'human',
        memberId: USER,
        role: 'lead',
        joinedAt: new Date(),
        leftAt: null,
      },
      ...agentIds.map((id, index) => ({
        id: `a-${index}`,
        teamId: TEAM_ID,
        memberKind: 'agent',
        memberId: id,
        role: 'member',
        joinedAt: new Date(),
        leftAt: null,
      })),
    ],
  }
}

async function buildApp() {
  const app = Fastify({ logger: false })
  await app.register(agentTeamsInternalRoutes, { prefix: '/api/internal/agent-teams' })
  await app.ready()
  return app
}

beforeEach(() => {
  vi.clearAllMocks()
  checkToken.mockImplementation(async (request: { userId?: string }) => {
    request.userId = USER
    return true
  })
  getTeam.mockResolvedValue(teamView(['agent-a', 'agent-b']))
  sendInbox.mockResolvedValue({
    entry: { id: 'entry-1', payload: { text: '任务' } },
    duplicated: false,
  })
  markInboxRead.mockResolvedValue({ id: 'entry-1' })
  dispatchTeamDiscussion.mockResolvedValue({ state: 'completed' })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('总管工具内部面 discuss 动作', () => {
  it('总管召集全队研讨：记下任务原文并异步启动，立即返回 pending', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: {
        action: 'discuss',
        teamId: TEAM_ID,
        text: '一起研讨本周增长方案',
        rounds: 1,
        idempotencyKey: 'master-1',
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.action).toBe('discuss')
    expect(res.json().data.result.discussion).toEqual({ state: 'pending', agents: 2, rounds: 1 })
    expect(sendInbox).toHaveBeenCalledWith(
      USER,
      TEAM_ID,
      expect.objectContaining({
        toMember: { memberKind: 'human', memberId: USER },
        idempotencyKey: 'discuss:master-1',
        payload: { text: '一起研讨本周增长方案', scope: 'team-discussion' },
      }),
    )
    await vi.waitFor(() => expect(dispatchTeamDiscussion).toHaveBeenCalled())
    expect(dispatchTeamDiscussion.mock.calls[0]?.[0]).toMatchObject({
      actorUserId: USER,
      teamId: TEAM_ID,
      agentIds: ['agent-a', 'agent-b'],
      text: '一起研讨本周增长方案',
      sourceEntryId: 'entry-1',
      rounds: 1,
    })
    await app.close()
  })

  it('队内智能体不足 2 个时明确跳过并告诉总管该怎么做', async () => {
    getTeam.mockResolvedValue(teamView(['agent-a']))
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'discuss', teamId: TEAM_ID, text: '任务' },
    })
    expect(res.statusCode).toBe(200)
    const discussion = res.json().data.result.discussion
    expect(discussion).toMatchObject({ state: 'skipped', agents: 1 })
    expect(String(discussion.reason)).toContain('dispatch=true')
    expect(sendInbox).not.toHaveBeenCalled()
    expect(dispatchTeamDiscussion).not.toHaveBeenCalled()
    await app.close()
  })

  it('同一幂等键重放时不重复召集研讨', async () => {
    sendInbox.mockResolvedValue({ entry: { id: 'entry-1' }, duplicated: true })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/internal/agent-teams/ops',
      payload: { action: 'discuss', teamId: TEAM_ID, text: '任务', idempotencyKey: 'master-2' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.result).toMatchObject({
      duplicated: true,
      discussion: { state: 'skipped', agents: 2 },
    })
    expect(dispatchTeamDiscussion).not.toHaveBeenCalled()
    await app.close()
  })
})
