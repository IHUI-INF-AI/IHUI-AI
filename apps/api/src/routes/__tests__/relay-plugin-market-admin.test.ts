// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: async () => {},
}))

import adminRelayPluginMarketRoutes from '../admin/relay-plugin-market.js'
import { clearPluginMarketCache } from '../../services/relay-plugin-market-service.js'

describe('admin 插件市场发现路由', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(adminRelayPluginMarketRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clearPluginMarketCache()
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET search 返回合并结果，POST refresh 清缓存重拉', async () => {
    clearPluginMarketCache()
    let calls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        calls++
        const url = String(input)
        if (url.includes('api.github.com')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              items: [
                {
                  full_name: 'acme/route-plugin',
                  html_url: 'https://github.com/acme/route-plugin',
                  description: 'Route plugin',
                  stargazers_count: 7,
                  topics: ['magpie-plugin'],
                },
              ],
            }),
          }
        }
        return { ok: true, status: 200, json: async () => ({ objects: [] }) }
      }),
    )
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-market/search?q=route&limit=5',
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      query: 'route',
      items: [expect.objectContaining({ id: 'gh:acme/route-plugin', source: 'github' })],
      sources: { github: { ok: true, count: 1 }, npm: { ok: true, count: 0 } },
    })
    const firstCalls = calls

    const again = await app.inject({ method: 'GET', url: '/api/admin/relay/plugin-market/search' })
    expect(again.statusCode).toBe(200)
    expect(again.json().data.cached).toBe(true)
    expect(calls).toBe(firstCalls)

    const refreshed = await app.inject({ method: 'POST', url: '/api/admin/relay/plugin-market/refresh' })
    expect(refreshed.statusCode).toBe(200)
    expect(refreshed.json().data.cached).toBe(false)
    expect(calls).toBe(firstCalls * 2)
  })

  it('参数非法返回 400', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/plugin-market/search?limit=999',
    })
    expect(res.statusCode).toBe(400)
  })
})