// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterAll, beforeAll, vi } from 'vitest'
import Fastify from 'fastify'

// Mock config 避免导入?env 校验触发 process.exit(1)
vi.mock('../src/config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    PORT: 8802,
    HOST: '0.0.0.0',
    LOG_LEVEL: 'info',
    CORS_ORIGIN: 'http://localhost:8801',
    DATABASE_URL: 'postgres://localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!!',
    JWT_EXPIRES_IN: '7d',
    AI_SERVICE_URL: 'http://localhost:8803',
    AGENT_API_KEY: '',
  },
}))

const { mockAuthenticate } = vi.hoisted(() => ({
  mockAuthenticate: vi.fn(),
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: mockAuthenticate,
}))

import { chatRoutes } from '../src/routes/chat'

beforeAll(() => {
  const err = Object.assign(new Error('Authentication required'), { statusCode: 401 })
  mockAuthenticate.mockRejectedValue(err)
})

describe('chat routes', () => {
  const server = Fastify({ logger: false })

  afterAll(async () => {
    await server.close()
  })

  it('GET /api/chat/conversations 未登录返?401', async () => {
    await server.register(chatRoutes, { prefix: '/api/chat' })
    await server.ready()

    const res = await server.inject({ method: 'GET', url: '/api/chat/conversations' })
    expect(res.statusCode).toBe(401)
  })

  it('POST /api/chat/conversations 未登录返?401', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/chat/conversations',
      body: {},
    })
    expect(res.statusCode).toBe(401)
  })

  it('GET /api/chat/favorites 未登录返?401', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/chat/favorites' })
    expect(res.statusCode).toBe(401)
  })

  it('DELETE /api/chat/messages/:id 未登录返?401', async () => {
    const res = await server.inject({
      method: 'DELETE',
      url: '/api/chat/messages/00000000-0000-4000-8000-000000000000',
    })
    expect(res.statusCode).toBe(401)
  })
})

describe('agent/stream 越权校验', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    delete process.env.AGENT_API_KEY
    await server.register(chatRoutes, { prefix: '/api/chat' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  it('未登录调?/agent/stream 返回 401', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/chat/agent/stream',
      body: { botId: 'bot-1', userId: 'user-a', query: 'hi' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('登录用户 A ?targetUserId=user-b 时返?403', async () => {
    mockAuthenticate.mockImplementationOnce(async (request: any) => {
      request.userId = 'user-a'
    })
    const res = await server.inject({
      method: 'POST',
      url: '/api/chat/agent/stream',
      body: { botId: 'bot-1', userId: 'user-b', query: 'hi' },
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().message).toContain('无权操作')
  })

  it('登录用户 A ?targetUserId=user-a 时通过越权校验,进入本地 Agent 链路', async () => {
    mockAuthenticate.mockImplementationOnce(async (request: any) => {
      request.userId = 'user-a'
    })
    const res = await server.inject({
      method: 'POST',
      url: '/api/chat/agent/stream',
      body: { botId: 'bot-1', userId: 'user-a', query: 'hi' },
    })
    // 2026-11-28 起 /agent/stream 已本地化,不再要求 AGENT_API_KEY;本用例的 mock 环境
    // 没有 agent/DB 夹具,因此进入业务层后以 500 退出——关键是否定 401/403 鉴权失败。
    expect(res.statusCode).toBe(500)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
