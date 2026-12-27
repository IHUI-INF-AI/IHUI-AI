import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'

vi.mock('../src/config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://mock:mock@localhost:5432/mock',
    REDIS_URL: 'redis://localhost:6379/0',
    JWT_SECRET: 'news-mcp-csrf-test-secret-at-least-32-chars-0123456789',
    AI_SERVICE_URL: 'http://localhost:8803',
  },
}))

import csrfPlugin from '../src/plugins/csrf.js'

// @vitest-environment node
describe('资讯公开 MCP 的 CSRF 白名单', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(cookie)
    await server.register(csrfPlugin)
    server.post('/api/news/mcp', async (_req, reply) => reply.send({ jsonrpc: '2.0', id: 1, result: {} }))
    server.post('/api/news/other', async (_req, reply) => reply.send({ ok: true }))
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  it('匿名 POST /api/news/mcp 放行到路由层（机器客户端不带 CSRF）', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/news/mcp',
      headers: { 'content-type': 'application/json' },
      payload: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ jsonrpc: '2.0', id: 1, result: {} })
  })

  it('不连带放行同族兄弟写端点', async () => {
    const res = await server.inject({ method: 'POST', url: '/api/news/other' })
    expect(res.statusCode).toBe(403)
  })
})