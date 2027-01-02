// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { authenticate, getTeamTree, broadcastTree } = vi.hoisted(() => ({
  authenticate: vi.fn(),
  getTeamTree: vi.fn(),
  broadcastTree: vi.fn(),
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate,
  default: vi.fn(),
}))

vi.mock('../src/services/agent-team-service.js', () => ({
  AgentTeamError: class AgentTeamError extends Error {
    statusCode: number
    code: string
    details?: Record<string, unknown>
    constructor(
      statusCode: number,
      code: string,
      message: string,
      details?: Record<string, unknown>,
    ) {
      super(message)
      this.statusCode = statusCode
      this.code = code
      this.details = details
    }
  },
  AGENT_TEAM_INBOX_BATCH_MAX: 500,
  agentTeamService: {
    getTeamTree,
    broadcastTree,
  },
}))

import { AgentTeamError } from '../src/services/agent-team-service.js'
import { agentTeamRoutes } from '../src/routes/agent-team.js'

const TEAM_ID = '11111111-1111-4111-8111-111111111111'
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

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
  getTeamTree.mockResolvedValue({
    team: {
      id: TEAM_ID,
      ownerId: USER,
      name: '总部',
      status: 'active',
      parentTeamId: null,
      depth: 0,
      path: `/${TEAM_ID}`,
      createdAt: '2027-01-01T00:00:00.000Z',
      dissolvedAt: null,
    },
    memberCount: 3,
    childCount: 1,
    children: [
      {
        team: {
          id: '22222222-2222-4222-8222-222222222222',
          ownerId: USER,
          name: '增长组',
          status: 'active',
          parentTeamId: TEAM_ID,
          depth: 1,
          path: `/${TEAM_ID}/22222222-2222-4222-8222-222222222222`,
          createdAt: '2027-01-01T00:01:00.000Z',
          dissolvedAt: null,
        },
        memberCount: 4,
      },
    ],
  })
  broadcastTree.mockResolvedValue({
    rootTeamId: TEAM_ID,
    teamCount: 2,
    total: 5,
    inserted: 5,
    duplicated: 0,
  })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('AT6-P2-01 团队树公共 API', () => {
  it('GET /agent-teams/:id/tree 返回本团队与直接子团队', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `/agent-teams/${TEAM_ID}/tree` })
    expect(res.statusCode).toBe(200)
    const data = res.json().data
    expect(data.team.name).toBe('总部')
    expect(data.memberCount).toBe(3)
    expect(data.childCount).toBe(1)
    expect(data.children[0]).toMatchObject({ memberCount: 4, team: { name: '增长组', depth: 1 } })
    expect(getTeamTree).toHaveBeenCalledWith(USER, TEAM_ID)
  })

  it('GET /agent-teams/:id/tree 把非成员 403 按统一错误包返回', async () => {
    getTeamTree.mockRejectedValueOnce(
      new AgentTeamError(403, 'NOT_TEAM_MEMBER', '不是这个团队的成员'),
    )
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `/agent-teams/${TEAM_ID}/tree` })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({ code: 403, errorCode: 'NOT_TEAM_MEMBER' })
  })

  it('POST /agent-teams/:id/broadcast-tree 把正文与幂等键交给服务层', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/agent-teams/${TEAM_ID}/broadcast-tree`,
      payload: { text: '  全员下午三点同步进度  ', idempotencyKey: 'broadcast-1' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({
      rootTeamId: TEAM_ID,
      teamCount: 2,
      total: 5,
      inserted: 5,
      duplicated: 0,
    })
    expect(broadcastTree).toHaveBeenCalledWith(USER, TEAM_ID, {
      text: '全员下午三点同步进度',
      idempotencyKey: 'broadcast-1',
    })
  })

  it('POST /agent-teams/:id/broadcast-tree 非 lead 403 原样下行', async () => {
    broadcastTree.mockRejectedValueOnce(
      new AgentTeamError(403, 'NOT_TEAM_LEAD', '只有团队负责人可以全树广播'),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/agent-teams/${TEAM_ID}/broadcast-tree`,
      payload: { text: '同步', idempotencyKey: 'broadcast-2' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json()).toMatchObject({ code: 403, errorCode: 'NOT_TEAM_LEAD' })
  })

  it('空正文不会进入服务层', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/agent-teams/${TEAM_ID}/broadcast-tree`,
      payload: { text: '   ', idempotencyKey: 'broadcast-3' },
    })
    expect(res.statusCode).not.toBe(200)
    expect(broadcastTree).not.toHaveBeenCalled()
  })
})
