// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const mocks = vi.hoisted(() => ({
  getLimit: vi.fn(),
  listAccounts: vi.fn(),
  listQuotas: vi.fn(),
  listQuotaProviders: vi.fn(),
  recordQuotaHistory: vi.fn(),
  listGroups: vi.fn(),
  createGroup: vi.fn(),
  updateGroup: vi.fn(),
  deleteGroup: vi.fn(),
  fullAccess: vi.fn(),
  resetCodex: vi.fn(),
  statusline: vi.fn(),
  usageSummary: vi.fn(),
  usageRequests: vi.fn(),
  concurrency: vi.fn(),
  inspectInstall: vi.fn(),
  applyUpdatePush: vi.fn(),
  fetchManifest: vi.fn(),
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
    listMagpieQuotaProvidersForCaller: mocks.listQuotaProviders,
    listMagpieQuotasForCaller: mocks.listQuotas,
    recordMagpieQuotaHistoryForCaller: mocks.recordQuotaHistory,
    listMagpieRoutingGroupsForCaller: mocks.listGroups,
    createMagpieRoutingGroupForCaller: mocks.createGroup,
    updateMagpieRoutingGroupForCaller: mocks.updateGroup,
    deleteMagpieRoutingGroupForCaller: mocks.deleteGroup,
    assertMagpieFullAccess: mocks.fullAccess,
    resetCodexQuotaForCaller: mocks.resetCodex,
    getMagpieStatuslineForCaller: mocks.statusline,
    quotaRefreshDecision: (prev: number | undefined, now: number) =>
      typeof prev !== 'number' || now - prev >= 30_000 ? 'refresh' : 'throttled',
  }
})

import v1MagpieRemoteRoutes from '../src/routes/v1-magpie-remote.js'
import {
  recordGatewayRouteEnd,
  recordGatewayRouteStart,
  resetMagpieRouteEventsForTest,
} from '../src/services/relay-magpie-route-events.js'

vi.mock('../src/services/relay-magpie-usage.js', () => ({
  getMagpieUsageSummaryForCaller: mocks.usageSummary,
  getMagpieUsageRequestsForCaller: mocks.usageRequests,
  usageSseFrame: (event: string, data: unknown, id?: string) =>
    `event: ${event}${id ? `\nid: ${id}` : ''}\ndata: ${JSON.stringify(data)}\n\n`,
}))

vi.mock('../src/services/relay-magpie-concurrency.js', () => ({
  snapshotMagpieConcurrency: mocks.concurrency,
}))

vi.mock('../src/services/relay-magpie-update-verify.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../src/services/relay-magpie-update-verify.js')>()
  return { ...actual, inspectMagpieUpdateInstall: mocks.inspectInstall }
})

vi.mock('../src/services/relay-magpie-update-install.js', () => {
  class MagpieUpdateInstallError extends Error {
    statusCode: number
    code: string
    constructor(message: string, code: string, statusCode = 400) {
      super(message)
      this.statusCode = statusCode
      this.code = code
    }
  }
  return {
    MagpieUpdateInstallError,
    applyMagpieUpdatePush: mocks.applyUpdatePush,
    fetchMagpieReleaseManifest: mocks.fetchManifest,
    requestMagpieProcessRestart: () => {},
  }
})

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
    mocks.listQuotaProviders.mockReset()
    mocks.recordQuotaHistory.mockReset().mockResolvedValue(undefined)
    mocks.listGroups.mockReset()
    mocks.createGroup.mockReset()
    mocks.updateGroup.mockReset()
    mocks.deleteGroup.mockReset()
    mocks.fullAccess.mockReset()
    mocks.resetCodex.mockReset()
    mocks.statusline.mockReset()
    mocks.usageSummary.mockReset()
    mocks.usageRequests.mockReset()
    mocks.concurrency.mockReset()
    mocks.inspectInstall.mockReset().mockReturnValue({
      supported: false,
      mode: 'source',
      why: 'source',
    })
    mocks.applyUpdatePush.mockReset()
    mocks.fetchManifest.mockReset()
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

  it('GET quotas/history 记录当前快照并按 provider/user/days 返回历史，受限 Key 403', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'magpie-quota-history-'))
    const prevDir = process.env.IHUI_MAGPIE_ADMIN_DIR
    process.env.IHUI_MAGPIE_ADMIN_DIR = dir
    try {
      mocks.listQuotaProviders.mockResolvedValue([
        {
          id: 'codex',
          accounts: [
            {
              id: 'a1',
              name: 'a@x.com',
              windows: [
                { name: '5 hours', used: 20, resetsAt: '2030-01-01T05:00:00Z' },
                { name: 'Weekly', used: 60 },
              ],
            },
          ],
          keyList: [{ id: 'k1', name: '余额 Key', balance: 12.5, on: true, off: false }],
        },
      ])
      const res = await api.inject({
        method: 'GET',
        url: '/v1/magpie/quotas/history?provider=codex&user=A@x.com&days=2',
        headers: { authorization: 'Bearer test' },
      })
      expect(res.statusCode).toBe(200)
      expect(res.headers['cache-control']).toBe('no-store')
      const body = res.json()
      expect(body.data).toHaveLength(1)
      expect(body.data[0].provider).toBe('codex')
      expect(body.data[0].user).toBe('a@x.com')
      const fiveHours = body.data[0].lines.find((l: { name: string }) => l.name === '5 hours')
      expect(fiveHours.points[0]).toMatchObject({
        left: 80,
        resetsAt: '2030-01-01T05:00:00Z',
        start: '2030-01-01T00:00:00Z',
      })
      const weekly = body.data[0].lines.find((l: { name: string }) => l.name === 'Weekly')
      expect(weekly.points[0]).toMatchObject({ left: 40 })

      const stored = JSON.parse(readFileSync(join(dir, 'quota-history.json'), 'utf8'))
      expect(stored['codex|a@x.com']['5 hours']).toHaveLength(1)
      const balanceStored = JSON.parse(readFileSync(join(dir, 'balance-history.json'), 'utf8'))
      expect(balanceStored['codex|key:k1']).toHaveLength(1)
      expect(balanceStored['codex|key:k1'][0]).toMatchObject({ amount: 12.5 })
      expect(mocks.listQuotaProviders).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'key-1' }),
      )

      const { MagpieGatewayApiError } =
        await import('../src/services/relay-magpie-remote-serving.js')
      mocks.listQuotaProviders.mockRejectedValueOnce(
        new MagpieGatewayApiError('该网关 Key 未被允许查看任何配额卡片', 403, 'gateway_key_held'),
      )
      const denied = await api.inject({
        method: 'GET',
        url: '/v1/magpie/quotas/history',
        headers: { authorization: 'Bearer test' },
      })
      expect(denied.statusCode).toBe(403)
      expect(denied.json()).toMatchObject({ error: 'gateway_key_held' })

      const anon = await api.inject({ method: 'GET', url: '/v1/magpie/quotas/history' })
      expect(anon.statusCode).toBe(401)
    } finally {
      if (prevDir === undefined) delete process.env.IHUI_MAGPIE_ADMIN_DIR
      else process.env.IHUI_MAGPIE_ADMIN_DIR = prevDir
      rmSync(dir, { recursive: true, force: true })
    }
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

  it('update-push 在发布形态拉取清单并执行安装，返回 updated 与空闲重启信息', async () => {
    const prevKey = process.env.MAGPIE_UPDATE_PUBLIC_KEY
    process.env.MAGPIE_UPDATE_PUBLIC_KEY = 'update-public-key'
    try {
      mocks.fullAccess.mockResolvedValueOnce(undefined)
      mocks.inspectInstall.mockReturnValueOnce({ supported: true, mode: 'release' })
      mocks.fetchManifest.mockResolvedValueOnce({
        baseUrl: 'https://releases.example',
        checksums: 'SUM',
        signature: 'SIG',
      })
      const sha = 'a'.repeat(64)
      mocks.applyUpdatePush.mockResolvedValueOnce({
        ok: true,
        code: 'updated',
        version: '2.0.0',
        file: 'magpie-linux',
        sha256: sha,
        bytes: 123,
        replaced: true,
        backupPath: '/opt/magpie/magpie-linux.previous',
        restart: 'pending_idle',
        restartStatus: {
          state: 'waiting',
          version: '2.0.0',
          file: 'magpie-linux',
          startedAt: '2026-12-22T10:00:00.000Z',
          deadlineAt: '2026-12-22T10:05:00.000Z',
          idleAfterMs: 15_000,
        },
      })
      const res = await api.inject({
        method: 'POST',
        url: '/v1/magpie/update-push',
        headers: { authorization: 'Bearer test' },
        payload: {
          version: '2.0.0',
          file: 'magpie-linux',
          currentVersion: '1.0.0',
          releaseBaseUrl: 'https://releases.example/',
        },
      })
      expect(res.statusCode).toBe(200)
      expect(res.headers['cache-control']).toBe('no-store')
      expect(res.json()).toEqual({
        code: 'updated',
        version: '2.0.0',
        file: 'magpie-linux',
        sha256: sha,
        bytes: 123,
        restart: 'pending_idle',
        idleAfterMs: 15_000,
      })
      expect(mocks.fetchManifest).toHaveBeenCalledWith({
        baseUrl: 'https://releases.example/',
      })
      expect(mocks.applyUpdatePush).toHaveBeenCalledWith(
        expect.objectContaining({
          appDir: expect.any(String),
          currentVersion: '1.0.0',
          version: '2.0.0',
          checksums: 'SUM',
          signature: 'SIG',
          publicKey: 'update-public-key',
          file: 'magpie-linux',
          artifactUrl: 'https://releases.example/magpie-linux',
          waitForIdle: true,
          env: process.env,
        }),
      )
    } finally {
      if (prevKey === undefined) delete process.env.MAGPIE_UPDATE_PUBLIC_KEY
      else process.env.MAGPIE_UPDATE_PUBLIC_KEY = prevKey
    }
  })

  it('update-push 缺公钥与安装具名错误按状态码原样返回', async () => {
    const prevKey = process.env.MAGPIE_UPDATE_PUBLIC_KEY
    delete process.env.MAGPIE_UPDATE_PUBLIC_KEY
    try {
      mocks.fullAccess.mockResolvedValue(undefined)
      mocks.inspectInstall.mockReturnValue({ supported: true, mode: 'release' })
      const noKey = await api.inject({
        method: 'POST',
        url: '/v1/magpie/update-push',
        headers: { authorization: 'Bearer test' },
        payload: { version: '2.0.0', file: 'magpie-linux', currentVersion: '1.0.0' },
      })
      expect(noKey.statusCode).toBe(400)
      expect(noKey.json()).toMatchObject({ error: 'update_public_key_required' })

      process.env.MAGPIE_UPDATE_PUBLIC_KEY = 'update-public-key'
      const mod = await import('../src/services/relay-magpie-update-install.js')
      mocks.applyUpdatePush.mockRejectedValueOnce(
        new mod.MagpieUpdateInstallError('哈希不符', 'update_download_hash_mismatch', 400),
      )
      const mismatch = await api.inject({
        method: 'POST',
        url: '/v1/magpie/update-push',
        headers: { authorization: 'Bearer test' },
        payload: {
          version: '2.0.0',
          file: 'magpie-linux',
          currentVersion: '1.0.0',
          checksums: 'SUM',
          signature: 'SIG',
          artifactUrl: 'https://releases.example/magpie-linux',
        },
      })
      expect(mismatch.statusCode).toBe(400)
      expect(mismatch.json()).toMatchObject({
        code: 400,
        error: 'update_download_hash_mismatch',
        errorCode: 'update_download_hash_mismatch',
        message: '哈希不符',
      })
    } finally {
      if (prevKey === undefined) delete process.env.MAGPIE_UPDATE_PUBLIC_KEY
      else process.env.MAGPIE_UPDATE_PUBLIC_KEY = prevKey
    }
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

    const withModel = await api.inject({
      method: 'POST',
      url: '/v1/magpie/statusline?format=json',
      headers: { authorization: 'Bearer test' },
      payload: {
        only: 'claude',
        model: { display_name: 'Claude Opus 5' },
        session: { model: 'claude-opus-5' },
      },
    })
    expect(withModel.statusCode).toBe(200)
    expect(mocks.statusline).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'key-1' }), {
      only: ['claude'],
      model: { display_name: 'Claude Opus 5' },
      session: { model: 'claude-opus-5' },
    })

    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/statusline' })
    expect(anon.statusCode).toBe(401)
  })

  it('usage 汇总透传 period，受限 Key 403 映射，requests 支持分页游标', async () => {
    mocks.usageSummary.mockResolvedValue({
      period: '7d',
      total: { requests: 2, tokens: 30 },
      sessions: [],
      sessionCount: 0,
      through: { requests: 2, tokens: 30 },
      direct: { requests: 0, tokens: 0 },
    })
    const summary = await api.inject({
      method: 'GET',
      url: '/v1/magpie/usage?period=7d',
      headers: { authorization: 'Bearer test' },
    })
    expect(summary.statusCode).toBe(200)
    expect(summary.headers['cache-control']).toBe('no-store')
    expect(summary.json()).toMatchObject({ period: '7d', total: { requests: 2 } })
    expect(mocks.usageSummary).toHaveBeenCalledWith(expect.objectContaining({ id: 'key-1' }), {
      period: '7d',
    })

    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.usageSummary.mockRejectedValueOnce(
      new MagpieGatewayApiError('受限 Key', 403, 'gateway_key_held'),
    )
    const held = await api.inject({
      method: 'GET',
      url: '/v1/magpie/usage',
      headers: { authorization: 'Bearer test' },
    })
    expect(held.statusCode).toBe(403)
    expect(held.json()).toMatchObject({ error: 'gateway_key_held' })

    mocks.usageRequests.mockResolvedValue({
      rows: [{ id: 'u_1', model: 'm' }],
      deleted: [],
      next_cursor: 'next-1',
      has_more: false,
      total: 1,
    })
    const list = await api.inject({
      method: 'GET',
      url: '/v1/magpie/usage/requests?cursor=start&limit=1&agent=claude-code',
      headers: { authorization: 'Bearer test' },
    })
    expect(list.statusCode).toBe(200)
    expect(list.json()).toMatchObject({ total: 1, next_cursor: 'next-1', has_more: false })
    expect(mocks.usageRequests).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'key-1' }),
      expect.objectContaining({ cursor: 'start', limit: '1', agent: 'claude-code' }),
    )

    mocks.usageRequests.mockRejectedValueOnce(
      new MagpieGatewayApiError('游标过期', 410, 'cursor_expired'),
    )
    const expired = await api.inject({
      method: 'GET',
      url: '/v1/magpie/usage/requests?cursor=old',
      headers: { authorization: 'Bearer test' },
    })
    expect(expired.statusCode).toBe(410)
    expect(expired.json()).toMatchObject({ error: 'cursor_expired' })
  })

  it('usage/requests SSE 以 text/event-stream 返回 rows 事件与 id，无 Key 401', async () => {
    mocks.usageRequests.mockResolvedValue({
      rows: [{ id: 'u_1' }],
      deleted: [],
      next_cursor: 'cursor-1',
      has_more: true,
      total: 1,
    })
    const res = await api.inject({
      method: 'GET',
      url: '/v1/magpie/usage/requests?stream=1&cursor=start&once=1',
      headers: { authorization: 'Bearer test' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('text/event-stream')
    expect(res.body).toContain('event: rows')
    expect(res.body).toContain('id: cursor-1')
    expect(res.body).toContain('"next_cursor":"cursor-1"')

    const acceptStream = await api.inject({
      method: 'GET',
      url: '/v1/magpie/usage/requests?once=1',
      headers: { authorization: 'Bearer test', accept: 'text/event-stream' },
    })
    expect(acceptStream.statusCode).toBe(200)
    expect(mocks.usageRequests).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'key-1' }),
      expect.objectContaining({ cursor: 'now' }),
    )

    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/usage/requests' })
    expect(anon.statusCode).toBe(401)
  })

  it('usage/requests 按 Magpie 契约上报：单条/数组原子校验、rid 幂等跳过、400 带 error.index/param', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-usage-route-'))
    const prev = process.env.RELAY_MAGPIE_REPORTED_USAGE_FILE
    const reportedFile = join(dir, 'reported.jsonl')
    process.env.RELAY_MAGPIE_REPORTED_USAGE_FILE = reportedFile
    try {
      const t = new Date(Date.now() - 60_000).toISOString()
      const payload = {
        t,
        agent: 'my-app',
        provider: 'anthropic',
        model: 'claude-sonnet-4-6',
        rid: 'rep-route-1',
        in: 7,
        out: 2,
        cache_read: 9,
        cache_write: 0,
        ms: 2400,
        ttft_ms: 610,
        status: 200,
        req: 'claude-sonnet-4-5',
        served: 'claude-sonnet-4-6',
        providerAccount: 'acc-a',
        providerKeyName: 'key-name-a',
      }
      const first = await api.inject({
        method: 'POST',
        url: '/v1/magpie/usage/reported',
        headers: { authorization: 'Bearer test' },
        payload,
      })
      expect(first.statusCode).toBe(200)
      expect(first.json()).toEqual({
        accepted: 1,
        skipped: 0,
        records: [{ index: 0, rid: 'rep-route-1', status: 'accepted' }],
      })
      const second = await api.inject({
        method: 'POST',
        url: '/v1/magpie/usage/reported',
        headers: { authorization: 'Bearer test' },
        payload: { ...payload, in: 100 },
      })
      expect(second.statusCode).toBe(200)
      expect(second.json()).toEqual({
        accepted: 0,
        skipped: 1,
        records: [{ index: 0, rid: 'rep-route-1', status: 'skipped' }],
      })

      const viaRequests = await api.inject({
        method: 'POST',
        url: '/v1/magpie/usage/requests',
        headers: { authorization: 'Bearer test' },
        payload: [
          { ...payload, rid: 'rep-route-2' },
          { ...payload, rid: 'rep-route-2' },
        ],
      })
      expect(viaRequests.statusCode).toBe(200)
      expect(viaRequests.json()).toEqual({
        accepted: 1,
        skipped: 1,
        records: [
          { index: 0, rid: 'rep-route-2', status: 'accepted' },
          { index: 1, rid: 'rep-route-2', status: 'skipped' },
        ],
      })
      const lines = readFileSync(reportedFile, 'utf8').trim().split('\n')
      expect(lines).toHaveLength(2)
      expect(JSON.parse(lines[1]!)).toMatchObject({
        rid: 'rep-route-2',
        req: 'claude-sonnet-4-5',
        served: 'claude-sonnet-4-6',
        providerKeyName: 'key-name-a',
        account: 'acc-a',
      })
      mocks.usageRequests.mockResolvedValue({
        rows: [{ id: 'u_r2', source: 'reported', origin: 'reported', tokens: 9 }],
        deleted: [],
        next_cursor: null,
        has_more: false,
        total: 1,
        reported: { requests: 2, tokens: 18 },
        through: { requests: 0, tokens: 0 },
        direct: { requests: 2, tokens: 18 },
      })
      const page = await api.inject({
        method: 'GET',
        url: '/v1/magpie/usage/requests?via=reported',
        headers: { authorization: 'Bearer test' },
      })
      expect(page.statusCode).toBe(200)
      expect(page.json()).toMatchObject({
        reported: { requests: 2, tokens: 18 },
        through: { requests: 0, tokens: 0 },
        direct: { requests: 2, tokens: 18 },
      })
      expect(page.json().rows[0]).toMatchObject({ source: 'reported', origin: 'reported' })

      const invalid = await api.inject({
        method: 'POST',
        url: '/v1/magpie/usage/reported',
        headers: { authorization: 'Bearer test' },
        payload: { tokens: 1 },
      })
      expect(invalid.statusCode).toBe(400)
      expect(invalid.json()).toMatchObject({
        error: {
          code: 'usage_record_invalid',
          param: 't',
          index: 0,
          message: 'record 0: t: is required',
        },
      })

      const atomic = await api.inject({
        method: 'POST',
        url: '/v1/magpie/usage/requests',
        headers: { authorization: 'Bearer test' },
        payload: [
          { ...payload, rid: 'rep-route-3' },
          { ...payload, rid: 'rep-route-4', in: -1 },
        ],
      })
      expect(atomic.statusCode).toBe(400)
      expect(atomic.json()).toMatchObject({
        error: {
          code: 'usage_record_invalid',
          param: 'in',
          index: 1,
          message: 'record 1: in: must not be negative',
        },
      })
      expect(readFileSync(reportedFile, 'utf8').trim().split('\n')).toHaveLength(2)

      const anon = await api.inject({
        method: 'POST',
        url: '/v1/magpie/usage/reported',
        payload,
      })
      expect(anon.statusCode).toBe(401)
    } finally {
      if (prev === undefined) delete process.env.RELAY_MAGPIE_REPORTED_USAGE_FILE
      else process.env.RELAY_MAGPIE_REPORTED_USAGE_FILE = prev
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('concurrency 仅完整权限 Key 可读，受限 Key 返回对应错误码', async () => {
    const snapshot = {
      requests: 1,
      waiting: 0,
      tools: 0,
      data: {},
      active: [{ id: 'req_1', agent: 'claude-code', model: 'm', started: 't', ms: 5 }],
    }
    mocks.fullAccess.mockResolvedValue(undefined)
    mocks.concurrency.mockReturnValue(snapshot)
    const ok = await api.inject({
      method: 'GET',
      url: '/v1/magpie/concurrency',
      headers: { authorization: 'Bearer test' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.json()).toEqual(snapshot)

    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.fullAccess.mockRejectedValueOnce(
      new MagpieGatewayApiError('只读 Key', 403, 'gateway_key_read_only'),
    )
    const denied = await api.inject({
      method: 'GET',
      url: '/v1/magpie/concurrency',
      headers: { authorization: 'Bearer test' },
    })
    expect(denied.statusCode).toBe(403)
    expect(denied.json()).toMatchObject({ error: 'gateway_key_read_only' })

    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/concurrency' })
    expect(anon.statusCode).toBe(401)
  })

  it('routing-groups 支持完整权限 CRUD，错误映射与未鉴权 401', async () => {
    const created = { id: 'daily', slug: 'daily', members: [] }
    mocks.createGroup.mockResolvedValue(created)
    const post = await api.inject({
      method: 'POST',
      url: '/v1/magpie/routing-groups',
      headers: { authorization: 'Bearer test' },
      payload: { slug: 'daily', members: ['gpt-6-luna'] },
    })
    expect(post.statusCode).toBe(201)
    expect(post.json()).toEqual(created)
    expect(mocks.createGroup).toHaveBeenCalledWith(expect.objectContaining({ id: 'key-1' }), {
      slug: 'daily',
      members: ['gpt-6-luna'],
    })

    mocks.updateGroup.mockResolvedValue({ id: 'daily', slug: 'daily', enabled: false })
    const patch = await api.inject({
      method: 'PATCH',
      url: '/v1/magpie/routing-groups/daily',
      headers: { authorization: 'Bearer test' },
      payload: { enabled: false },
    })
    expect(patch.statusCode).toBe(200)
    expect(mocks.updateGroup).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'key-1' }),
      'daily',
      { enabled: false },
    )

    mocks.deleteGroup.mockResolvedValue({ deleted: true, slug: 'daily' })
    const del = await api.inject({
      method: 'DELETE',
      url: '/v1/magpie/routing-groups/daily',
      headers: { authorization: 'Bearer test' },
    })
    expect(del.statusCode).toBe(200)
    expect(del.json()).toEqual({ deleted: true, slug: 'daily' })
    expect(mocks.deleteGroup).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'key-1' }),
      'daily',
    )

    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.createGroup.mockRejectedValueOnce(
      new MagpieGatewayApiError('路由组 slug 已被占用', 409, 'routing_group_slug_in_use'),
    )
    const conflict = await api.inject({
      method: 'POST',
      url: '/v1/magpie/routing-groups',
      headers: { authorization: 'Bearer test' },
      payload: { slug: 'daily' },
    })
    expect(conflict.statusCode).toBe(409)
    expect(conflict.json()).toMatchObject({ error: 'routing_group_slug_in_use' })

    const anon = await api.inject({
      method: 'DELETE',
      url: '/v1/magpie/routing-groups/daily',
    })
    expect(anon.statusCode).toBe(401)
  })

  it('route-events 快照/续读/409 snapshot_required 与 SSE route 事件流', async () => {
    resetMagpieRouteEventsForTest()
    const initial = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events/snapshot',
      headers: { authorization: 'Bearer test' },
    })
    expect(initial.statusCode).toBe(200)
    expect(initial.json()).toEqual({ cursor: 0, active: [], routes: [] })

    recordGatewayRouteStart({
      id: 'rt_route_1',
      agent: 'codex',
      model: 'gpt-5',
      provider: 'openai',
    })
    const snap = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events/snapshot',
      headers: { authorization: 'Bearer test' },
    })
    expect(snap.statusCode).toBe(200)
    expect(snap.json()).toMatchObject({
      cursor: 1,
      active: [
        { id: 'rt_route_1', agent: 'codex', model: 'gpt-5', provider: 'openai', phase: 'upstream' },
      ],
    })

    const missing = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events',
      headers: { authorization: 'Bearer test' },
    })
    expect(missing.statusCode).toBe(409)
    expect(missing.json()).toMatchObject({ error: 'snapshot_required' })
    const invalid = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events?after=bad',
      headers: { authorization: 'Bearer test' },
    })
    expect(invalid.statusCode).toBe(409)
    const future = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events?after=99',
      headers: { authorization: 'Bearer test' },
    })
    expect(future.statusCode).toBe(409)

    recordGatewayRouteEnd('rt_route_1', { status: 200, failed: false, ttft_ms: 42 })
    const stream = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events?after=0&once=1',
      headers: { authorization: 'Bearer test' },
    })
    expect(stream.statusCode).toBe(200)
    expect(stream.headers['content-type']).toContain('text/event-stream')
    expect(stream.body).toContain('event: route')
    expect(stream.body).toContain('id: 2')
    expect(stream.body).toContain('"kind":"done"')
    expect(stream.body).toContain('"phase":"done"')
    expect(stream.body).toContain('"status":200')
    expect(stream.body).toContain('"ttft_ms":42')

    const { MagpieGatewayApiError } = await import('../src/services/relay-magpie-remote-serving.js')
    mocks.fullAccess.mockRejectedValueOnce(
      new MagpieGatewayApiError('受限 Key', 403, 'gateway_key_held'),
    )
    const held = await api.inject({
      method: 'GET',
      url: '/v1/magpie/route-events/snapshot',
      headers: { authorization: 'Bearer test' },
    })
    expect(held.statusCode).toBe(403)
    expect(held.json()).toMatchObject({ error: 'gateway_key_held' })

    const anon = await api.inject({ method: 'GET', url: '/v1/magpie/route-events/snapshot' })
    expect(anon.statusCode).toBe(401)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
