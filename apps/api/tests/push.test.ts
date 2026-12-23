// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterAll, beforeAll, vi } from 'vitest'
import Fastify, { type FastifyError } from 'fastify'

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
  },
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { execute: vi.fn().mockResolvedValue([]) },
}))

// 夹具按 SDB-47 后的真实契约:stub 分支不再返回成功
vi.mock('../src/services/push-provider.js', () => ({
  detectPushProvider: vi.fn(() => 'stub'),
  isHuaweiPushConfigured: vi.fn(() =>
    Boolean(process.env.HUAWEI_PUSH_APP_ID && process.env.HUAWEI_PUSH_APP_SECRET),
  ),
  isHuaweiHarmonyPushConfigured: vi.fn(() => false),
  sendPushBatch: vi
    .fn()
    .mockResolvedValue([{ provider: 'stub', success: false, error: 'push_not_configured' }]),
}))

import { pushRoutes, adminPushRoutes } from '../src/routes/push'

describe('push routes', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    server.setErrorHandler((error: FastifyError, _request, reply) => {
      const statusCode =
        error.statusCode && error.statusCode >= 400 && error.statusCode < 600
          ? error.statusCode
          : 500
      reply.status(statusCode).send({
        code: statusCode,
        message: statusCode >= 500 ? '服务器错误' : error.message,
      })
    })
    await server.register(pushRoutes, { prefix: '/api' })
    await server.register(adminPushRoutes, { prefix: '/api/admin' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  it('GET /api/push/provider 公开端点返回 200 + provider=stub', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/push/provider' })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.code).toBe(0)
    expect(body.data.provider).toBe('stub')
    // Expo 托管腿按 token 形态分流，不占 provider 名，但要能被读到（否则误判"无通道"）
    expect(body.data.expo).toBe(true)
    expect(body.data.vendor.huawei).toBe(false)
  })

  it('GET /api/push/provider 按真实服务端凭据上报华为通道是否可用', async () => {
    const prevId = process.env.HUAWEI_PUSH_APP_ID
    const prevSecret = process.env.HUAWEI_PUSH_APP_SECRET
    process.env.HUAWEI_PUSH_APP_ID = 'test-app-id'
    process.env.HUAWEI_PUSH_APP_SECRET = 'test-secret'
    try {
      const res = await server.inject({ method: 'GET', url: '/api/push/provider' })
      expect(res.statusCode).toBe(200)
      expect(JSON.parse(res.body).data.vendor.huawei).toBe(true)
    } finally {
      if (prevId === undefined) delete process.env.HUAWEI_PUSH_APP_ID
      else process.env.HUAWEI_PUSH_APP_ID = prevId
      if (prevSecret === undefined) delete process.env.HUAWEI_PUSH_APP_SECRET
      else process.env.HUAWEI_PUSH_APP_SECRET = prevSecret
    }
  })

  it('POST /api/push/devices/register 未登录返回 401', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/push/devices/register',
      body: { deviceToken: 'token-abc' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('POST /api/push/devices/unregister 未登录返回 401', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/push/devices/unregister',
      body: { deviceToken: 'token-abc' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('POST /api/admin/push/send 未登录返回 401', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/admin/push/send',
      body: { title: 't', body: 'b', tokens: ['t1'] },
    })
    expect(res.statusCode).toBe(401)
  })

  it('GET /api/admin/push/devices 未登录返回 401', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/admin/push/devices' })
    expect(res.statusCode).toBe(401)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
