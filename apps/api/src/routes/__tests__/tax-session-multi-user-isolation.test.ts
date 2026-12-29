// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话按登录用户隔离（2026-12-17）：全平台共用能力、数据各自独立。
 *
 * 钉死口径：
 *   - 普通登录用户的会话归属键由服务端按登录身份派生（user:<userId>），
 *     请求体里塞的 accountKey（含桌面端固定回写的 "admin"）一律忽略；
 *   - 普通用户只能看到/探活/拉取自己名下会话，查他人直接 403；
 *   - 普通用户首次推送快照允许自动建档；管理员维持原语义（可按 accountKey 管理任意会话）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const { fakeRow } = vi.hoisted(() => ({
  fakeRow: (accountKey: string) => ({
    id: 1,
    accountKey,
    platform: 'tax_jilin',
    displayName: '测试企业',
    sessionState: 'healthy',
    lastProbeAt: null,
    lastOkAt: null,
    nextProbeAt: null,
    expiresAt: null,
    consecutiveFailures: 0,
    probeIntervalMinutes: 15,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAuth: async () => {},
  requireAdmin: async () => {},
  isJwtSystemAdmin: (req: { jwtPayload?: { roleId?: number } }) =>
    (req.jwtPayload?.roleId ?? 0) >= 1,
}))

vi.mock('../../services/tax-session-browser.js', () => ({
  browserChannelAvailable: () => true,
  importFromBuiltinBrowser: vi.fn(async () => ({ ok: true })),
}))

vi.mock('../../services/tax-session-vault.js', () => ({
  DEFAULT_ACCOUNT_KEY: 'admin',
  listTaxSessions: vi.fn(async () => [
    { accountKey: 'admin' },
    { accountKey: 'user:u1' },
    { accountKey: 'user:u2' },
  ]),
  readTaxSession: vi.fn(async (key: string) => {
    if (key === 'admin' || key === 'user:u1') {
      return { row: fakeRow(key), creds: { loginName: '13800000000', nsrsbh: '91220100MAE51LM0XE' } }
    }
    return { row: null, creds: null }
  }),
  resolveTaxSnapshotAccountKey: vi.fn(() => 'admin'),
  toView: (row: { accountKey: string }) => ({ accountKey: row.accountKey }),
  putTaxSession: vi.fn(async (creds: unknown, opts: { accountKey?: string }) => ({
    row: fakeRow(opts.accountKey ?? 'admin'),
    creds,
  })),
  probeTaxSession: vi.fn(async (key: string) => ({ ok: true, state: 'healthy', reason: key })),
  exportTaxSessionForDesktop: vi.fn(async (key: string) => ({
    ok: true,
    cookies: [],
    localStorage: {},
    savedAt: null,
    savedAtEpoch: 0,
    key,
  })),
  pushTaxSessionSnapshot: vi.fn(
    async (_input: unknown, key: string, opts?: { createIfMissing?: boolean }) => ({
      ok: true,
      cookieCount: 1,
      localStorageCount: 1,
      key,
      createIfMissing: Boolean(opts?.createIfMissing),
    }),
  ),
}))

import taxSessionRoutes, { isTaxDesktopDeviceRequest, resolveTaxSessionKey, selfTaxAccountKey } from '../tax-session.js'
import * as vault from '../../services/tax-session-vault.js'

const BASE = '/api/admin/tax-session'

async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify()
  app.addHook('preHandler', async (req) => {
    const uid = req.headers['x-test-uid']
    const role = req.headers['x-test-role']
    if (typeof uid === 'string' && uid) req.userId = uid
    if (typeof role === 'string' && role) {
      req.jwtPayload = {
        roleId: Number(role),
        userId: typeof uid === 'string' ? uid : undefined,
      } as unknown as typeof req.jwtPayload
    }
  })
  await app.register(taxSessionRoutes, { prefix: BASE })
  await app.ready()
  return app
}

const asUser = (uid: string) => ({ 'x-test-uid': uid, 'x-test-role': '0' })
const asAdmin = () => ({ 'x-test-uid': 'admin-uid', 'x-test-role': '1' })

beforeEach(() => {
  vi.clearAllMocks()
})

describe('会话归属键解析', () => {
  it('普通用户无论请求里传什么都落到本人键', () => {
    expect(resolveTaxSessionKey({ admin: false, userId: 'u1', requested: 'admin' })).toBe('user:u1')
    expect(resolveTaxSessionKey({ admin: false, userId: 'u1', requested: 'user:u2' })).toBe('user:u1')
    expect(resolveTaxSessionKey({ admin: false, userId: 'u1' })).toBe(selfTaxAccountKey('u1'))
  })

  it('管理员维持原语义：按请求指定、缺省 admin', () => {
    expect(resolveTaxSessionKey({ admin: true, userId: 'admin-uid' })).toBe('admin')
    expect(resolveTaxSessionKey({ admin: true, userId: 'admin-uid', requested: 'user:u1' })).toBe(
      'user:u1',
    )
  })
})

describe('税局会话路由：按登录用户隔离', () => {
  it('普通用户列表只返回自己名下那一份，不暴露全量号池', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `${BASE}/`, headers: asUser('u1') })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].accountKey).toBe('user:u1')
    expect(vault.listTaxSessions).not.toHaveBeenCalled()
    await app.close()
  })

  it('管理员列表保持全量', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: `${BASE}/`, headers: asAdmin() })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toHaveLength(3)
    expect(vault.listTaxSessions).toHaveBeenCalledTimes(1)
    await app.close()
  })

  it('普通用户查看他人会话（含 admin）直接 403，查看自己正常', async () => {
    const app = await buildApp()
    const other = await app.inject({
      method: 'GET',
      url: `${BASE}/admin`,
      headers: asUser('u1'),
    })
    expect(other.statusCode).toBe(403)
    const mine = await app.inject({
      method: 'GET',
      url: `${BASE}/${encodeURIComponent('user:u1')}`,
      headers: asUser('u1'),
    })
    expect(mine.statusCode).toBe(200)
    expect(mine.json().data.accountKey).toBe('user:u1')
    await app.close()
  })

  it('普通用户拉取/探活/推送都会忽略请求里的 accountKey=admin，落到本人名下且首次推送允许建档', async () => {
    const app = await buildApp()
    const pull = await app.inject({
      method: 'POST',
      url: `${BASE}/pull`,
      headers: asUser('u1'),
      payload: { accountKey: 'admin' },
    })
    expect(pull.statusCode).toBe(200)
    expect(vault.exportTaxSessionForDesktop).toHaveBeenLastCalledWith('user:u1')

    const probe = await app.inject({
      method: 'POST',
      url: `${BASE}/probe`,
      headers: asUser('u1'),
      payload: { accountKey: 'admin' },
    })
    expect(probe.statusCode).toBe(200)
    expect(vault.probeTaxSession).toHaveBeenLastCalledWith('user:u1')

    const push = await app.inject({
      method: 'POST',
      url: `${BASE}/push`,
      headers: asUser('u1'),
      payload: {
        accountKey: 'admin',
        cookies: [{ name: 'x', value: 'y' }],
        localStorage: { xwcj_tpass_token: 'tok' },
      },
    })
    expect(push.statusCode).toBe(200)
    expect(vault.pushTaxSessionSnapshot).toHaveBeenLastCalledWith(
      expect.any(Object),
      'user:u1',
      { createIfMissing: true },
    )
    await app.close()
  })

  it('管理员推送仍按 accountKey 管理任意会话，且不触首次建档分支', async () => {
    const app = await buildApp()
    const push = await app.inject({
      method: 'POST',
      url: `${BASE}/push`,
      headers: asAdmin(),
      payload: {
        accountKey: 'user:u1',
        cookies: [{ name: 'x', value: 'y' }],
        localStorage: { xwcj_tpass_token: 'tok' },
      },
    })
    expect(push.statusCode).toBe(200)
    expect(vault.pushTaxSessionSnapshot).toHaveBeenLastCalledWith(
      expect.any(Object),
      'user:u1',
      { createIfMissing: false },
    )
    await app.close()
  })

  it('普通用户写入登录参数时归属键强制为本人，无法写进 admin 名下', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `${BASE}/`,
      headers: asUser('u1'),
      payload: {
        accountKey: 'admin',
        loginName: '13800000000',
        password: 'secret',
        nsrsbh: '91220100MAE51LM0XE',
      },
    })
    expect(res.statusCode).toBe(200)
    expect(vault.putTaxSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ loginName: '13800000000' }),
      expect.objectContaining({ accountKey: 'user:u1' }),
    )
    await app.close()
  })
})

describe('桌面端税局会话设备凭证（免 IHUI 主窗登录自动恢复）', () => {
  const SECRET = 't'.repeat(48)

  it('仅接受长度≥32 的配置令牌，且严格比对 Bearer', () => {
    const prev = process.env.TAX_DESKTOP_POOL_TOKEN
    try {
      process.env.TAX_DESKTOP_POOL_TOKEN = 'short'
      expect(
        isTaxDesktopDeviceRequest({ headers: { authorization: 'Bearer short' } }),
      ).toBe(false)
      process.env.TAX_DESKTOP_POOL_TOKEN = SECRET
      expect(
        isTaxDesktopDeviceRequest({ headers: { authorization: `Bearer ${SECRET}` } }),
      ).toBe(true)
      expect(
        isTaxDesktopDeviceRequest({ headers: { authorization: `Bearer ${SECRET}x` } }),
      ).toBe(false)
      expect(
        isTaxDesktopDeviceRequest({ headers: { authorization: `Basic ${SECRET}` } }),
      ).toBe(false)
    } finally {
      if (prev === undefined) delete process.env.TAX_DESKTOP_POOL_TOKEN
      else process.env.TAX_DESKTOP_POOL_TOKEN = prev
    }
  })

  it('设备凭证只能读写 admin 号池，请求体里的其它 accountKey 一律忽略', async () => {
    const prev = process.env.TAX_DESKTOP_POOL_TOKEN
    process.env.TAX_DESKTOP_POOL_TOKEN = SECRET
    const app = await buildApp()
    try {
      const pull = await app.inject({
        method: 'POST',
        url: `${BASE}/pull`,
        headers: { authorization: `Bearer ${SECRET}` },
        payload: { accountKey: 'user:u2' },
      })
      expect(pull.statusCode).toBe(200)
      expect(vault.exportTaxSessionForDesktop).toHaveBeenLastCalledWith('admin')

      const push = await app.inject({
        method: 'POST',
        url: `${BASE}/push`,
        headers: { authorization: `Bearer ${SECRET}` },
        payload: {
          accountKey: 'user:u2',
          cookies: [{ name: 'x', value: 'y' }],
          localStorage: { xwcj_tpass_token: 'tok' },
        },
      })
      expect(push.statusCode).toBe(200)
      expect(vault.pushTaxSessionSnapshot).toHaveBeenLastCalledWith(
        expect.any(Object),
        'admin',
        { createIfMissing: false },
      )
    } finally {
      await app.close()
      if (prev === undefined) delete process.env.TAX_DESKTOP_POOL_TOKEN
      else process.env.TAX_DESKTOP_POOL_TOKEN = prev
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
