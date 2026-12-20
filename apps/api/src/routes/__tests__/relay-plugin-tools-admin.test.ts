// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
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

import adminRelayPluginToolsRoutes from '../admin/relay-plugin-tools.js'

describe('admin 插件工具列表路由', () => {
  let app: FastifyInstance
  let root: string
  const prevDir = process.env.RELAY_PLUGIN_DIR

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'ihui-plugin-tools-admin-'))
    const dir = path.join(root, 'plugins')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      path.join(dir, 'tools.mjs'),
      `export default {
  name: 'ToolsAdmin',
  tool: {
    ping: {
      description: '连通性检查',
      args: { type: 'object', properties: { text: { type: 'string' } } },
      execute: ({ text }) => 'pong:' + text,
    },
  },
}`,
    )
    process.env.RELAY_PLUGIN_DIR = dir
    app = Fastify({ logger: false })
    await app.register(adminRelayPluginToolsRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    rmSync(root, { recursive: true, force: true })
    if (prevDir === undefined) delete process.env.RELAY_PLUGIN_DIR
    else process.env.RELAY_PLUGIN_DIR = prevDir
  })

  it('返回 MCP 地址、工具定义卡与插件归属', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/admin/relay/plugin-tools' })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      endpoint: '/mcp/magpie/tools',
      tools: [expect.objectContaining({ name: 'ToolsAdmin_ping', description: '连通性检查' })],
      plugins: [{ plugin: 'ToolsAdmin', shortName: 'ToolsAdmin', tools: ['ToolsAdmin_ping'] }],
      card: expect.objectContaining({
        transport: { endpoint: '/mcp/magpie/tools', method: 'POST', type: 'streamable-http' },
      }),
    })
  })
})
