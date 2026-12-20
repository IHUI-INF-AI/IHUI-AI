// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async () => {},
}))

import adminRelayPluginAuthRoutes from '../admin/relay-plugin-auth.js'

describe('admin 插件登录管理路由', () => {
  let app: FastifyInstance
  let root: string
  const prevDir = process.env.RELAY_PLUGIN_DIR
  const prevCfg = process.env.RELAY_PLUGIN_AUTH_CONFIG

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'ihui-plugin-auth-route-'))
    const pluginDir = path.join(root, 'plugins')
    mkdirSync(pluginDir, { recursive: true })
    writeFileSync(
      path.join(pluginDir, 'auth.mjs'),
      `export default {
  name: 'AuthRoutePlugin',
  auth: {
    provider: 'demo-provider',
    async usage(getAuth) {
      const a = await getAuth()
      return {
        plan: 'Team',
        windows: [{ name: '5 hours', used: 12, resetsAt: '2026-12-31T00:00:00Z' }],
        actions: [{ id: 'reset', label: '用一次重置' }],
        user: 'key=' + a.key.length,
      }
    },
    async action(getAuth, _provider, { id }) {
      await getAuth()
      return { message: 'done:' + id, url: 'https://demo.example/billing' }
    },
    methods: [{
      type: 'api', label: 'Demo Key',
      authorize: async (inputs) => ({ type: 'api', key: inputs.apiKey }),
    }],
  },
}`,
    )
    process.env.RELAY_PLUGIN_DIR = pluginDir
    process.env.RELAY_PLUGIN_AUTH_CONFIG = path.join(root, 'plugin-auth.json')
    app = Fastify({ logger: false })
    await app.register(adminRelayPluginAuthRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    rmSync(root, { recursive: true, force: true })
    if (prevDir === undefined) delete process.env.RELAY_PLUGIN_DIR
    else process.env.RELAY_PLUGIN_DIR = prevDir
    if (prevCfg === undefined) delete process.env.RELAY_PLUGIN_AUTH_CONFIG
    else process.env.RELAY_PLUGIN_AUTH_CONFIG = prevCfg
  })

  it('列表、开始登录、退出，均不回显凭据', async () => {
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-auth-providers',
    })
    expect(listRes.statusCode).toBe(200)
    expect(listRes.json().data.list).toEqual([
      expect.objectContaining({
        provider: 'demo-provider',
        plugin: 'AuthRoutePlugin',
        serves: true,
        signedIn: false,
      }),
    ])

    const startRes = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/start',
      payload: {
        provider: 'demo-provider',
        methodIndex: 0,
        inputs: { apiKey: 'route-secret-key' },
      },
    })
    expect(startRes.statusCode).toBe(200)
    expect(startRes.json().data).toEqual({
      status: 'signed-in',
      provider: 'demo-provider',
      plugin: 'AuthRoutePlugin',
      credentialType: 'api',
    })
    expect(startRes.body).not.toContain('route-secret-key')

    const after = await app.inject({ method: 'GET', url: '/api/admin/relay/plugin-auth-providers' })
    expect(after.json().data.list[0]).toMatchObject({ signedIn: true, credentialType: 'api' })
    expect(after.body).not.toContain('route-secret-key')

    const out = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/logout',
      payload: { provider: 'demo-provider' },
    })
    expect(out.json().data).toEqual({ provider: 'demo-provider', removed: true })

    const missing = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/start',
      payload: { provider: 'unknown' },
    })
    expect(missing.statusCode).toBe(400)
    expect(missing.json().message).toContain('未找到插件登录提供方')
  })

  it('用量查询与卡片操作：返回 usage/action 且不回显凭据，未登录报 400', async () => {
    const login = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/start',
      payload: {
        provider: 'demo-provider',
        methodIndex: 0,
        inputs: { apiKey: 'route-usage-secret' },
      },
    })
    expect(login.statusCode).toBe(200)

    const usage = await app.inject({ method: 'GET', url: '/api/admin/relay/plugin-auth-usage' })
    expect(usage.statusCode).toBe(200)
    expect(usage.json().data.list).toEqual([
      expect.objectContaining({
        provider: 'demo-provider',
        plugin: 'AuthRoutePlugin',
        supported: true,
        plan: 'Team',
        actions: [{ id: 'reset', label: '用一次重置' }],
      }),
    ])
    expect(usage.body).not.toContain('route-usage-secret')

    const action = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/action',
      payload: { provider: 'demo-provider', id: 'reset' },
    })
    expect(action.statusCode).toBe(200)
    expect(action.json().data).toEqual({
      provider: 'demo-provider',
      id: 'reset',
      message: 'done:reset',
      url: 'https://demo.example/billing',
    })

    await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/logout',
      payload: { provider: 'demo-provider' },
    })
    const actionAfterLogout = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-auth/action',
      payload: { provider: 'demo-provider', id: 'reset' },
    })
    expect(actionAfterLogout.statusCode).toBe(400)
    expect(actionAfterLogout.json().message).toContain('尚未登录')
  })
})
