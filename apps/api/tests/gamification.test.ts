// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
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
  },
}))

import { gamificationRoutes } from '../src/routes/gamification'

describe('gamification routes', () => {
  const server = Fastify({ logger: false })

  afterAll(async () => {
    await server.close()
  })

  beforeAll(async () => {
    await server.register(gamificationRoutes, { prefix: '/api/zhihui-value' })
    await server.ready()
  })

  const AUTHED: Array<[string, 'GET' | 'POST', string]> = [
    ['GET /api/zhihui-value/leaderboard 未登录返 401', 'GET', '/api/zhihui-value/leaderboard'],
    ['POST /api/zhihui-value/checkin 未登录返 401', 'POST', '/api/zhihui-value/checkin'],
    ['GET /api/zhihui-value/checkin/today 未登录返 401', 'GET', '/api/zhihui-value/checkin/today'],
    ['GET /api/zhihui-value/checkin/history 未登录返 401', 'GET', '/api/zhihui-value/checkin/history'],
    ['GET /api/zhihui-value/levels 未登录返 401', 'GET', '/api/zhihui-value/levels'],
    ['GET /api/zhihui-value/levels/current 未登录返 401', 'GET', '/api/zhihui-value/levels/current'],
  ]

  it.each(AUTHED)('%s', async (_label, method, url) => {
    const res = await server.inject({ method, url })
    expect(res.statusCode).toBe(401)
  })

  const REMOVED: Array<[string, 'GET' | 'POST', string]> = [
    ['旧积分总览', 'GET', '/api/zhihui-value/points'],
    ['旧积分流水', 'GET', '/api/zhihui-value/points/transactions'],
    ['旧管理员调整', 'POST', '/api/zhihui-value/points/admin/adjust'],
    ['旧签到路径', 'POST', '/api/zhihui-value/sign-in'],
  ]

  it.each(REMOVED)('%s 已下线(404)', async (_label, method, url) => {
    const res = await server.inject({ method, url, ...(method === 'POST' ? { payload: {} } : {}) })
    expect(res.statusCode).toBe(404)
  })
})
