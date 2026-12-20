import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('../../db/index.js', () => ({
  dbRead: { execute: state.execute },
}))

import { generateInsights } from '../relay-insights-service.js'

const dialect = new PgDialect()

describe('relay insights cost anomaly SQL', () => {
  beforeEach(() => {
    state.execute.mockReset()
  })

  it('成本异常维度外层只引用子查询输出列，不引用不存在的 created_at/cost_cents', async () => {
    let costSql = ''
    state.execute.mockImplementation(async (query: unknown) => {
      const sqlText = dialect.sqlToQuery(query as never).sql
      if (sqlText.includes('avg7_cents')) {
        costSql = sqlText
        return { rows: [{ yesterday_cents: 0, avg7_cents: 0 }] }
      }
      return { rows: [] }
    })

    const result = await generateInsights()

    expect(costSql).toContain('THEN daily_total ELSE 0')
    expect(costSql).not.toContain('THEN cost_cents')
    expect(costSql).not.toContain("now() AT TIME ZONE 'Asia/Shanghai' - interval '1 day','YYYY-MM-DD') THEN created_at")
    expect(result.summary).toEqual({ critical: 0, warning: 0, info: 0 })
  })
})