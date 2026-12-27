// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'

const spies = vi.hoisted(() => ({
  presets: vi.fn(),
  preview: vi.fn(),
  commit: vi.fn(),
  build: vi.fn(),
  listProviders: vi.fn(),
  balance: vi.fn(),
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async () => undefined,
}))
vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../src/services/relay-import-service.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listImportPresetsRequest: spies.presets,
    previewImportLinkRequest: spies.preview,
    commitImportLinkRequest: spies.commit,
    buildImportLinkRequest: spies.build,
    listImportedProviders: spies.listProviders,
    queryImportBalanceRequest: spies.balance,
  }
})

import adminRelayImportRoutes from '../src/routes/admin/relay-import.js'

describe('Magpie 导入链接管理接口（真实 Fastify 注入）', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(adminRelayImportRoutes, { prefix: '/api/admin' })
    await server.ready()
  })
  afterAll(async () => {
    await server.close()
  })
  beforeEach(() => {
    spies.presets.mockReset()
    spies.preview.mockReset()
    spies.commit.mockReset()
    spies.build.mockReset()
    spies.listProviders.mockReset()
    spies.balance.mockReset()
  })

  it('presets 返回预设列表并带 no-store', async () => {
    spies.presets.mockResolvedValue([{ id: 'deepseek', name: 'DeepSeek' }])
    const res = await server.inject({ method: 'GET', url: '/api/admin/relay/import/presets' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json().data.presets).toEqual([{ id: 'deepseek', name: 'DeepSeek' }])
  })

  it('build-link：参数校验 400、解析错误 400、成功返回链接和脱敏预览且 no-store', async () => {
    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/build-link',
      body: {},
    })
    expect(missing.statusCode).toBe(400)

    const { RelayImportError } = await import('../src/services/relay-import-service.js')
    spies.build.mockRejectedValueOnce(new RelayImportError('生成导入链接至少需要一个参数', 400))
    const empty = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/build-link',
      body: { params: {} },
    })
    expect(empty.statusCode).toBe(400)
    expect(empty.json().message).toContain('至少需要一个参数')

    spies.build.mockResolvedValueOnce({
      link: 'magpie://import?preset=deepseek&models=deepseek-chat',
      preview: {
        id: 'deepseek',
        name: 'DeepSeek',
        hasKey: false,
        needsKey: true,
        models: ['deepseek-chat'],
      },
    })
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/build-link',
      body: { params: { preset: 'deepseek', models: 'deepseek-chat' }, scheme: 'magpie' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(spies.build).toHaveBeenCalledWith({
      params: { preset: 'deepseek', models: 'deepseek-chat' },
      scheme: 'magpie',
    })
    expect(ok.json().data.link).toBe('magpie://import?preset=deepseek&models=deepseek-chat')
    expect(ok.json().data.preview.id).toBe('deepseek')
  })

  it('preview：参数校验 400，解析错误 400，成功返回脱敏预览', async () => {
    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/preview',
      body: {},
    })
    expect(missing.statusCode).toBe(400)

    const { RelayImportError } = await import('../src/services/relay-import-service.js')
    spies.preview.mockRejectedValueOnce(new RelayImportError('不支持的导入参数：secret', 400))
    const invalid = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/preview',
      body: { link: 'magpie://import?secret=1' },
    })
    expect(invalid.statusCode).toBe(400)
    expect(invalid.json().message).toContain('不支持的导入参数')

    spies.preview.mockResolvedValueOnce({
      id: 'acme',
      name: 'Acme',
      hasKey: true,
      keyMasked: 'sk-a***1234',
    })
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/preview',
      body: { link: 'magpie://import?name=Acme&chat=https://api.acme.example/v1', key: 'sk-raw' },
    })
    expect(ok.statusCode).toBe(200)
    expect(spies.preview).toHaveBeenCalledWith({
      link: 'magpie://import?name=Acme&chat=https://api.acme.example/v1',
      key: 'sk-raw',
    })
    expect(ok.body).not.toContain('sk-raw')
    expect(ok.json().data.keyMasked).toBe('sk-a***1234')
  })

  it('commit：未确认 400、成功 201、重复 id 409、意外异常 500 且不回显密钥', async () => {
    const { RelayImportError } = await import('../src/services/relay-import-service.js')
    spies.commit.mockRejectedValueOnce(
      new RelayImportError('添加 provider 需要 confirm=true 明确确认', 400, 'CONFIRM_REQUIRED'),
    )
    const unconfirmed = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/commit',
      body: { link: 'magpie://import?preset=deepseek&key=sk-secret-123456' },
    })
    expect(unconfirmed.statusCode).toBe(400)
    expect(unconfirmed.json().message).toContain('confirm=true')

    spies.commit.mockResolvedValueOnce({
      provider: { id: 9, code: 'deepseek', name: 'DeepSeek', apiFormat: 'openai_chat' },
      keyPool: { id: 'kp-1', keyPrefix: 'sk-s***3456' },
      models: { requested: 1, inserted: 1, ids: [5], publishRequired: true },
      warnings: [],
    })
    const created = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/commit',
      body: {
        link: 'magpie://import?preset=deepseek&key=sk-secret-123456',
        confirm: true,
      },
    })
    expect(created.statusCode).toBe(201)
    expect(created.body).not.toContain('sk-secret-123456')
    expect(created.json().data.provider.code).toBe('deepseek')

    spies.commit.mockRejectedValueOnce(
      new RelayImportError('provider id 已存在', 409, 'PROVIDER_ID_EXISTS'),
    )
    const conflict = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/commit',
      body: { link: 'magpie://import?preset=deepseek&key=sk-secret-123456', confirm: true },
    })
    expect(conflict.statusCode).toBe(409)

    spies.commit.mockRejectedValueOnce(new Error('boom'))
    const boom = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/commit',
      body: { link: 'magpie://import?preset=deepseek&key=sk-secret-123456', confirm: true },
    })
    expect(boom.statusCode).toBe(500)
    expect(boom.body).not.toContain('sk-secret-123456')
  })

  it('providers：返回已导入列表（含图标 data URL）且 no-store，异常 500', async () => {
    spies.listProviders.mockResolvedValueOnce([
      {
        configId: 7,
        code: 'acme',
        name: 'Acme',
        baseUrl: 'https://api.acme.example/v1',
        apiFormat: 'openai_chat',
        website: 'https://acme.example',
        keysUrl: null,
        iconDataUrl: 'data:image/png;base64,AAAA',
        balanceConfigured: true,
      },
    ])
    const res = await server.inject({ method: 'GET', url: '/api/admin/relay/import/providers' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.json().data.providers[0]).toMatchObject({
      code: 'acme',
      iconDataUrl: 'data:image/png;base64,AAAA',
      balanceConfigured: true,
    })

    spies.listProviders.mockRejectedValueOnce(new Error('db down'))
    const fail = await server.inject({ method: 'GET', url: '/api/admin/relay/import/providers' })
    expect(fail.statusCode).toBe(500)
  })

  it('balance：空 code 400，未配置 404，成功返回查询结果且不回显密钥', async () => {
    const missing = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/balance',
      body: { code: '   ' },
    })
    expect(missing.statusCode).toBe(400)

    const { RelayImportError } = await import('../src/services/relay-import-service.js')
    spies.balance.mockRejectedValueOnce(
      new RelayImportError('provider「acme」没有配置余额查询地址', 404, 'BALANCE_NOT_CONFIGURED'),
    )
    const notConfigured = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/balance',
      body: { code: 'acme' },
    })
    expect(notConfigured.statusCode).toBe(404)

    spies.balance.mockResolvedValueOnce({
      code: 'acme',
      ok: true,
      status: 200,
      value: 12.5,
    })
    const ok = await server.inject({
      method: 'POST',
      url: '/api/admin/relay/import/balance',
      body: { code: 'acme' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(spies.balance).toHaveBeenCalledWith({ code: 'acme' })
    expect(ok.json().data).toEqual({ code: 'acme', ok: true, status: 200, value: 12.5 })
    expect(ok.body).not.toContain('Bearer')
  })
})
