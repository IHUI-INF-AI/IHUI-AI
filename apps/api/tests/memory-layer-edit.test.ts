// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PATCH /api/memory/layers/:layer/:id 契约测试（2026-12-20）。
 *
 * 只验 HTTP 契约与落库形态，不触真实数据库：文本去空白、空串/非法层拒绝、
 * 不属于当前用户的条目返回 404、程序记忆撞唯一键返回 409，以及语义层改写
 * 刻意不动 embedding 列（零付费、保住原向量召回）。
 */
import Fastify from 'fastify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.AI_SERVICE_URL ??= 'http://test-ai-service:8802'
})

const dbState = vi.hoisted(() => ({
  rows: [] as Array<{ id: string }>,
  error: null as (Error & { code?: string }) | null,
  updates: 0,
  lastTable: null as unknown,
  lastSet: null as Record<string, unknown> | null,
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  dbRead: {},
  db: {
    select: () => {
      const chain: Record<string, unknown> = {}
      chain.from = () => chain
      chain.where = () => chain
      chain.limit = async () => dbState.rows
      return chain
    },
    update: (table: unknown) => {
      dbState.updates += 1
      dbState.lastTable = table
      return {
        set: (values: Record<string, unknown>) => {
          dbState.lastSet = values
          return {
            where: () => {
              const settle = () =>
                dbState.error ? Promise.reject(dbState.error) : Promise.resolve(dbState.rows)
              return {
                returning: settle,
                then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
                  settle().then(resolve, reject),
              }
            },
          }
        },
      }
    },
  },
}))
vi.mock('../src/db/queries.js', () => ({ isSystemAdminUser: vi.fn(async () => false) }))
vi.mock('../src/plugins/auth.js', () => ({
  checkAuthOrInternalService: vi.fn(async () => true),
}))
vi.mock('../src/utils/ai-service-fetch.js', () => ({ aiServiceFetch: vi.fn() }))

import { memoryRoutes } from '../src/routes/memory.js'

async function buildApp() {
  const app = Fastify()
  app.addHook('onRequest', async (request) => {
    ;(request as { userId?: string }).userId = 'user-1'
  })
  await app.register(memoryRoutes, { prefix: '/api' })
  return app
}

let app: Awaited<ReturnType<typeof buildApp>>

beforeEach(async () => {
  dbState.rows = [{ id: 'm1' }]
  dbState.error = null
  dbState.updates = 0
  dbState.lastTable = null
  dbState.lastSet = null
  app = await buildApp()
})

afterEach(async () => {
  await app.close()
})

describe('PATCH /api/memory/layers/:layer/:id', () => {
  it('改写语义记忆：文本去空白、返回 noise，且刻意不碰 embedding 列', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/memory/layers/semantic/m1',
      payload: { text: '  用户常住长春  ' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      code: 0,
      data: { id: 'm1', layer: 'semantic', text: '用户常住长春', noise: false },
    })
    expect(dbState.lastSet).toEqual({ content: '用户常住长春' })
    expect('embedding' in (dbState.lastSet ?? {})).toBe(false)
  })

  it('改写情景记忆：summary 跟着 content 同步，且截到列宽 500 以内', async () => {
    const longText = '长'.repeat(620)
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/memory/layers/episodic/m1',
      payload: { text: longText },
    })
    expect(res.statusCode).toBe(200)
    expect(dbState.lastSet?.content).toBe(longText)
    expect(String(dbState.lastSet?.summary)).toHaveLength(500)
  })

  it('空文本与非法层都在触库前拒绝', async () => {
    const empty = await app.inject({
      method: 'PATCH',
      url: '/api/memory/layers/semantic/m1',
      payload: { text: '   ' },
    })
    expect(empty.statusCode).toBe(400)
    const badLayer = await app.inject({
      method: 'PATCH',
      url: '/api/memory/layers/secret/m1',
      payload: { text: '新内容' },
    })
    expect(badLayer.statusCode).toBe(400)
    expect(dbState.updates).toBe(0)
  })

  it('不属于当前用户的条目返回 404，不冒充改写成功', async () => {
    dbState.rows = []
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/memory/layers/user/m1',
      payload: { text: '新内容' },
    })
    expect(res.statusCode).toBe(404)
  })

  it('程序记忆撞唯一键时返回 409 与可读说明', async () => {
    const conflict = Object.assign(new Error('duplicate key'), { code: '23505' })
    dbState.error = conflict
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/memory/layers/procedural/m1',
      payload: { text: '重复的用法模式' },
    })
    expect(res.statusCode).toBe(409)
    expect(res.json().message).toContain('完全相同的程序记忆')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
