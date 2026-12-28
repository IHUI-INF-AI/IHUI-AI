import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('../../db/index.js', () => ({
  dbRead: { execute: state.execute },
}))

import { getPrivacyMaskAudit } from '../relay-privacy-audit-service.js'

const dialect = new PgDialect()

describe('privacy mask audit service', () => {
  beforeEach(() => {
    state.execute.mockReset()
  })

  it('汇总脱敏摘要与最近命中记录，不返回原文', async () => {
    state.execute.mockImplementation(async (query: unknown) => {
      const text = dialect.sqlToQuery(query as never).sql
      if (text.includes('masked_calls')) {
        return {
          rows: [
            {
              masked_calls: 3,
              total_hits: 8,
              total_distinct: 5,
              warned_calls: 1,
              blocked_calls: 1,
            },
          ],
        }
      }
      if (text.includes('jsonb_array_elements_text')) {
        return {
          rows: [
            { kind: 'api_key', calls: 3 },
            { kind: 'email', calls: 2 },
          ],
        }
      }
      return {
        rows: [
          {
            id: 'row-1',
            model: 'gpt-test',
            provider_code: 'openai',
            status: 'success',
            http_status: 200,
            created_at: new Date('2026-12-20T12:00:00.000Z'),
            protocol: 'chat',
            privacy_masked: {
              enabled: true,
              hits: 2,
              distinct: 2,
              kinds: ['email', 'api_key'],
              warned: 1,
            },
          },
        ],
      }
    })

    const result = await getPrivacyMaskAudit({ days: 30, limit: 20 })

    expect(result.windowDays).toBe(30)
    expect(result.summary).toEqual({
      maskedCalls: 3,
      totalHits: 8,
      totalDistinct: 5,
      warnedCalls: 1,
      blockedCalls: 1,
    })
    expect(result.kinds).toEqual([
      { kind: 'api_key', calls: 3 },
      { kind: 'email', calls: 2 },
    ])
    expect(result.recent).toEqual([
      {
        id: 'row-1',
        createdAt: '2026-12-20T12:00:00.000Z',
        model: 'gpt-test',
        providerCode: 'openai',
        status: 'success',
        httpStatus: 200,
        protocol: 'chat',
        hits: 2,
        distinct: 2,
        kinds: ['email', 'api_key'],
        warned: true,
        blocked: false,
      },
    ])
    expect(JSON.stringify(result)).not.toContain('secret')
  })

  it('窗口天数与条数限制在安全范围内', async () => {
    state.execute.mockResolvedValue({ rows: [] })
    const result = await getPrivacyMaskAudit({ days: 999, limit: 999 })
    expect(result.windowDays).toBe(90)
    expect(result.summary.maskedCalls).toBe(0)
    expect(result.recent).toEqual([])
  })

  it('兼容驱动直接返回数组与 PostgreSQL 字符串时间', async () => {
    state.execute.mockImplementation(async (query: unknown) => {
      const text = dialect.sqlToQuery(query as never).sql
      if (text.includes('masked_calls')) {
        return [
          { masked_calls: 1, total_hits: 2, total_distinct: 2, warned_calls: 1, blocked_calls: 0 },
        ]
      }
      if (text.includes('jsonb_array_elements_text')) return [{ kind: 'email', calls: 1 }]
      return [
        {
          id: 'row-array',
          model: 'accept-masked-model',
          provider_code: null,
          status: 'success',
          http_status: 200,
          created_at: '2026-12-21 01:12:31.351882+08',
          protocol: 'chat',
          privacy_masked: JSON.stringify({ hits: 2, distinct: 2, kinds: ['email'], warned: 1 }),
        },
      ]
    })

    const result = await getPrivacyMaskAudit({ days: 30, limit: 20 })

    expect(result.summary.maskedCalls).toBe(1)
    expect(result.kinds).toEqual([{ kind: 'email', calls: 1 }])
    expect(result.recent[0]).toMatchObject({
      id: 'row-array',
      createdAt: '2026-12-20T17:12:31.351Z',
      hits: 2,
      kinds: ['email'],
      warned: true,
    })
  })
})
