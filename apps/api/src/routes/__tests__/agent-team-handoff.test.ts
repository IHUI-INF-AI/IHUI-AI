// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 公开 handoff 路由（2027-01-02）：sha256 可省略，fromMember 缺省为当前登录人，
 * 非法摘要本地 400，服务错误原样映射 status/errorCode。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../plugins/require-route-auth.js', () => ({
  requireRouteAuth: async (request: { userId?: string }) => {
    request.userId = 'user-1'
    return undefined
  },
}))

import { agentTeamService } from '../../services/agent-team-service.js'
import { agentTeamRoutes } from '../agent-team.js'

const TEAM_ID = '11111111-1111-4111-8111-111111111111'

async function buildApp() {
  const app = Fastify()
  app.setErrorHandler((err, _request, reply) => {
    const issues = (err as { issues?: unknown }).issues
    if (Array.isArray(issues)) {
      return reply.status(400).send({ code: 400, message: '参数非法', details: issues })
    }
    return reply
      .status(500)
      .send({ code: 500, message: (err as { message?: string }).message ?? 'error' })
  })
  await app.register(agentTeamRoutes, { prefix: '/api' })
  return app
}

describe('POST /api/agent-teams/:id/handoffs', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('省略 sha256 与 fromMember 时默认当前登录人转交真实产物', async () => {
    const spy = vi.spyOn(agentTeamService, 'handoff').mockResolvedValue({
      id: 'inbox-1',
      duplicate: false,
    } as never)
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/agent-teams/${TEAM_ID}/handoffs`,
      payload: {
        artifactPath: '  reports/final.md  ',
        toMember: { memberKind: 'agent', memberId: 'writer' },
        idempotencyKey: 'handoff_k1',
      },
    })

    expect(res.statusCode).toBe(200)
    expect(spy).toHaveBeenCalledWith('user-1', TEAM_ID, {
      artifactPath: 'reports/final.md',
      toMember: { memberKind: 'agent', memberId: 'writer' },
      idempotencyKey: 'handoff_k1',
      fromMember: { memberKind: 'human', memberId: 'user-1' },
    })
    await app.close()
  })

  it('sha256 非法时 400 且不调用服务', async () => {
    const spy = vi.spyOn(agentTeamService, 'handoff')
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/agent-teams/${TEAM_ID}/handoffs`,
      payload: {
        artifactPath: 'reports/final.md',
        sha256: 'abc123',
        toMember: { memberKind: 'agent', memberId: 'writer' },
        idempotencyKey: 'handoff_k2',
      },
    })
    expect(res.statusCode).toBe(400)
    expect(spy).not.toHaveBeenCalled()
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
