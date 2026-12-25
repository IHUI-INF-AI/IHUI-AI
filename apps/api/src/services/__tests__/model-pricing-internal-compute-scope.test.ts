import { describe, it, expect } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import { buildLiveInternalComputeSql } from '../model-pricing-admin.js'

const dialect = new PgDialect()

describe('live internal compute scope', () => {
  it('内部自用算力口径覆盖管理员角色与 isTestCall 探针调用', () => {
    const query = dialect.sqlToQuery(
      buildLiveInternalComputeSql({
        sinceIso: '2026-12-01T00:00:00.000Z',
        untilIso: '2026-12-25T00:00:00.000Z',
      }) as never,
    )

    expect(query.sql).toContain('is_system_admin')
    expect(query.sql).toContain('role_id')
    expect(query.sql).toContain('internalTest')
    expect(query.sql).toContain('isTestCall')
    expect(query.params).toContain('^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)')
  })
})