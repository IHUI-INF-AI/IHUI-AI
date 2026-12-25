import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { PgDialect } from 'drizzle-orm/pg-core'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@127.0.0.1:5399/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

const state = vi.hoisted(() => ({
  whereConds: [] as unknown[],
  results: [] as unknown[],
}))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async () => undefined),
}))

vi.mock('../../db/index.js', () => ({
  db: {},
  dbRead: {
    select: () => {
      const q = {
        from: () => q,
        where: (cond: unknown) => {
          state.whereConds.push(cond)
          return q
        },
        groupBy: () => q,
        orderBy: () => q,
        limit: () => Promise.resolve(state.results.shift() ?? []),
      }
      return q
    },
  },
}))

import relayLogsRoutes from '../admin/relay-logs'

const dialect = new PgDialect()

describe('admin relay logs external scope', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify()
    await app.register(relayLogsRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    state.whereConds.length = 0
    state.results.length = 0
  })

  it('调用统计排除管理员、测试账号与内部自用调用', async () => {
    state.results.push([
      {
        groupKey: 'demo-model',
        callCount: 2,
        totalTokens: '100',
        promptTokens: '60',
        completionTokens: '40',
        successCount: 2,
        errorCount: 0,
        avgLatencyMs: 100,
        totalCostCents: '10',
      },
    ])

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/logs/stats?groupBy=model&startDate=2026-12-01&endDate=2026-12-25',
    })
    expect(res.statusCode).toBe(200)
    expect(state.whereConds).toHaveLength(1)

    const built = dialect.sqlToQuery(state.whereConds[0] as never)
    expect(built.sql).toContain('internalTest')
    expect(built.sql).toContain('isTestCall')
    expect(built.sql).toContain('is_system_admin = true')
    expect(built.sql).toContain('role_id, 0) >= 1')
    expect(built.params).toContain('^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)')
    expect(built.sql).not.toContain('and and')
  })

  it('错误聚类排除管理员、测试账号与内部自用调用', async () => {
    state.results.push([
      {
        errorPrefix: 'upstream timeout',
        count: 1,
        lastSeen: new Date('2026-12-25T00:00:00Z'),
        sampleLogId: 'log-1',
      },
    ])

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/relay/logs/error-clusters?startDate=2026-12-01&endDate=2026-12-25',
    })
    expect(res.statusCode).toBe(200)
    expect(state.whereConds).toHaveLength(1)

    const built = dialect.sqlToQuery(state.whereConds[0] as never)
    expect(built.sql).toContain('internalTest')
    expect(built.sql).toContain('isTestCall')
    expect(built.sql).toContain('is_system_admin = true')
    expect(built.sql).toContain('role_id, 0) >= 1')
    expect(built.params).toContain('^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)')
    expect(built.sql).not.toContain('and and')
  })
})