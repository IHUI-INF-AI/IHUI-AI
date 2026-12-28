import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({ select: vi.fn() }))

vi.mock('../../db/index.js', () => ({
  db: {},
  dbRead: { select: (...args: unknown[]) => state.select(...args) },
}))

import { getPricingSuggestions } from '../price-history-service.js'

const dialect = new PgDialect()

function chain(result: unknown, onWhere?: (cond: unknown) => void) {
  const q = {
    from: () => q,
    where: (cond: unknown) => {
      onWhere?.(cond)
      return q
    },
    groupBy: () => q,
    having: () => q,
    orderBy: () => q,
    limit: () => q,
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return q
}

describe('price history pricing suggestions external scope', () => {
  beforeEach(() => {
    state.select.mockReset()
  })

  it('调价建议的调用流水聚合排除管理员、测试账号与内部自用调用', async () => {
    let whereCond: unknown
    state.select
      .mockImplementationOnce(() =>
        chain(
          [
            {
              modelId: 'demo-model',
              avgRevenueCents: '100',
              avgMultiplier: 1,
              callCount: 10,
              byokCallCount: 0,
              avgByokFeeCents: null,
              avgByokUpstreamCostCents: null,
            },
          ],
          (cond) => {
            whereCond = cond
          },
        ),
      )
      .mockImplementation(() => chain([]))

    const suggestions = await getPricingSuggestions()
    expect(suggestions).toHaveLength(1)

    expect(whereCond).toBeDefined()
    const built = dialect.sqlToQuery(whereCond as never)
    expect(built.sql).toContain('internalTest')
    expect(built.sql).toContain('isTestCall')
    expect(built.sql).toContain('is_system_admin = true')
    expect(built.sql).toContain('role_id, 0) >= 1')
    expect(built.params).toContain('^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)')
  })
})