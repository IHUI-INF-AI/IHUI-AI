// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const hoisted = vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  return {
    forwardCalls: [] as Array<{ url: string; payload: unknown }>,
    recordCalls: [] as Array<Record<string, unknown>>,
  }
})

vi.mock('../../plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: Record<string, unknown>) => {
    request.apiKey = { id: 1, userId: 7, allowedModels: [] as string[] }
  },
}))
vi.mock('../v1-mcp-gateway.js', () => ({
  forwardToAiService: async (_request: unknown, url: string, _method: string, payload: unknown) => {
    hoisted.forwardCalls.push({ url, payload })
    return { ok: true, data: { answer: 'from-ai-service', results: [{ title: 'AI', url: 'https://ai.example/' }] } }
  },
  isMcpToolsAllowed: () => true,
}))
vi.mock('../../services/permission-entries.js', () => ({
  requireEntryPermission: async () => {},
  permissionDeniedMessage: () => null,
}))
vi.mock('../../services/relay-billing-service.js', () => ({
  recordCall: async (entry: Record<string, unknown>) => {
    hoisted.recordCalls.push(entry)
  },
}))

import magpieToolsMcpRoutes from '../magpie-tools-mcp.js'
import { configurePluginSearchApi } from '../../services/relay-plugin-search-service.js'

describe('Magpie 工具 MCP 路由：插件搜索优先与回落', () => {
  let app: FastifyInstance
  let root: string
  const prevDir = process.env.RELAY_PLUGIN_DIR
  const prevCfg = process.env.RELAY_PLUGIN_SEARCH_CONFIG

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'ihui-magpie-mcp-route-'))
    const pluginDir = path.join(root, 'plugins')
    mkdirSync(pluginDir, { recursive: true })
    writeFileSync(
      path.join(pluginDir, 'demo.mjs'),
      `export default {
  search: {
    demo: {
      name: 'Demo', keyOptional: true,
      async execute({ query }) {
        return [{ title: 'P:' + query, url: 'https://plugin.example/', text: '来自插件' }]
      },
    },
  },
}`,
    )
    process.env.RELAY_PLUGIN_DIR = pluginDir
    process.env.RELAY_PLUGIN_SEARCH_CONFIG = path.join(root, 'plugin-search-apis.json')
    app = Fastify({ logger: false })
    await app.register(magpieToolsMcpRoutes, { prefix: '/api' })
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

  const callSearch = (query: string) =>
    app.inject({
      method: 'POST',
      url: '/api/mcp/magpie/search',
      payload: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'web_search', arguments: { query, max_results: 4 } },
      },
    })

  it('已启用插件搜索 API 命中时不转发 ai-service', async () => {
    hoisted.forwardCalls.length = 0
    await configurePluginSearchApi('demo:demo', { enabled: true })
    const res = await callSearch('长春')
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.result.structuredContent).toMatchObject({
      tool: 'web_search',
      ok: true,
      source: 'plugin:demo:demo',
      results: [{ title: 'P:长春', url: 'https://plugin.example/', text: '来自插件' }],
    })
    expect(hoisted.forwardCalls).toHaveLength(0)
    expect(hoisted.recordCalls.some((c) => c.model === 'mcp-tool-web_search' && c.status === 'success')).toBe(true)
  })

  it('禁用插件搜索后回落到 ai-service 转发', async () => {
    hoisted.forwardCalls.length = 0
    await configurePluginSearchApi('demo:demo', { enabled: false })
    const res = await callSearch('回落查询')
    expect(res.statusCode).toBe(200)
    expect(hoisted.forwardCalls).toHaveLength(1)
    expect(hoisted.forwardCalls[0]?.payload).toMatchObject({
      name: 'web_search',
      arguments: { query: '回落查询', max_results: 4 },
    })
    const body = res.json()
    expect(JSON.stringify(body.result)).toContain('from-ai-service')
  })
})