// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  clearPluginMarketCache,
  searchPluginMarket,
} from '../relay-plugin-market-service.js'

interface FetchCall {
  url: string
  headers?: Record<string, string>
}

function jsonResponse(data: unknown): Response {
  return { ok: true, status: 200, json: async () => data } as Response
}

function makeFetch(calls: FetchCall[], fail?: 'github' | 'npm'): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, ...(init?.headers ? { headers: init.headers as Record<string, string> } : {}) })
    if (url.includes('api.github.com')) {
      if (fail === 'github') throw new Error('github down')
      return jsonResponse({
        items: [
          {
            full_name: 'acme/magpie-plugin-demo',
            html_url: 'https://github.com/acme/magpie-plugin-demo',
            description: 'Demo community plugin',
            stargazers_count: 42,
            topics: ['magpie-plugin', 'search'],
            updated_at: '2026-12-19T00:00:00Z',
            owner: { login: 'acme', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' },
          },
        ],
      })
    }
    if (fail === 'npm') throw new Error('npm down')
    return jsonResponse({
      objects: [
        {
          package: {
            name: 'magpie-plugin-npm',
            version: '1.2.3',
            description: 'NPM plugin package',
            links: {
              npm: 'https://www.npmjs.com/package/magpie-plugin-npm',
              repository: 'https://github.com/acme/npm-plugin',
            },
            keywords: ['magpie-plugin'],
          },
          updated_at: '2026-12-18T00:00:00Z',
        },
      ],
    })
  }) as unknown as typeof fetch
}

beforeEach(() => clearPluginMarketCache())
afterEach(() => clearPluginMarketCache())

describe('插件市场发现服务', () => {
  it('合并 GitHub topic 与 npm 关键词结果，支持查询过滤与 5 分钟缓存', async () => {
    const calls: FetchCall[] = []
    const fetchImpl = makeFetch(calls)
    const first = await searchPluginMarket('', { fetchImpl, ttlMs: 60_000 })
    expect(calls).toHaveLength(2)
    expect(calls.some((c) => c.url.includes('topic%3Amagpie-plugin') && c.url.includes('sort=stars'))).toBe(true)
    expect(calls.some((c) => c.url.includes('registry.npmjs.org'))).toBe(true)
    expect(calls.find((c) => c.url.includes('api.github.com'))?.headers?.['User-Agent']).toBe(
      'IHUI-Relay-Plugin-Market',
    )
    expect(first.cached).toBe(false)
    expect(first.sources).toEqual({
      github: { ok: true, count: 1 },
      npm: { ok: true, count: 1 },
    })
    expect(first.items).toEqual([
      expect.objectContaining({
        id: 'gh:acme/magpie-plugin-demo',
        source: 'github',
        installSpec: 'github:acme/magpie-plugin-demo',
        stars: 42,
        owner: 'acme',
        avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4',
      }),
      expect.objectContaining({
        id: 'npm:magpie-plugin-npm',
        source: 'npm',
        installSpec: 'npm:magpie-plugin-npm',
        version: '1.2.3',
        url: 'https://github.com/acme/npm-plugin',
        owner: 'acme',
        avatarUrl: 'https://avatars.githubusercontent.com/acme?size=96',
      }),
    ])

    const second = await searchPluginMarket('NPM', { fetchImpl, ttlMs: 60_000 })
    expect(calls).toHaveLength(2)
    expect(second.cached).toBe(true)
    expect(second.items.map((x) => x.id)).toEqual(['npm:magpie-plugin-npm'])

    const byKeyword = await searchPluginMarket('search', { fetchImpl, ttlMs: 60_000 })
    expect(byKeyword.items.map((x) => x.id)).toEqual(['gh:acme/magpie-plugin-demo'])
  })

  it('单个来源失败不影响另一个来源并记录错误', async () => {
    const calls: FetchCall[] = []
    const result = await searchPluginMarket('', { fetchImpl: makeFetch(calls, 'github') })
    expect(result.sources.github).toEqual({ ok: false, count: 0, error: 'github down' })
    expect(result.sources.npm).toEqual({ ok: true, count: 1 })
    expect(result.items.map((x) => x.id)).toEqual(['npm:magpie-plugin-npm'])
  })
})