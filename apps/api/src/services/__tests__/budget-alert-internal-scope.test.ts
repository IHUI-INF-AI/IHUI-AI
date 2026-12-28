// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import { and, sql } from 'drizzle-orm'
import { LIVE_COST_RECORD_INTERNAL_TEST_FILTER } from '../external-business-scope.js'

const state = vi.hoisted(() => ({ whereConds: [] as unknown[] }))

vi.mock('../../db/index.js', () => {
  const db = {
    select: (cols?: Record<string, unknown>) => {
      if (!cols) {
        const q = {
          from: () => q,
          where: () =>
            Promise.resolve([
              {
                id: 'budget-1',
                scope: 'user',
                scopeKey: 'user-1',
                dailyTokenLimit: 1000,
                monthlyCostLimit: '10',
              },
            ]),
        }
        return q
      }
      const q = {
        from: () => q,
        where: (cond: unknown) => {
          state.whereConds.push(cond)
          return q
        },
        groupBy: () => Promise.resolve([]),
      }
      return q
    },
  }
  return { db }
})

import { checkBudgetAlerts } from '../budget-alert-service.js'

const dialect = new PgDialect()

describe('budget alert external scope', () => {
  beforeEach(() => {
    state.whereConds.length = 0
  })

  it('定时预算扫描聚合用量时排除管理员、测试账号及内部自用记录', async () => {
    const result = await checkBudgetAlerts({} as never)
    expect(result.scanned).toBe(1)
    expect(state.whereConds).toHaveLength(1)

    const built = dialect.sqlToQuery(state.whereConds[0] as never)
    expect(built.sql).toContain('internalTest')
    expect(built.sql).toContain('is_system_admin = true')
    expect(built.sql).toContain('role_id, 0) >= 1')
    expect(built.params).toContain('^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)')
    expect(built.sql).not.toContain('and and')
  })

  it('成本记录过滤条件放入 Drizzle and() 后不会拼出非法的 and and', () => {
    const built = dialect.sqlToQuery(and(sql`1=1`, LIVE_COST_RECORD_INTERNAL_TEST_FILTER)!)
    expect(built.sql).not.toContain('and and')
    expect(built.sql).toContain('is_system_admin = true')
    expect(built.sql).toContain('role_id, 0) >= 1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
