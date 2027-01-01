// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 管理端 /api/admin/push/send 厂商路由回归（O51 真机验收实测）。
 *
 * 判据：device_tokens.push_provider 已记录为 huawei / huawei-harmony 的 token，
 * 管理员按 tokens 或 memberIds 发送时必须把 provider 带进 sendPushBatch；
 * 否则 HMS token 会被当作 FCM token 发送并被上游拒收。
 */
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const USER_ID = '00000000-0000-4000-8000-0000000000aa'

const { state, sendPushBatchMock, authenticateMock } = vi.hoisted(() => ({
  state: {
    selectRows: [] as Array<unknown[]>,
    selectReject: false,
    selectCalls: 0,
  },
  sendPushBatchMock: vi.fn(),
  authenticateMock: vi.fn(),
}))

vi.mock('../../db/index.js', () => {
  interface Chain {
    then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => Promise<unknown>
    from: () => Chain
    where: () => Chain
    limit: () => Chain
    orderBy: () => Chain
  }
  return {
    db: {
      execute: vi.fn(async () => []),
      select: vi.fn(() => {
        const chain: Chain = {
          from: () => chain,
          where: () => chain,
          limit: () => chain,
          orderBy: () => chain,
          then: (resolve, reject) => {
            state.selectCalls += 1
            if (state.selectReject)
              return Promise.reject(new Error('db down')).then(resolve, reject)
            return Promise.resolve(state.selectRows.shift() ?? []).then(resolve, reject)
          },
        }
        return chain
      }),
      update: vi.fn(() => ({
        set: () => ({
          where: () => Promise.resolve([]),
        }),
      })),
    },
  }
})

vi.mock('../../plugins/auth.js', () => ({
  authenticate: authenticateMock,
  checkAuth: vi.fn(async () => true),
}))
vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async () => true),
}))
vi.mock('../../services/push-provider.js', () => ({
  sendPushBatch: sendPushBatchMock,
  detectPushProvider: vi.fn(() => 'fcm'),
  isHuaweiPushConfigured: vi.fn(() => true),
  isHuaweiHarmonyPushConfigured: vi.fn(() => true),
}))

import { adminPushRoutes } from '../push.js'

const AUTH_HEADERS = { authorization: 'Bearer mock-access-token' }

describe('POST /admin/push/send 携带注册厂商路由', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(adminPushRoutes, { prefix: '/api/admin' })
    await app.ready()
  })

  beforeEach(() => {
    state.selectRows.length = 0
    state.selectReject = false
    state.selectCalls = 0
    authenticateMock.mockImplementation(async (request: { userId?: string }) => {
      request.userId = USER_ID
    })
    sendPushBatchMock.mockReset()
    sendPushBatchMock.mockImplementation(
      async (targets: Array<{ token: string; provider?: string }>) =>
        targets.map((t) => ({ provider: t.provider ?? 'fcm', success: true })),
    )
  })

  it('tokens 分支：按 device_tokens.push_provider 还原华为 provider，未登记 token 保持自动分流', async () => {
    state.selectRows.push([
      { token: 'hw-token', pushProvider: 'huawei' },
      { token: 'fcm-token', pushProvider: 'fcm' },
      { token: 'harm-token', pushProvider: 'huawei-harmony' },
    ])

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/push/send',
      headers: AUTH_HEADERS,
      body: { title: 't', body: 'b', tokens: ['hw-token', 'fcm-token', 'harm-token', 'unknown'] },
    })

    expect(res.statusCode).toBe(200)
    const [targets] = sendPushBatchMock.mock.calls[0] as Array<Array<Record<string, string>>>
    expect(targets).toEqual([
      { token: 'hw-token', provider: 'huawei' },
      { token: 'fcm-token' },
      { token: 'harm-token', provider: 'huawei-harmony' },
      { token: 'unknown' },
    ])
    expect(res.json().data.results.map((r: { provider: string }) => r.provider)).toEqual([
      'huawei',
      'fcm',
      'huawei-harmony',
      'fcm',
    ])
  })

  it('memberIds 分支：按设备行 push_provider 携带华为 provider', async () => {
    state.selectRows.push([
      { token: 'hw-token', userId: USER_ID, pushProvider: 'huawei' },
      { token: 'fcm-token', userId: USER_ID, pushProvider: 'fcm' },
      { token: 'harm-token', userId: USER_ID, pushProvider: 'huawei-harmony' },
    ])
    state.selectRows.push([])

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/push/send',
      headers: AUTH_HEADERS,
      body: { title: 't', body: 'b', memberIds: [USER_ID] },
    })

    expect(res.statusCode).toBe(200)
    const [targets] = sendPushBatchMock.mock.calls[0] as Array<Array<Record<string, string>>>
    expect(targets).toEqual([
      { token: 'hw-token', provider: 'huawei' },
      { token: 'fcm-token' },
      { token: 'harm-token', provider: 'huawei-harmony' },
    ])
    expect(res.json().data.total).toBe(3)
  })

  it('tokens 分支显式传 category 时原样进入 PushMessage，非法值直接 400', async () => {
    state.selectRows.push([{ token: 'hw-token', pushProvider: 'huawei' }])
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/push/send',
      headers: AUTH_HEADERS,
      body: { title: '任务待处理', body: '请审批调课申请', tokens: ['hw-token'], category: 'WORK' },
    })
    expect(res.statusCode).toBe(200)
    const [, message] = sendPushBatchMock.mock.calls[0] as Array<Record<string, unknown>>
    expect(message?.category).toBe('WORK')

    const bad = await app.inject({
      method: 'POST',
      url: '/api/admin/push/send',
      headers: AUTH_HEADERS,
      body: { title: 't', body: 'b', tokens: ['hw-token'], category: 'VOIP' },
    })
    expect(bad.statusCode).toBe(400)
  })

  it('tokens 分支查库失败：只告警并回落旧自动分流，不阻断发送', async () => {
    state.selectReject = true
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/push/send',
      headers: AUTH_HEADERS,
      body: { title: 't', body: 'b', tokens: ['hw-token'] },
    })

    expect(res.statusCode).toBe(200)
    const [targets] = sendPushBatchMock.mock.calls[0] as Array<Array<Record<string, string>>>
    expect(targets).toEqual([{ token: 'hw-token' }])
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })
})
