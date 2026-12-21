// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const mocks = vi.hoisted(() => ({
  getLimit: vi.fn(),
  listAccounts: vi.fn(),
  listQuotas: vi.fn(),
  listGroups: vi.fn(),
  fullAccess: vi.fn(),
  resetCodex: vi.fn(),
  statusline: vi.fn(),
}))

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: { headers: Record<string, string>; apiKey?: unknown }) => {
    if (request.headers.authorization !== 'Bearer test') return
    request.apiKey = {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test',
      permissions: [],
      allowedModels: null,
    }
  },
}))

vi.mock('../src/services/relay-magpie-remote-serving.js', () => {
  class MagpieGatewayApiError extends Error {
    statusCode: number
    code: string
    constructor(message: string, statusCode: number, code: string) {
      super(message)
      this.statusCode = statusCode
      this.code = code
    }
  }
  return {
    MagpieGatewayApiError,
    getMagpieLimitStatus: mocks.getLimit,
    listMagpieAccountsForCaller: mocks.listAccounts,
    listMagpieQuotasForCaller: mocks.listQuotas,
    listMagpieRoutingGroupsForCaller: mocks.listGroups,
    assertMagpieFullAccess: mocks.fullAccess,
    resetCodexQuotaForCaller: mocks.resetCodex,
    getMagpieStatuslineForCaller: mocks.statusline,
    quotaRefreshDecision: (prev: number | undefined, now: number) =>
      typeof prev !== 'number' || now - prev >= 30_000 ? 'refresh' : 'throttled',
  }
})

import v1MagpieRemoteRoutes from '../src/routes/v1-magpie-remote.js'

describe('Magpie 远端只读接口 HTTP', () => {
  const api = Fastify({ logger: false })

  beforeAll(async () => {
    await api.register(v1MagpieRemoteRoutes)
    await api.ready()
  })

  afterAll(async () => {
    await api.close()
  })

  beforeEach(() => {
    mocks.getLimit.mockReset()
    mocks.listAccounts.mockReset()
    mocks.listQuotas.mockReset()
    mocks.listGroups.mockReset()
    mocks.fullAccess.mockReset()
    mocks.resetCodex.mockReset()
    mocks.statusline.mockReset()
  })

  it('GET limit 返回 Key 自身限额，未带 Key 401，响应 no-store', async () => {
    mocks.getLimit.mockResolvedValue({ full: true, limits: [] })
    const res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/limit',
      headers: { authorization: 'Bearer test' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json()).toEqual({ full: true, limits: [] })
    expect(mocks.getLimit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'key-1', userId: 'user-1' }),
    )

    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/limit' })
    expect(anon.statusCode).toBe(401)
    expect(anon.json()).toMatchObject({ error: 'gateway_key_required' })
  })

  it('GET accounts 传递 provider 与 models=1 选项，405 不适用', async () => {
    mocks.listAccounts.mockResolvedValue([{ provider: 'acme', id: 'a1', pin: 'acme/a1' }])
    const res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/accounts?provider=acme&models=1',
      headers: { authorization: 'Bearer test' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual([{ provider: 'acme', id: 'a1', pin: 'acme/a1' }])
    expect(mocks.listAccounts).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'key-1' }),
      expect.objectContaining({ provider: 'acme', includeModels: true }),
    )
  })

  it('quotas 受限返回 403 gateway_key_held，cards/refresh 正常回包', async () => {
    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.listQuotas.mockRejectedValueOnce(
      new MagpieGatewayApiError('配额不可见', 403, 'gateway_key_held'),
    )
    const denied = await api.inject({
      method: 'GET',
      url: '/v1/magpie/quotas',
      headers: { authorization: 'Bearer test' },
    })
    expect(denied.statusCode).toBe(403)
    expect(denied.json()).toMatchObject({ error: 'gateway_key_held', code: 403 })

    mocks.listQuotas.mockResolvedValue([{ id: 'acme/a1', kind: 'subscription' }])
    const cards = await api.inject({
      method: 'GET',
      url: '/v1/magpie/quotas/cards',
      headers: { authorization: 'Bearer test' },
    })
    expect(cards.statusCode).toBe(200)
    expect(cards.headers['cache-control']).toBe('no-store')
    expect(cards.json()).toEqual([{ id: 'acme/a1', kind: 'subscription' }])

    mocks.listQuotas.mockResolvedValue([{ id: 'acme/k1', kind: 'key' }])
    const refresh = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/refresh',
      headers: { authorization: 'Bearer test' },
      payload: { id: 'acme/k1' },
    })
    expect(refresh.statusCode).toBe(200)
    expect(refresh.json()).toEqual({
      refreshed: true,
      cards: [{ id: 'acme/k1', kind: 'key' }],
    })
    const throttled = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/refresh',
      headers: { authorization: 'Bearer test' },
      payload: { id: 'acme/k1' },
    })
    expect(throttled.statusCode).toBe(200)
    expect(throttled.json()).toEqual({
      refreshed: false,
      throttled: true,
      cards: [{ id: 'acme/k1', kind: 'key' }],
    })
    mocks.listQuotas.mockResolvedValue([{ id: 'acme/k1', kind: 'key' }])
    const forbidden = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/refresh',
      headers: { authorization: 'Bearer test' },
      payload: { id: 'beta/ungranted' },
    })
    expect(forbidden.statusCode).toBe(403)
    expect(forbidden.json()).toMatchObject({ error: 'gateway_key_held' })
  })

  it('GET routing-groups 返回调用者可见路由组且 no-store，未带 Key 401', async () => {
    mocks.listGroups.mockResolvedValue([
      {
        id: 'daily',
        slug: 'daily',
        displayName: '日常',
        strategy: 'order',
        enabled: true,
        members: [],
      },
    ])
    const res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/routing-groups',
      headers: { authorization: 'Bearer test' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json()).toEqual([
      {
        id: 'daily',
        slug: 'daily',
        displayName: '日常',
        strategy: 'order',
        enabled: true,
        members: [],
      },
    ])
    expect(mocks.listGroups).toHaveBeenCalledWith(expect.objectContaining({ id: 'key-1' }))
    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/routing-groups' })
    expect(anon.statusCode).toBe(401)
  })

  it('update 与 update-push 要求完整权限、拒绝浏览器并如实回答 unsupported/source', async () => {
    mocks.fullAccess.mockResolvedValueOnce(undefined)
    const ok = await api.inject({
      method: 'POST',
      url: '/v1/magpie/update?version=2.0.0',
      headers: { authorization: 'Bearer test' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json()).toEqual({ code: 'unsupported', why: 'source' })
    expect(mocks.fullAccess).toHaveBeenCalledWith(expect.objectContaining({ id: 'key-1' }))

    const browser = await api.inject({
      method: 'POST',
      url: '/v1/magpie/update',
      headers: { authorization: 'Bearer test', origin: 'https://evil.example' },
    })
    expect(browser.statusCode).toBe(403)
    expect(browser.json()).toMatchObject({ error: 'browser_forbidden' })

    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.fullAccess.mockRejectedValueOnce(
      new MagpieGatewayApiError('只读 Key', 403, 'gateway_key_read_only'),
    )
    const readOnly = await api.inject({
      method: 'POST',
      url: '/v1/magpie/update-push',
      headers: { authorization: 'Bearer test' },
      payload: { version: '2.0.0' },
    })
    expect(readOnly.statusCode).toBe(403)
    expect(readOnly.json()).toMatchObject({ error: 'gateway_key_read_only' })
  })

  it('codex-reset 传递账号与 credit、未带 Key 401、服务错误码原样返回', async () => {
    mocks.resetCodex.mockResolvedValueOnce({ code: 'no_credit' })
    const ok = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/codex-reset?user=u%40example.com&credit=c1',
      headers: { authorization: 'Bearer test' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json()).toEqual({ code: 'no_credit' })
    expect(mocks.resetCodex).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'key-1' }),
      'u@example.com',
      'c1',
    )

    const anon = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/codex-reset?user=u%40example.com',
    })
    expect(anon.statusCode).toBe(401)
    expect(anon.json()).toMatchObject({ error: 'gateway_key_required' })

    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.resetCodex.mockRejectedValueOnce(
      new MagpieGatewayApiError('缺少账号', 400, 'codex_reset_user_required'),
    )
    const missing = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/codex-reset',
      headers: { authorization: 'Bearer test' },
    })
    expect(missing.statusCode).toBe(400)
    expect(missing.json()).toMatchObject({ error: 'codex_reset_user_required' })

    mocks.resetCodex.mockRejectedValueOnce(
      new MagpieGatewayApiError('正在处理', 409, 'codex_reset_in_progress'),
    )
    const conflict = await api.inject({
      method: 'POST',
      url: '/v1/magpie/quotas/codex-reset',
      headers: { authorization: 'Bearer test' },
      payload: { user: 'u@example.com' },
    })
    expect(conflict.statusCode).toBe(409)
    expect(conflict.json()).toMatchObject({ error: 'codex_reset_in_progress' })
  })

  it('statusline GET/POST 返回纯文本，format=json 返回结构化并透传 only', async () => {
    const payload = {
      text: 'claude acct 5h 12% 7d 33%',
      model: null,
      accounts: [{ id: 'claude/a1', provider: 'claude' }],
    }
    mocks.statusline.mockResolvedValue(payload)
    const plain = await api.inject({
      method: 'GET',
      url: '/v1/magpie/statusline?only=claude',
      headers: { authorization: 'Bearer test' },
    })
    expect(plain.statusCode).toBe(200)
    expect(plain.headers['content-type']).toContain('text/plain')
    expect(plain.body).toBe('claude acct 5h 12% 7d 33%\n')
    expect(mocks.statusline).toHaveBeenCalledWith(expect.objectContaining({ id: 'key-1' }), {
      only: ['claude'],
    })

    const structured = await api.inject({
      method: 'POST',
      url: '/v1/magpie/statusline?format=json',
      headers: { authorization: 'Bearer test' },
      payload: { only: 'claude,codex' },
    })
    expect(structured.statusCode).toBe(200)
    expect(structured.json()).toEqual(payload)
    expect(mocks.statusline).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'key-1' }), {
      only: ['claude', 'codex'],
    })

    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/statusline' })
    expect(anon.statusCode).toBe(401)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
