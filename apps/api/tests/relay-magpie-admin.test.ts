// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyRequest } from 'fastify'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const spies = vi.hoisted(() => ({
  auth: vi.fn(),
  listKeys: vi.fn(),
  getKey: vi.fn(),
  addKey: vi.fn(),
  rotateKey: vi.fn(),
  renameKey: vi.fn(),
  enableKey: vi.fn(),
  removeKey: vi.fn(),
  setKeyModels: vi.fn(),
  setKeyLimit: vi.fn(),
  setKeyList: vi.fn(),
  listModels: vi.fn(),
  listMcp: vi.fn(),
  listAccountGroups: vi.fn(),
  addAccountGroup: vi.fn(),
  setAccountGroup: vi.fn(),
  removeAccountGroup: vi.fn(),
  renameAccountGroup: vi.fn(),
  listRoutingGroups: vi.fn(),
  createRoutingGroup: vi.fn(),
  updateRoutingGroup: vi.fn(),
  deleteRoutingGroup: vi.fn(),
  copyRoutingGroup: vi.fn(),
  findRefs: vi.fn(),
  readOrder: vi.fn(),
  writeOrder: vi.fn(),
  listFound: vi.fn(),
  refindFound: vi.fn(),
  refindAllFound: vi.fn(),
}))

vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../src/services/relay-magpie-admin-auth.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, authenticateMagpieAdmin: spies.auth }
})
vi.mock('../src/services/relay-magpie-gateway-keys.js', () => ({
  listMagpieGatewayKeys: spies.listKeys,
  getMagpieGatewayKey: spies.getKey,
  addMagpieGatewayKey: spies.addKey,
  rotateMagpieGatewayKey: spies.rotateKey,
  renameMagpieGatewayKey: spies.renameKey,
  setMagpieGatewayKeyEnabled: spies.enableKey,
  removeMagpieGatewayKey: spies.removeKey,
  setMagpieGatewayKeyModels: spies.setKeyModels,
  setMagpieGatewayKeyLimit: spies.setKeyLimit,
  setMagpieGatewayKeyListSetting: spies.setKeyList,
  listMagpieKeyModels: spies.listModels,
  listMagpieKeyMcp: spies.listMcp,
}))
vi.mock('../src/services/relay-magpie-account-groups.js', () => ({
  magpieAdminDir: () => process.env.IHUI_MAGPIE_ADMIN_DIR || '/tmp/ihui-magpie-admin-test',
  listMagpieAccountGroups: spies.listAccountGroups,
  addMagpieAccountGroup: spies.addAccountGroup,
  setMagpieAccountGroup: spies.setAccountGroup,
  removeMagpieAccountGroup: spies.removeAccountGroup,
  renameMagpieAccountGroup: spies.renameAccountGroup,
}))
vi.mock('../src/services/relay-magpie-routing-order.js', () => ({
  readRoutingGroupOrder: spies.readOrder,
  writeRoutingGroupOrder: spies.writeOrder,
}))
vi.mock('../src/services/relay-magpie-found-groups.js', () => ({
  listFoundRoutingGroups: spies.listFound,
  refindFoundRoutingGroup: spies.refindFound,
  refindAllFoundRoutingGroups: spies.refindAllFound,
}))
vi.mock('../src/services/relay-routing-group.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listRoutingGroups: spies.listRoutingGroups,
    createRoutingGroup: spies.createRoutingGroup,
    updateRoutingGroup: spies.updateRoutingGroup,
    deleteRoutingGroup: spies.deleteRoutingGroup,
    copyRoutingGroup: spies.copyRoutingGroup,
    findRoutingGroupsReferencing: spies.findRefs,
  }
})

import {
  MagpieAdminError,
  adminScopeOf,
  assertMagpieAdminRequestAllowed,
  isLoopbackHost,
  isLoopbackIp,
  permissionsOf,
  verifyGatewayAdminRecord,
  type MagpieAdminCaller,
} from '../src/services/relay-magpie-admin-auth.js'
import v1MagpieAdminRoutes from '../src/routes/v1-magpie-admin.js'

const caller: MagpieAdminCaller = {
  keyId: 'key-1',
  userId: 'user-1',
  keyName: '测试管理 Key',
  keyPrefix: 'ihui_admin',
  scope: 'local',
  permissions: ['magpie:admin:local'],
}

function group(overrides: Record<string, unknown> = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'alpha',
    displayName: 'Alpha',
    strategy: 'order',
    enabled: true,
    stays: 'auto',
    classifier: null,
    classifyPrompt: null,
    classifyImage: false,
    classifyTimeout: 15,
    rules: [],
    remark: null,
    createdAt: new Date('2026-12-21T00:00:00Z'),
    updatedAt: new Date('2026-12-21T00:00:00Z'),
    members: [
      {
        id: 'm-1',
        groupId: '11111111-1111-4111-8111-111111111111',
        model: 'deepseek/deepseek-chat',
        weight: 1,
        priority: 0,
        enabled: true,
        createdAt: new Date('2026-12-21T00:00:00Z'),
      },
    ],
    ...overrides,
  }
}

describe('Magpie Management API 纯鉴权判定', () => {
  it('permissions/adminScope/loopback 判定', () => {
    expect(permissionsOf(['a', 2, 'b'])).toEqual(['a', 'b'])
    expect(permissionsOf('["magpie:admin:any"]')).toEqual(['magpie:admin:any'])
    expect(permissionsOf('bad')).toEqual([])
    expect(adminScopeOf(['magpie:admin:local'])).toBe('local')
    expect(adminScopeOf(['magpie:admin:any', 'magpie:admin:local'])).toBe('any')
    expect(adminScopeOf(['chat'])).toBeNull()
    expect(isLoopbackIp('127.0.0.1')).toBe(true)
    expect(isLoopbackIp('127.0.0.8')).toBe(true)
    expect(isLoopbackIp('::1')).toBe(true)
    expect(isLoopbackIp('::ffff:127.0.0.1')).toBe(true)
    expect(isLoopbackIp('10.0.0.2')).toBe(false)
    expect(isLoopbackHost('localhost:8802')).toBe(true)
    expect(isLoopbackHost('127.0.0.1:8802')).toBe(true)
    expect(isLoopbackHost('[::1]:8802')).toBe(true)
    expect(isLoopbackHost('a.localhost:8802')).toBe(true)
    expect(isLoopbackHost('evil.example')).toBe(false)
  })

  it('浏览器头与域名重绑定在查库前拦截', () => {
    const req = (headers: Record<string, string>, ip = '127.0.0.1') =>
      ({ headers, ip }) as unknown as FastifyRequest
    expect(() => assertMagpieAdminRequestAllowed(req({ host: 'localhost:8802' }))).not.toThrow()
    expect(() =>
      assertMagpieAdminRequestAllowed(req({ host: 'localhost', origin: 'null' })),
    ).toThrow(MagpieAdminError)
    expect(() =>
      assertMagpieAdminRequestAllowed(req({ host: 'localhost', 'sec-fetch-site': 'same-origin' })),
    ).toThrow(MagpieAdminError)
    try {
      assertMagpieAdminRequestAllowed(req({ host: 'evil.example' }))
    } catch (err) {
      expect((err as MagpieAdminError).code).toBe('gateway_key_rebind')
      expect((err as MagpieAdminError).statusCode).toBe(403)
    }
    expect(() =>
      assertMagpieAdminRequestAllowed(req({ host: 'evil.example' }, '10.0.0.9')),
    ).not.toThrow()
  })

  it('网关 Key 记录校验：无效/停用/过期/非管理/local 与 any 范围', () => {
    const row = {
      id: 'k1',
      userId: 'u1',
      name: 'key',
      key: 'ihui_x',
      secret: 'sk_plain',
      status: 'active',
      permissions: ['magpie:admin:local'],
      expiresAt: null,
    }
    expect(verifyGatewayAdminRecord(row, 'sk_plain', '127.0.0.1').scope).toBe('local')
    expect(() => verifyGatewayAdminRecord(undefined, 'sk_plain', '127.0.0.1')).toThrow(/无效/)
    expect(() =>
      verifyGatewayAdminRecord({ ...row, status: 'revoked' }, 'sk_plain', '127.0.0.1'),
    ).toThrow(/已停用/)
    expect(() =>
      verifyGatewayAdminRecord(
        { ...row, expiresAt: new Date(Date.now() - 1000) },
        'sk_plain',
        '127.0.0.1',
      ),
    ).toThrow(/已过期/)
    expect(() => verifyGatewayAdminRecord(row, 'wrong', '127.0.0.1')).toThrow(/密钥不正确/)
    expect(() => verifyGatewayAdminRecord(row, 'sk_plain', '10.0.0.5')).toThrow(/仅允许本机/)
    expect(() =>
      verifyGatewayAdminRecord({ ...row, permissions: ['chat'] }, 'sk_plain', '127.0.0.1'),
    ).toThrow(/没有管理权限/)
    expect(
      verifyGatewayAdminRecord(
        { ...row, permissions: ['magpie:admin:any'] },
        'sk_plain',
        '10.0.0.5',
      ).scope,
    ).toBe('any')
  })
})

describe('Magpie Management API 路由（Fastify 注入）', () => {
  const server = Fastify({ logger: false })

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
      return caller
    })
    spies.readOrder.mockResolvedValue([])
    spies.listRoutingGroups.mockResolvedValue([])
    spies.listFound.mockResolvedValue([])
  })

  it('无 Key 401、带 Origin 或 Sec-Fetch-* 即使有 Key 也 403、宿主重绑定 403', async () => {
    const noKey = await server.inject({ method: 'GET', url: '/v1/magpie/admin/gateway-keys' })
    expect(noKey.statusCode).toBe(401)
    expect(noKey.headers['cache-control']).toBe('no-store')
    expect(noKey.json().code).toBe('gateway_key_required')

    const withKey = { authorization: 'Bearer ihui_k.sk_s' }
    const origin = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/gateway-keys',
      headers: { ...withKey, origin: 'http://localhost:8801' },
    })
    expect(origin.statusCode).toBe(403)
    expect(origin.json().code).toBe('browser_forbidden')

    const fetch = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/gateway-keys',
      headers: { ...withKey, 'sec-fetch-site': 'same-origin' },
    })
    expect(fetch.statusCode).toBe(403)
    expect(fetch.json().code).toBe('browser_forbidden')

    const rebound = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/gateway-keys',
      headers: { ...withKey, host: 'evil.example' },
    })
    expect(rebound.statusCode).toBe(403)
    expect(rebound.json().code).toBe('gateway_key_rebind')
  })

  it('gateway-keys 列表与动作分发，响应 no-store', async () => {
    spies.listKeys.mockResolvedValue([{ id: 'k1', name: 'a', key: 'ihui_***' }])
    const list = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/gateway-keys',
      headers: { authorization: 'Bearer x' },
    })
    expect(list.statusCode).toBe(200)
    expect(list.headers['cache-control']).toBe('no-store')
    expect(list.json().keys).toHaveLength(1)
    expect(spies.listKeys).toHaveBeenCalledWith(caller)

    spies.addKey.mockResolvedValue({ gatewayKey: { id: 'k2' }, credential: 'ihui_new.sk_new' })
    const add = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/gateway-keys/add-key',
      headers: { authorization: 'Bearer x' },
      body: { name: '脚本 Key', models: 'none' },
    })
    expect(add.statusCode).toBe(200)
    expect(add.json().credential).toBe('ihui_new.sk_new')
    expect(spies.addKey).toHaveBeenCalledWith(caller, { name: '脚本 Key', models: 'none' })

    const bad = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/gateway-keys/nope',
      headers: { authorization: 'Bearer x' },
      body: {},
    })
    expect(bad.statusCode).toBe(404)
    expect(bad.json().code).toBe('not_found')
  })

  it('account-groups 列表与 add/set/remove/rename 动作', async () => {
    spies.listAccountGroups.mockResolvedValue([{ name: '工作', accounts: ['a1'] }])
    const list = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/account-groups',
      headers: { authorization: 'Bearer x' },
    })
    expect(list.statusCode).toBe(200)
    expect(list.json().groups[0].name).toBe('工作')

    spies.addAccountGroup.mockResolvedValue({ name: '工作', accounts: ['a1'] })
    await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/account-groups/add',
      headers: { authorization: 'Bearer x' },
      body: { name: '工作', accounts: ['a1'] },
    })
    expect(spies.addAccountGroup).toHaveBeenCalledWith({ name: '工作', accounts: ['a1'] })

    spies.renameAccountGroup.mockResolvedValue({ name: '新组', accounts: ['a1'] })
    await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/account-groups/rename',
      headers: { authorization: 'Bearer x' },
      body: { from: '工作', to: '新组' },
    })
    expect(spies.renameAccountGroup).toHaveBeenCalledWith({ from: '工作', to: '新组' })

    const unknown = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/account-groups/whatever',
      headers: { authorization: 'Bearer x' },
      body: {},
    })
    expect(unknown.statusCode).toBe(404)
  })

  it('routing-groups 列表按 arrange 排序并标记组合，单项支持 group/ 前缀', async () => {
    const alpha = group()
    const combo = group({
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'combo',
      members: [
        {
          id: 'm-2',
          groupId: '22222222-2222-4222-8222-222222222222',
          model: 'group/alpha',
          weight: 1,
          priority: 0,
          enabled: true,
          createdAt: new Date(),
        },
      ],
    })
    spies.listRoutingGroups.mockResolvedValue([alpha, combo])
    spies.readOrder.mockResolvedValue([combo.id])
    const res = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/routing-groups',
      headers: { authorization: 'Bearer x' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().groups.map((g: { slug: string }) => g.slug)).toEqual(['combo', 'alpha'])
    expect(res.json().combos).toHaveLength(1)
    expect(res.json().groups[0].combo).toBe(true)

    const one = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/routing-groups/group/alpha',
      headers: { authorization: 'Bearer x' },
    })
    expect(one.statusCode).toBe(200)
    expect(one.json().slug).toBe('alpha')

    const missing = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/routing-groups/nope',
      headers: { authorization: 'Bearer x' },
    })
    expect(missing.statusCode).toBe(404)
  })

  it('routing-groups refind 重置单个/全部 found 组并传回列表', async () => {
    const alpha = group({ slug: 'auto-chat-a-abc123', displayName: 'auto/chat-a' })
    const found = {
      id: 'found/auto/chat-a',
      key: 'auto/chat-a',
      slug: 'auto-chat-a-abc123',
      displayName: 'auto/chat-a',
      source: 'found',
      strategy: 'smart',
      members: [
        { model: 'acme/chat-a', weight: 1, priority: 0, enabled: true },
        { model: 'beta/chat-a', weight: 1, priority: 1, enabled: true },
      ],
    }
    spies.listFound.mockResolvedValue([found])
    spies.refindFound.mockResolvedValue({ found, group: alpha, created: false })
    spies.refindAllFound.mockResolvedValue([{ found, group: alpha, created: true }])

    const list = await server.inject({
      method: 'GET',
      url: '/v1/magpie/admin/routing-groups',
      headers: { authorization: 'Bearer x' },
    })
    expect(list.statusCode).toBe(200)
    expect(list.json().foundGroups).toEqual([found])

    const one = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/refind',
      headers: { authorization: 'Bearer x' },
      body: { group: 'auto/chat-a' },
    })
    expect(one.statusCode).toBe(200)
    expect(one.json()).toMatchObject({
      slug: 'auto-chat-a-abc123',
      created: false,
      found: { id: 'found/auto/chat-a' },
    })
    expect(spies.refindFound).toHaveBeenCalledWith('auto/chat-a')

    const all = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/refind',
      headers: { authorization: 'Bearer x' },
      body: { all: true },
    })
    expect(all.statusCode).toBe(200)
    expect(all.json()).toMatchObject({ restored: 1, created: 1 })

    const empty = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/refind',
      headers: { authorization: 'Bearer x' },
      body: {},
    })
    expect(empty.statusCode).toBe(400)

    spies.refindFound.mockResolvedValue(null)
    const none = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/refind',
      headers: { authorization: 'Bearer x' },
      body: { group: 'auto/none' },
    })
    expect(none.statusCode).toBe(404)
    expect(none.json().code).toBe('routing_group_found_unavailable')
  })

  it('routing-groups create 归一化 name/members 并对重复标识 409', async () => {
    spies.createRoutingGroup.mockImplementation(async (input: Record<string, unknown>) => ({
      ...group(),
      ...input,
    }))
    const res = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/create',
      headers: { authorization: 'Bearer x' },
      body: {
        name: 'Fast Lane',
        strategy: 'fastest',
        members: ['deepseek/deepseek-chat', { model: 'kimi/k2', weight: 2 }],
      },
    })
    expect(res.statusCode).toBe(200)
    expect(spies.createRoutingGroup).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'fast-lane',
        displayName: 'Fast Lane',
        strategy: 'fast',
        members: [{ model: 'deepseek/deepseek-chat' }, { model: 'kimi/k2', weight: 2 }],
      }),
    )

    spies.listRoutingGroups.mockResolvedValue([group({ slug: 'fast-lane' })])
    const duplicate = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/create',
      headers: { authorization: 'Bearer x' },
      body: { name: 'Fast Lane' },
    })
    expect(duplicate.statusCode).toBe(409)
    expect(duplicate.json().code).toBe('routing_group_exists')
  })

  it('routing-groups update 支持 from + 新 id 改名；delete 被引用返回 409', async () => {
    const existing = group({ slug: 'old' })
    spies.listRoutingGroups.mockResolvedValue([existing])
    spies.updateRoutingGroup.mockResolvedValue({ ...existing, slug: 'new' })
    const renamed = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/update',
      headers: { authorization: 'Bearer x' },
      body: { from: 'old', id: 'new', strategy: 'rotate' },
    })
    expect(renamed.statusCode).toBe(200)
    expect(spies.updateRoutingGroup).toHaveBeenCalledWith(existing.id, {
      slug: 'new',
      strategy: 'rotate',
    })

    spies.findRefs.mockResolvedValue([{ slug: 'holder', displayName: 'Holder' }])
    const del = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/delete',
      headers: { authorization: 'Bearer x' },
      body: { id: 'old' },
    })
    expect(del.statusCode).toBe(409)
    expect(del.json().code).toBe('routing_group_in_use')
    expect(spies.deleteRoutingGroup).not.toHaveBeenCalled()
  })

  it('routing-groups 模板导出/导入/选成员/排序动作', async () => {
    const existing = group({ slug: 'alpha' })
    spies.listRoutingGroups.mockResolvedValue([existing])
    spies.createRoutingGroup.mockImplementation(async (input: Record<string, unknown>) => ({
      ...group(),
      ...input,
    }))
    spies.updateRoutingGroup.mockImplementation(
      async (id: string, patch: Record<string, unknown>) => ({
        ...existing,
        ...patch,
        id,
      }),
    )

    const shared = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/share',
      headers: { authorization: 'Bearer x' },
      body: { id: 'alpha' },
    })
    expect(shared.statusCode).toBe(200)
    expect(typeof shared.json().code).toBe('string')

    const imported = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/import',
      headers: { authorization: 'Bearer x' },
      body: { code: shared.json().code, slug: 'copied' },
    })
    expect(imported.statusCode).toBe(200)
    expect(spies.createRoutingGroup).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'copied' }),
    )

    const picked = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/pick',
      headers: { authorization: 'Bearer x' },
      body: { id: 'alpha', model: 'deepseek/deepseek-chat' },
    })
    expect(picked.statusCode).toBe(200)
    expect(spies.updateRoutingGroup).toHaveBeenCalled()

    spies.writeOrder.mockResolvedValue(['a', 'b'])
    const arranged = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/routing-groups/arrange',
      headers: { authorization: 'Bearer x' },
      body: { ids: ['a', 'b'] },
    })
    expect(arranged.statusCode).toBe(200)
    expect(arranged.json().order).toEqual(['a', 'b'])
  })

  it('update/verify-push 真实验签签名清单并拦截旧版本，响应 no-store', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519')
    const rawPublic = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer)
      .subarray(12)
      .toString('base64')
    const checksums = `${createHash('sha256').update('binary-v2').digest('hex')}  magpie-linux`
    const message = `magpie release 0.1.4100\n${checksums}`
    const signature = sign(null, Buffer.from(message, 'utf8'), privateKey).toString('base64')
    const payload = {
      version: '0.1.4100',
      checksums,
      signature,
      publicKey: rawPublic,
      file: 'magpie-linux',
      currentVersion: '0.1.4099',
    }
    const ok = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/update/verify-push',
      headers: { authorization: 'Bearer x' },
      body: payload,
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json()).toMatchObject({
      ok: true,
      version: '0.1.4100',
      file: 'magpie-linux',
      files: 1,
    })
    expect(ok.json().sha256).toHaveLength(64)

    const stale = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/update/verify-push',
      headers: { authorization: 'Bearer x' },
      body: { ...payload, currentVersion: '0.1.4100' },
    })
    expect(stale.statusCode).toBe(400)
    expect(stale.json().code).toBe('update_version_not_newer')

    const tampered = await server.inject({
      method: 'POST',
      url: '/v1/magpie/admin/update/verify-push',
      headers: { authorization: 'Bearer x' },
      body: { ...payload, signature: Buffer.alloc(64).toString('base64') },
    })
    expect(tampered.statusCode).toBe(400)
    expect(tampered.json().code).toBe('update_signature_invalid')
  })

  it('usage/collect-sessions 扫描本机会话并只追加新增脱敏用量，响应 no-store 不含路径', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-admin-collect-'))
    const claudeDir = join(dir, 'claude')
    mkdirSync(claudeDir, { recursive: true })
    writeFileSync(
      join(claudeDir, 'session.jsonl'),
      `${JSON.stringify({
        type: 'assistant',
        sessionId: 'sess-admin',
        timestamp: '2026-12-22T01:00:00.000Z',
        message: {
          id: 'msg-admin-1',
          role: 'assistant',
          model: 'claude-sonnet-4-6',
          content: 'TOP SECRET PROMPT BODY',
          usage: { input_tokens: 11, output_tokens: 4, cache_read_input_tokens: 2 },
        },
      })}\n`,
    )
    const envKeys = [
      'MAGPIE_CLAUDE_SESSIONS_DIR',
      'MAGPIE_CODEX_SESSIONS_DIR',
      'MAGPIE_PI_SESSIONS_DIR',
      'MAGPIE_OH_MY_PI_SESSIONS_DIR',
      'MAGPIE_GEMINI_SESSIONS_DIR',
      'MAGPIE_OPENCODE_DB_PATH',
      'MAGPIE_OPENCODE_LEGACY_DIR',
      'RELAY_MAGPIE_DIRECT_USAGE_FILE',
    ] as const
    const prev = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))
    process.env.MAGPIE_CLAUDE_SESSIONS_DIR = claudeDir
    process.env.MAGPIE_CODEX_SESSIONS_DIR = join(dir, 'empty-codex')
    process.env.MAGPIE_PI_SESSIONS_DIR = join(dir, 'empty-pi')
    process.env.MAGPIE_OH_MY_PI_SESSIONS_DIR = join(dir, 'empty-omp')
    process.env.MAGPIE_GEMINI_SESSIONS_DIR = join(dir, 'empty-gemini')
    process.env.MAGPIE_OPENCODE_DB_PATH = join(dir, 'empty-opencode.db')
    process.env.MAGPIE_OPENCODE_LEGACY_DIR = join(dir, 'empty-opencode-legacy')
    const directFile = join(dir, 'direct-usage.jsonl')
    process.env.RELAY_MAGPIE_DIRECT_USAGE_FILE = directFile
    try {
      const first = await server.inject({
        method: 'POST',
        url: '/v1/magpie/admin/usage/collect-sessions',
        headers: { authorization: 'Bearer x' },
      })
      expect(first.statusCode).toBe(200)
      expect(first.headers['cache-control']).toBe('no-store')
      expect(first.json()).toEqual({
        scannedFiles: 1,
        parsed: 1,
        added: 1,
        skipped: 0,
        skippedLines: 0,
        byAgent: { 'claude-code': 1 },
        limited: false,
        unchanged: 0,
        wrote: true,
      })
      const poller = await server.inject({
        method: 'GET',
        url: '/v1/magpie/admin/usage/session-poller',
        headers: { authorization: 'Bearer x' },
      })
      expect(poller.statusCode).toBe(200)
      expect(poller.headers['cache-control']).toBe('no-store')
      expect(poller.json()).toMatchObject({ enabled: expect.any(Boolean), intervalMs: 2000 })
      const text = readFileSync(directFile, 'utf8')
      expect(text).not.toContain('TOP SECRET PROMPT BODY')
      expect(JSON.parse(text.trim())).toMatchObject({
        ownerUserId: 'user-1',
        ownerKeyId: 'key-1',
        agent: 'claude-code',
        provider: 'anthropic',
        model: 'claude-sonnet-4-6',
        in: 11,
        out: 4,
        cache_read: 2,
        tokens: 15,
        via: 'session',
      })
      const second = await server.inject({
        method: 'POST',
        url: '/v1/magpie/admin/usage/collect-sessions',
        headers: { authorization: 'Bearer x' },
      })
      expect(second.json()).toMatchObject({
        scannedFiles: 1,
        parsed: 1,
        added: 0,
        skipped: 1,
        wrote: false,
      })
    } finally {
      for (const k of envKeys) {
        if (prev[k] === undefined) delete process.env[k]
        else process.env[k] = prev[k]
      }
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
