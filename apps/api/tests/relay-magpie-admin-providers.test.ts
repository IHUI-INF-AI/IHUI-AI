// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyRequest } from 'fastify'

const spies = vi.hoisted(() => ({
  auth: vi.fn(),
  listProviders: vi.fn(),
  providerAction: vi.fn(),
  keysAction: vi.fn(),
  loginUsage: vi.fn(),
  loginAction: vi.fn(),
  startSignIn: vi.fn(),
  getSignIn: vi.fn(),
  cancelSignIn: vi.fn(),
  callbackSignIn: vi.fn(),
}))

vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../src/services/relay-magpie-admin-auth.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, authenticateMagpieAdmin: spies.auth }
})
vi.mock('../src/services/relay-magpie-admin-providers.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listMagpieProvidersState: spies.listProviders,
    handleMagpieProviderAction: spies.providerAction,
  }
})
vi.mock('../src/services/relay-magpie-admin-keys.js', () => ({
  handleMagpieKeysAction: spies.keysAction,
}))
vi.mock('../src/services/relay-magpie-admin-logins.js', () => ({
  listMagpieLoginUsage: spies.loginUsage,
  handleMagpieLoginAction: spies.loginAction,
  startMagpieSignIn: spies.startSignIn,
  getMagpieSignInStatus: spies.getSignIn,
  cancelMagpieSignIn: spies.cancelSignIn,
  submitMagpieSignInCallback: spies.callbackSignIn,
}))
vi.mock('../src/services/relay-magpie-gateway-keys.js', () => ({
  listMagpieGatewayKeys: vi.fn(),
  getMagpieGatewayKey: vi.fn(),
  addMagpieGatewayKey: vi.fn(),
  rotateMagpieGatewayKey: vi.fn(),
  renameMagpieGatewayKey: vi.fn(),
  setMagpieGatewayKeyEnabled: vi.fn(),
  removeMagpieGatewayKey: vi.fn(),
  setMagpieGatewayKeyModels: vi.fn(),
  setMagpieGatewayKeyLimit: vi.fn(),
  setMagpieGatewayKeyListSetting: vi.fn(),
  listMagpieKeyModels: vi.fn(),
  listMagpieKeyMcp: vi.fn(),
}))
vi.mock('../src/services/relay-magpie-account-groups.js', () => ({
  listMagpieAccountGroups: vi.fn(),
  addMagpieAccountGroup: vi.fn(),
  setMagpieAccountGroup: vi.fn(),
  removeMagpieAccountGroup: vi.fn(),
  renameMagpieAccountGroup: vi.fn(),
}))
vi.mock('../src/services/relay-magpie-routing-order.js', () => ({
  readRoutingGroupOrder: vi.fn().mockResolvedValue([]),
  writeRoutingGroupOrder: vi.fn(),
}))
vi.mock('../src/services/relay-routing-group.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listRoutingGroups: vi.fn().mockResolvedValue([]),
  }
})

import { MagpieAdminError } from '../src/services/relay-magpie-admin-auth.js'
import { maskKeyValue } from '../src/services/relay-magpie-admin-providers.js'
import v1MagpieAdminRoutes from '../src/routes/v1-magpie-admin.js'

describe('Magpie Management API 供应商/Key/登录路由与掩码', () => {
  const server = Fastify({ logger: false })
  const authHeaders = { authorization: 'Bearer ihui_x.sk_y' }

  beforeAll(async () => {
    await server.register(v1MagpieAdminRoutes)
    await server.ready()
  })
  afterAll(async () => {
    await server.close()
  })
  beforeEach(() => {
    for (const fn of Object.values(spies)) fn.mockReset()
    spies.auth.mockImplementation(async (request: FastifyRequest) => {
      if (!request.headers.authorization) {
        throw new MagpieAdminError('需要网关 Key', 401, 'gateway_key_required')
      }
      return {
        keyId: 'k',
        userId: 'u',
        keyName: 'n',
        keyPrefix: 'p',
        scope: 'local',
        permissions: ['magpie:admin:local'],
      }
    })
  })

  it('密钥掩码只保留前四后四，短密钥全掩', () => {
    expect(maskKeyValue('sk-1234567890abcdef')).toBe('sk-1***cdef')
    expect(maskKeyValue('short')).toBe('***')
    expect(maskKeyValue('')).toBe('')
  })

  it('GET providers 与 POST provider/:action 分发', async () => {
    spies.listProviders.mockResolvedValue({
      providers: [{ id: 'deepseek' }],
      presets: [],
      excluded: [],
    })
    const list = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/providers',
      headers: authHeaders,
    })
    expect(list.statusCode).toBe(200)
    expect(list.headers['cache-control']).toBe('no-store')
    expect(list.json().providers[0].id).toBe('deepseek')

    spies.providerAction.mockResolvedValue({ providers: [], ok: true })
    const act = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/provider/save',
      headers: authHeaders,
      body: { id: 'demo', baseUrl: 'http://127.0.0.1:9/v1' },
    })
    expect(act.statusCode).toBe(200)
    expect(spies.providerAction).toHaveBeenCalledWith('save', {
      id: 'demo',
      baseUrl: 'http://127.0.0.1:9/v1',
    })

    const noKey = await server.inject({ method: 'GET', url: '/v1/magpie/admin/providers' })
    expect(noKey.statusCode).toBe(401)
    expect(noKey.json().code).toBe('gateway_key_required')
  })

  it('POST keys/:action、POST login/:action、GET login/usage 分发', async () => {
    spies.keysAction.mockResolvedValue({ providers: [], added: 1 })
    const keys = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/keys/add',
      headers: authHeaders,
      body: { id: 'demo', key: 'sk-test' },
    })
    expect(keys.statusCode).toBe(200)
    expect(spies.keysAction).toHaveBeenCalledWith('add', { id: 'demo', key: 'sk-test' })

    spies.loginUsage.mockResolvedValue([{ user: 'a1', agent: 'trae' }])
    const usage = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/login/usage?agent=trae',
      headers: authHeaders,
    })
    expect(usage.statusCode).toBe(200)
    expect(spies.loginUsage).toHaveBeenCalledWith('trae')
    expect(usage.json()[0].user).toBe('a1')

    spies.loginAction.mockResolvedValue({ providers: [], switched: 'a1' })
    const sw = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/login/switch',
      headers: authHeaders,
      body: { agent: 'trae', user: 'a1' },
    })
    expect(sw.statusCode).toBe(200)
    expect(spies.loginAction).toHaveBeenCalledWith('switch', { agent: 'trae', user: 'a1' })
  })

  it('signin 四个路由：start 透传错误、状态 404、cancel 204、callback 404', async () => {
    spies.startSignIn.mockRejectedValue(
      new MagpieAdminError(
        '当前平台未接入该智能体的浏览器 OAuth 登录流程',
        400,
        'signin_not_supported',
      ),
    )
    const start = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/signin',
      headers: authHeaders,
      body: { agent: 'claude' },
    })
    expect(start.statusCode).toBe(400)
    expect(start.json().code).toBe('signin_not_supported')
    expect(start.headers['cache-control']).toBe('no-store')
    expect(spies.startSignIn).toHaveBeenCalledWith({ agent: 'claude' }, 'u')

    spies.getSignIn.mockRejectedValue(
      new MagpieAdminError('登录会话不存在', 404, 'signin_not_found'),
    )
    const status = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/signin/abc',
      headers: authHeaders,
    })
    expect(status.statusCode).toBe(404)
    expect(status.json().code).toBe('signin_not_found')
    expect(spies.getSignIn).toHaveBeenCalledWith('abc', 'u')

    const cancel = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/signin/abc/cancel',
      headers: authHeaders,
    })
    expect(cancel.statusCode).toBe(204)
    expect(spies.cancelSignIn).toHaveBeenCalledWith('abc', 'u')

    spies.callbackSignIn.mockRejectedValue(
      new MagpieAdminError('登录会话不存在', 404, 'signin_not_found'),
    )
    const callbackBody = { url: 'http://localhost/callback?code=1' }
    const callback = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/signin/abc/callback',
      headers: authHeaders,
      body: callbackBody,
    })
    expect(callback.statusCode).toBe(404)
    expect(spies.callbackSignIn).toHaveBeenCalledWith('abc', callbackBody, 'u')
  })
})
