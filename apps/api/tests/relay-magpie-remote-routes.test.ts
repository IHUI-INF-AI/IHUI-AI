// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const spies = vi.hoisted(() => ({
  listProviders: vi.fn(),
  connect: vi.fn(),
  getConn: vi.fn(),
  fetchQuotas: vi.fn(),
  refreshQuotas: vi.fn(),
  refreshModels: vi.fn(),
  rediscover: vi.fn(),
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => undefined,
}))
vi.mock('../src/services/relay-magpie-admin-providers.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listMagpieProviders: spies.listProviders,
    connectRemoteMagpie: spies.connect,
    getRemoteMagpieConnection: spies.getConn,
    refreshRemoteMagpieModels: spies.refreshModels,
    rediscoverRemoteMagpieProvider: spies.rediscover,
  }
})
vi.mock('../src/services/relay-magpie-remote.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    fetchRemoteMagpieQuotas: spies.fetchQuotas,
    refreshRemoteMagpieQuotas: spies.refreshQuotas,
  }
})

import { MagpieAdminError } from '../src/services/relay-magpie-admin-auth.js'
import adminRelayMagpieRemoteRoutes from '../src/routes/admin/relay-magpie-remote.js'

describe('Remote magpie 管理接口（真实 Fastify 注入）', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(adminRelayMagpieRemoteRoutes, { prefix: '/api/admin' })
    await server.ready()
  })
  afterAll(async () => {
    await server.close()
  })
  beforeEach(() => {
    spies.listProviders.mockReset()
    spies.connect.mockReset()
    spies.getConn.mockReset()
    spies.fetchQuotas.mockReset()
    spies.refreshQuotas.mockReset()
    spies.refreshModels.mockReset()
    spies.rediscover.mockReset()
  })

  it('GET 列表只返回远程 Magpie 且 no-store，模型列表转为字符串数组', async () => {
    spies.listProviders.mockResolvedValue([
      {
        id: 'local',
        name: 'Local',
        baseUrl: 'https://local/v1',
        off: false,
        exposed: 1,
        models: [{ id: 'm' }],
      },
      {
        id: 'office',
        name: '办公室 Magpie',
        baseUrl: 'http://192.168.1.20:3425/v1',
        remoteMagpie: { rootUrl: 'http://192.168.1.20:3425' },
        off: false,
        exposed: 2,
        models: [{ id: 'claude-sonnet-5' }, { id: 'gpt-5.5' }],
      },
    ])
    const res = await server.inject({ method: 'GET', url: '/api/admin/relay/magpie-remote' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json().data.providers).toEqual([
      {
        id: 'office',
        name: '办公室 Magpie',
        baseUrl: 'http://192.168.1.20:3425/v1',
        rootUrl: 'http://192.168.1.20:3425',
        enabled: true,
        exposed: 2,
        models: ['claude-sonnet-5', 'gpt-5.5'],
      },
    ])
  })

  it('POST connect：缺 url/key 400；服务错误透传状态码；成功返回 provider/discovered', async () => {
    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/connect',
      body: { url: 'http://192.168.1.20:3425' },
    })
    expect(missing.statusCode).toBe(400)
    expect(JSON.stringify(missing.json())).not.toContain('sk-magpie')

    spies.connect.mockRejectedValueOnce(
      new MagpieAdminError('远程 Magpie 返回 HTTP 401', 502, 'remote_magpie_unreachable'),
    )
    const failed = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/connect',
      body: { url: 'http://192.168.1.20:3425', key: 'sk-magpie-secret' },
    })
    expect(failed.statusCode).toBe(502)
    expect(failed.json().errorCode).toBe('remote_magpie_unreachable')
    expect(failed.body).not.toContain('sk-magpie-secret')

    spies.connect.mockResolvedValueOnce({
      provider: {
        id: 'office',
        name: '办公室 Magpie',
        baseUrl: 'http://192.168.1.20:3425/v1',
        remoteMagpie: { rootUrl: 'http://192.168.1.20:3425' },
        off: false,
        exposed: 2,
        models: [{ id: 'claude-sonnet-5' }, { id: 'gpt-5.5' }],
      },
      state: { providers: [] },
      discovered: 2,
    })
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/connect',
      body: {
        url: 'http://192.168.1.20:3425/v1',
        key: 'sk-magpie-secret',
        id: 'office',
        name: '办公室 Magpie',
      },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json().data).toEqual({
      provider: {
        id: 'office',
        name: '办公室 Magpie',
        baseUrl: 'http://192.168.1.20:3425/v1',
        rootUrl: 'http://192.168.1.20:3425',
        enabled: true,
        exposed: 2,
        models: ['claude-sonnet-5', 'gpt-5.5'],
      },
      discovered: 2,
    })
    expect(spies.connect).toHaveBeenCalledWith({
      url: 'http://192.168.1.20:3425/v1',
      key: 'sk-magpie-secret',
      id: 'office',
      name: '办公室 Magpie',
    })
    expect(ok.body).not.toContain('sk-magpie-secret')
  })

  it('POST 刷新远端模型列表：返回命名空间后的模型，错误映射状态码', async () => {
    spies.refreshModels.mockResolvedValueOnce({
      provider: {
        id: 'office',
        name: '办公室 Magpie',
        baseUrl: 'http://192.168.1.20:3425/v1',
        remoteMagpie: { rootUrl: 'http://192.168.1.20:3425' },
        off: false,
        exposed: 2,
        models: [{ id: 'office/relay-a/claude-sonnet-5' }, { id: 'office/gpt-5.5' }],
      },
      discovered: 2,
    })
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/office/refresh',
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json().data.provider.models).toEqual([
      'office/relay-a/claude-sonnet-5',
      'office/gpt-5.5',
    ])
    expect(ok.json().data.discovered).toBe(2)
    expect(spies.refreshModels).toHaveBeenCalledWith('office')

    spies.refreshModels.mockRejectedValueOnce(
      new MagpieAdminError(
        '供应商 office 不是远程 Magpie Provider',
        400,
        'remote_magpie_not_configured',
      ),
    )
    const notRemote = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/local/refresh',
    })
    expect(notRemote.statusCode).toBe(400)
    expect(notRemote.json().errorCode).toBe('remote_magpie_not_configured')
  })

  it('POST 局域网重连：返回新地址与 changed，找不到映射 404', async () => {
    spies.rediscover.mockResolvedValueOnce({
      provider: {
        id: 'office',
        name: '办公室 Magpie',
        baseUrl: 'http://192.168.1.42:3425/v1',
        remoteMagpie: { rootUrl: 'http://192.168.1.42:3425' },
        off: false,
        exposed: 2,
        models: [{ id: 'office/gpt-5.5' }],
      },
      state: { providers: [] },
      rootUrl: 'http://192.168.1.42:3425',
      changed: true,
    })
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/office/rediscover',
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json().data).toMatchObject({
      rootUrl: 'http://192.168.1.42:3425',
      changed: true,
      provider: { id: 'office', baseUrl: 'http://192.168.1.42:3425/v1' },
    })
    expect(spies.rediscover).toHaveBeenCalledWith('office')

    spies.rediscover.mockRejectedValueOnce(
      new MagpieAdminError(
        '未在局域网找到应答该网关 Key 的远程 Magpie',
        404,
        'remote_magpie_not_found',
      ),
    )
    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/office/rediscover',
    })
    expect(missing.statusCode).toBe(404)
    expect(missing.json().errorCode).toBe('remote_magpie_not_found')
  })

  it('GET/POST 配额：读取与刷新走连接凭据且不回显 Key，错误映射状态码', async () => {
    spies.getConn.mockResolvedValue({
      rootUrl: 'http://192.168.1.20:3425',
      apiKey: 'sk-magpie-secret',
      providerId: 'office',
    })
    const cards = [
      {
        id: 'codex',
        name: 'Codex',
        provider: 'openai',
        kind: '',
        plan: 'plus',
        status: 'ok',
        remainingPercent: 72,
        usedPercent: null,
        resetsAt: '1766300000',
        window: '5h',
        note: null,
      },
    ]
    spies.fetchQuotas.mockResolvedValueOnce({
      rootUrl: 'http://192.168.1.20:3425',
      cards,
    })
    const list = await server.inject({
      method: 'GET',
      url: '/api/admin/relay/magpie-remote/office/quotas',
    })
    expect(list.statusCode).toBe(200)
    expect(list.headers['cache-control']).toBe('no-store')
    expect(list.json().data).toEqual({
      providerId: 'office',
      rootUrl: 'http://192.168.1.20:3425',
      cards,
    })
    expect(list.body).not.toContain('sk-magpie-secret')
    expect(spies.fetchQuotas).toHaveBeenCalledWith({
      rootUrl: 'http://192.168.1.20:3425',
      apiKey: 'sk-magpie-secret',
    })

    spies.refreshQuotas.mockResolvedValueOnce({
      rootUrl: 'http://192.168.1.20:3425',
      cards,
    })
    const refreshed = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/office/quotas/refresh',
      body: { cardId: 'codex' },
    })
    expect(refreshed.statusCode).toBe(200)
    expect(spies.refreshQuotas).toHaveBeenCalledWith({
      rootUrl: 'http://192.168.1.20:3425',
      apiKey: 'sk-magpie-secret',
      cardId: 'codex',
    })

    const badId = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/magpie-remote/office/quotas/refresh',
      body: { cardId: 'x'.repeat(201) },
    })
    expect(badId.statusCode).toBe(400)

    spies.getConn.mockRejectedValueOnce(
      new MagpieAdminError('供应商不存在：missing', 404, 'provider_not_found'),
    )
    const missing = await server.inject({
      method: 'GET',
      url: '/api/admin/relay/magpie-remote/missing/quotas',
    })
    expect(missing.statusCode).toBe(404)
    expect(missing.json().errorCode).toBe('provider_not_found')
  })
})
