// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import Fastify from 'fastify'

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

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async () => undefined),
}))

/** 把 drizzle SQL 对象拍平成文本与绑定参数，用来验证 WHERE 关键字没有被当成参数。 */
function describeSql(query: unknown): { text: string; params: unknown[] } {
  const flat: unknown[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (node && typeof node === 'object') {
      const record = node as { queryChunks?: unknown; value?: unknown }
      if ('queryChunks' in record) {
        walk(record.queryChunks)
        return
      }
      if (Array.isArray(record.value)) {
        record.value.forEach(walk)
        return
      }
    }
    flat.push(node)
  }
  walk(query)
  const strings = flat.filter((part): part is string => typeof part === 'string')
  const params = flat.filter((part) => typeof part !== 'string')
  return { text: strings.join(' '), params }
}

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))

function mockExecuteImplementation() {
  execute.mockImplementation(async (query: unknown) => {
    const { text, params } = describeSql(query)
    if (params.includes('WHERE')) throw new Error('WHERE 被 drizzle 当成绑定参数')
    if (text.includes('count(*)')) return [{ count: 1 }]
    return [
      {
        id: '00000000-0000-0000-0000-000000000001',
        member_id: '00000000-0000-0000-0000-000000000002',
        device_type: 'android',
        device_token: 'test-token',
        is_active: true,
        created_at: new Date('2027-01-02T00:00:00Z'),
        updated_at: new Date('2027-01-02T00:00:00Z'),
      },
    ]
  })
}

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { execute },
}))

vi.mock('../src/services/push-provider.js', () => ({
  detectPushProvider: vi.fn(() => 'stub'),
  isHuaweiPushConfigured: vi.fn(() => false),
  isHuaweiHarmonyPushConfigured: vi.fn(() => false),
  sendPushBatch: vi.fn(),
}))

import { adminPushRoutes } from '../src/routes/push'

describe('GET /api/admin/push/devices 筛选参数', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    mockExecuteImplementation()
    await server.register(adminPushRoutes, { prefix: '/api/admin' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  it('isActive=true 生成合法 WHERE 参数，不再把 WHERE 绑定成 $1', async () => {
    execute.mockClear()
    const res = await server.inject({
      method: 'GET',
      url: '/api/admin/push/devices?page=1&pageSize=20&isActive=true',
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.code).toBe(0)
    expect(body.data.total).toBe(1)
    expect(body.data.list).toHaveLength(1)
    expect(execute).toHaveBeenCalledTimes(2)
    const firstQuery = execute.mock.calls[0]?.[0]
    const parsed = describeSql(firstQuery)
    expect(parsed.params).not.toContain('WHERE')
    expect(parsed.params).toContain(true)
    expect(parsed.text).toContain('WHERE')
  })
})
