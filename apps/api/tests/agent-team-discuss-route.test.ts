// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const {
  authenticate,
  dispatchTeamDiscussion,
  dispatchTeamMessage,
  getTeam,
  sendInbox,
  markInboxRead,
} = vi.hoisted(() => ({
  authenticate: vi.fn(),
  dispatchTeamDiscussion: vi.fn(),
  dispatchTeamMessage: vi.fn(),
  getTeam: vi.fn(),
  sendInbox: vi.fn(),
  markInboxRead: vi.fn(),
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate,
  default: vi.fn(),
}))

vi.mock('../src/services/agent-team-dispatch.js', () => ({
  DISCUSSION_ROUNDS: 2,
  dispatchTeamDiscussion,
  dispatchTeamMessage,
}))

vi.mock('../src/services/agent-team-service.js', () => ({
  AgentTeamError: class AgentTeamError extends Error {},
  AGENT_TEAM_INBOX_BATCH_MAX: 500,
  agentTeamService: {
    getTeam,
    sendInbox,
    markInboxRead,
  },
}))

import { agentTeamRoutes } from '../src/routes/agent-team.js'

const TEAM_ID = '11111111-1111-4111-8111-111111111111'
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function teamWithAgents(agentIds: string[]) {
  return {
    team: { id: TEAM_ID, ownerId: USER, name: '增长小队', status: 'active' },
    members: [
      { id: 'm1', teamId: TEAM_ID, memberKind: 'human', memberId: USER, role: 'lead' },
      ...agentIds.map((id, index) => ({
        id: `a-${index}`,
        teamId: TEAM_ID,
        memberKind: 'agent',
        memberId: id,
        role: 'member',
      })),
    ],
  }
}

async function buildApp() {
  const app = Fastify({ logger: false })
  await app.register(agentTeamRoutes)
  await app.ready()
  return app
}

beforeEach(() => {
  vi.clearAllMocks()
  authenticate.mockImplementation(async (request: { userId?: string }) => {
    request.userId = USER
  })
  getTeam.mockResolvedValue(teamWithAgents(['agent-a', 'agent-b']))
  sendInbox.mockResolvedValue({
    entry: { id: 'entry-1' },
    duplicated: false,
  })
  markInboxRead.mockResolvedValue({ id: 'entry-1', readAt: new Date() })
  dispatchTeamDiscussion.mockResolvedValue({ state: 'completed' })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('POST /agent-teams/:id/discuss 全队研讨', () => {
  it('投给全队并启动两轮研讨，任务原文记在自己收件箱且标已读', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/agent-teams/${TEAM_ID}/discuss`,
      payload: { text: '把本周增长方案一起讨论清楚', idempotencyKey: 'discuss-1' },
    })
    expect(res.statusCode).toBe(200)
    const data = res.json().data
    expect(data.discussion).toEqual({ state: 'pending', agents: 2, rounds: 2 })
    expect(sendInbox).toHaveBeenCalledWith(
      USER,
      TEAM_ID,
      expect.objectContaining({
        toMember: { memberKind: 'human', memberId: USER },
        idempotencyKey: 'discuss:discuss-1',
        payload: { text: '把本周增长方案一起讨论清楚', scope: 'team-discussion' },
      }),
    )
    expect(markInboxRead).toHaveBeenCalledWith(USER, TEAM_ID, 'entry-1')
    await vi.waitFor(() => expect(dispatchTeamDiscussion).toHaveBeenCalled())
    expect(dispatchTeamDiscussion.mock.calls[0]?.[0]).toMatchObject({
      actorUserId: USER,
      teamId: TEAM_ID,
      agentIds: ['agent-a', 'agent-b'],
      text: '把本周增长方案一起讨论清楚',
      sourceEntryId: 'entry-1',
      rounds: 2,
    })
    await app.close()
  })

  it('团队里不足 2 个智能体时明确跳过，不假装开了研讨', async () => {
    getTeam.mockResolvedValue(teamWithAgents(['agent-a']))
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/agent-teams/${TEAM_ID}/discuss`,
      payload: { text: '任务', idempotencyKey: 'discuss-2' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.discussion).toMatchObject({ state: 'skipped', agents: 1 })
    expect(sendInbox).not.toHaveBeenCalled()
    expect(dispatchTeamDiscussion).not.toHaveBeenCalled()
    await app.close()
  })

  it('同一幂等键重复提交时不重复执行', async () => {
    sendInbox.mockResolvedValue({ entry: { id: 'entry-1' }, duplicated: true })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/agent-teams/${TEAM_ID}/discuss`,
      payload: { text: '任务', idempotencyKey: 'discuss-3' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.discussion).toMatchObject({ state: 'skipped', agents: 2 })
    expect(dispatchTeamDiscussion).not.toHaveBeenCalled()
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
