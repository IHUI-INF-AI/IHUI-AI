// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const spies = vi.hoisted(() => ({
  list: vi.fn(),
  start: vi.fn(),
  get: vi.fn(),
  cancel: vi.fn(),
  callback: vi.fn(),
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => undefined,
}))
vi.mock('../src/services/relay-magpie-signin.js', () => ({
  listMagpieSignInSessions: spies.list,
  startMagpieSignIn: spies.start,
  getMagpieSignInStatus: spies.get,
  cancelMagpieSignIn: spies.cancel,
  submitMagpieSignInCallback: spies.callback,
}))

import { MagpieAdminError } from '../src/services/relay-magpie-admin-auth.js'
import adminRelayMagpieSignInRoutes from '../src/routes/admin/relay-magpie-signin.js'

const pendingView = {
  id: 'signin_abc',
  agent: 'trae' as const,
  status: 'pending' as const,
  url: 'https://www.trae.cn/login',
  createdAt: '2026-12-21T00:00:00.000Z',
  expiresAt: '2026-12-21T00:10:00.000Z',
}

describe('Magpie 登录会话管理接口（真实 Fastify 注入）', () => {
  const server = Fastify({ logger: false })
  const userId = 'user-1'

  beforeAll(async () => {
    server.addHook('preHandler', async (request) => {
      ;(request as typeof request & { userId?: string }).userId = userId
    })
    await server.register(adminRelayMagpieSignInRoutes, { prefix: '/api/admin' })
    await server.ready()
  })
  afterAll(async () => {
    await server.close()
  })
  beforeEach(() => {
    for (const fn of Object.values(spies)) fn.mockReset()
  })

  it('列表与创建：no-store，缺 agent 400，服务错误映射状态码与 errorCode', async () => {
    spies.list.mockReturnValueOnce([])
    const list = await server.inject({ method: 'GET', url: '/api/admin/relay/magpie/signin' })
    expect(list.statusCode).toBe(200)
    expect(list.headers['cache-control']).toBe('no-store')
    expect(list.json().data.sessions).toEqual([])
    expect(spies.list).toHaveBeenCalledWith(userId, 20)

    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin',
      body: {},
    })
    expect(missing.statusCode).toBe(400)

    spies.start.mockRejectedValueOnce(
      new MagpieAdminError('平台号池未登记智能体', 400, 'signin_not_supported'),
    )
    const rejected = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin',
      body: { agent: 'claude' },
    })
    expect(rejected.statusCode).toBe(400)
    expect(rejected.json().errorCode).toBe('signin_not_supported')

    spies.start.mockResolvedValueOnce(pendingView)
    const created = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin',
      body: { agent: 'trae' },
    })
    expect(created.statusCode).toBe(200)
    expect(created.json().data.session).toEqual(pendingView)
    expect(spies.start).toHaveBeenCalledWith({ agent: 'trae' }, userId)
  })

  it('查询/取消/回调：错误映射、回调校验与成功回包均不回显凭据', async () => {
    spies.get.mockResolvedValueOnce({
      ...pendingView,
      status: 'expired',
      errorCode: 'signin_expired',
    })
    const expired = await server.inject({
      method: 'GET',
      url: '/api/admin/relay/magpie/signin/signin_abc',
    })
    expect(expired.statusCode).toBe(200)
    expect(expired.json().data.session.status).toBe('expired')

    spies.get.mockResolvedValueOnce({ ...pendingView, status: 'cancelled' })
    const cancelled = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin/signin_abc/cancel',
    })
    expect(cancelled.statusCode).toBe(200)
    expect(spies.cancel).toHaveBeenCalledWith('signin_abc', userId)
    expect(cancelled.json().data.session.status).toBe('cancelled')

    const badBody = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin/signin_abc/callback',
      body: { accounts: 'not-array' },
    })
    expect(badBody.statusCode).toBe(400)

    spies.callback.mockRejectedValueOnce(
      new MagpieAdminError('登录会话不存在：signin_x', 404, 'signin_not_found'),
    )
    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin/signin_x/callback',
      body: { account: { token: 'secret-token' } },
    })
    expect(missing.statusCode).toBe(404)
    expect(missing.json().errorCode).toBe('signin_not_found')
    expect(missing.body).not.toContain('secret-token')

    const done = {
      ...pendingView,
      status: 'succeeded' as const,
      result: {
        providerCode: 'trae' as const,
        total: 1,
        imported: 1,
        updated: 0,
        skipped: 0,
        failed: 0,
      },
    }
    spies.callback.mockResolvedValueOnce(done)
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie/signin/signin_abc/callback',
      body: { account: { token: 'secret-token', uid: 'u1' } },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.json().data.session.status).toBe('succeeded')
    expect(ok.body).not.toContain('secret-token')
    expect(spies.callback).toHaveBeenCalledWith(
      'signin_abc',
      { account: { token: 'secret-token', uid: 'u1' } },
      userId,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
