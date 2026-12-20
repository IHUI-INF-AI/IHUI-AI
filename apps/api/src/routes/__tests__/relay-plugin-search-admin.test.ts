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

import adminRelayPluginSearchRoutes from '../admin/relay-plugin-search.js'

describe('admin 插件搜索 API 管理路由', () => {
  let app: FastifyInstance
  let root: string
  const prevDir = process.env.RELAY_PLUGIN_DIR
  const prevCfg = process.env.RELAY_PLUGIN_SEARCH_CONFIG

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'ihui-plugin-search-route-'))
    const pluginDir = path.join(root, 'plugins')
    mkdirSync(pluginDir, { recursive: true })
    writeFileSync(
      path.join(pluginDir, 'demo.mjs'),
      `export default {
  search: {
    demo: {
      name: 'Demo', keyOptional: true,
      async execute({ query }) {
        return [{ title: 'T:' + query, url: 'https://demo.example/' }]
      },
    },
  },
}`,
    )
    process.env.RELAY_PLUGIN_DIR = pluginDir
    process.env.RELAY_PLUGIN_SEARCH_CONFIG = path.join(root, 'plugin-search-apis.json')
    app = Fastify({ logger: false })
    await app.register(adminRelayPluginSearchRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    rmSync(root, { recursive: true, force: true })
    if (prevDir === undefined) delete process.env.RELAY_PLUGIN_DIR
    else process.env.RELAY_PLUGIN_DIR = prevDir
    if (prevCfg === undefined) delete process.env.RELAY_PLUGIN_SEARCH_CONFIG
    else process.env.RELAY_PLUGIN_SEARCH_CONFIG = prevCfg
  })

  it('列出发现接口、配置、试搜、移除，Key 不回显', async () => {
    const listRes = await app.inject({ method: 'GET', url: '/api/admin/relay/plugin-search-apis' })
    expect(listRes.statusCode).toBe(200)
    expect(listRes.json().data.list).toEqual([
      expect.objectContaining({ key: 'demo:demo', configured: false, enabled: false }),
    ])

    const cfgRes = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-search-apis/configure',
      payload: { id: 'demo:demo', key: 'super-secret-key', enabled: true },
    })
    expect(cfgRes.statusCode).toBe(200)
    expect(cfgRes.json().data).toMatchObject({ key: 'demo:demo', configured: true, enabled: true, hasKey: true })
    expect(cfgRes.body).not.toContain('super-secret-key')

    const testRes = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-search-apis/test',
      payload: { id: 'demo:demo', query: '长春', count: 3 },
    })
    expect(testRes.statusCode).toBe(200)
    expect(testRes.json().data).toEqual({
      id: 'demo:demo',
      count: 1,
      results: [{ title: 'T:长春', url: 'https://demo.example/' }],
    })

    const removeRes = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-search-apis/remove',
      payload: { id: 'demo:demo' },
    })
    expect(removeRes.statusCode).toBe(200)
    expect(removeRes.json().data).toEqual({ id: 'demo:demo', removed: true })

    const afterRes = await app.inject({ method: 'GET', url: '/api/admin/relay/plugin-search-apis' })
    expect(afterRes.json().data.list[0]).toMatchObject({ key: 'demo:demo', configured: false, enabled: false })
    expect(afterRes.body).not.toContain('super-secret-key')
  })

  it('参数校验与未启用试搜返回 400', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-search-apis/configure',
      payload: {},
    })
    expect(bad.statusCode).toBe(400)
    const unconfigured = await app.inject({
      method: 'POST',
      url: '/api/admin/relay/plugin-search-apis/test',
      payload: { id: 'demo:demo', query: 'x' },
    })
    expect(unconfigured.statusCode).toBe(400)
    expect(unconfigured.json().message).toContain('未启用')
  })
})