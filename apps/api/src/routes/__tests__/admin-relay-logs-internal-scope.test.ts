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
        leftJoin: () => q,
        where: (cond: unknown) => {
          state.whereConds.push(cond)
          return q
        },
        groupBy: () => q,
        orderBy: () => q,
        limit: () => {
          const terminal = {
            offset: () => Promise.resolve(state.results.shift() ?? []),
            then: (
              resolve: (v: unknown) => unknown,
              reject: (e: unknown) => unknown,
            ) => Promise.resolve(state.results.shift() ?? []).then(resolve, reject),
          }
          return terminal
        },
        then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
          Promise.resolve(state.results.shift() ?? []).then(resolve, reject),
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

  it('调用明细 scope=external 只查对外业务调用', async () => {
    state.results.push([], [{ c: 0 }])
    const res = await app.inject({ method: 'GET', url: '/api/admin/relay/logs?scope=external' })
    expect(res.statusCode).toBe(200)
    expect(state.whereConds).toHaveLength(2)
    for (const cond of state.whereConds) {
      const built = dialect.sqlToQuery(cond as never)
      expect(built.sql).toContain('internalTest')
      expect(built.sql).toContain('isTestCall')
      expect(built.sql).toContain('is_system_admin = true')
      expect(built.sql).toContain('is distinct from')
    }
  })

  it('调用明细 scope=internal 只查内部自用调用', async () => {
    state.results.push([], [{ c: 0 }])
    const res = await app.inject({ method: 'GET', url: '/api/admin/relay/logs?scope=internal' })
    expect(res.statusCode).toBe(200)
    expect(state.whereConds).toHaveLength(2)
    for (const cond of state.whereConds) {
      const built = dialect.sqlToQuery(cond as never)
      expect(built.sql).toContain("= 'true'")
      expect(built.sql).toContain('exists (select 1 from users u')
      expect(built.sql).toContain('is_system_admin = true')
    }
  })
})