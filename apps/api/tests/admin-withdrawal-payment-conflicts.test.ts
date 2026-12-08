// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
})

const H = vi.hoisted(() => ({
  adminId: '22222222-2222-4222-8222-222222222222',
  updates: [] as Array<Record<string, unknown>>,
  rows: [] as Array<Record<string, unknown>>,
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async (request: { userId?: string }) => {
    request.userId = H.adminId
  }),
}))

vi.mock('../src/db/index.js', async () => {
  const { PgDialect } = await import('drizzle-orm/pg-core')
  const dialect = new PgDialect()
  const tableName = (table: unknown): string =>
    (table as Record<symbol, string> | undefined)?.[Symbol.for('drizzle:Name')] ?? ''
  function filtered(params: unknown[]): Array<Record<string, unknown>> {
    return H.rows.filter((row) => {
      if (params.includes('open') && row.status !== 'open') return false
      if (params.includes('resolved') && row.status !== 'resolved') return false
      const uuid = params.find(
        (p): p is string =>
          typeof p === 'string' &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p),
      )
      if (uuid && row.id !== uuid) return false
      return true
    })
  }
  return {
    db: {
      select: (fields?: unknown) => ({
        from: (table: unknown) => {
          if (tableName(table) !== 'withdrawal_payment_conflicts') {
            return { where: () => ({ limit: async () => [], offset: async () => [] }) }
          }
          let params: unknown[] = []
          const q = {
            where: (condition: unknown) => {
              params = dialect.sqlToQuery(condition as never).params
              return q
            },
            orderBy: () => q,
            limit: () => q,
            offset: async () => filtered(params),
            then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
              Promise.resolve(
                fields && typeof fields === 'object' && 'c' in fields
                  ? [{ c: filtered(params).length }]
                  : filtered(params),
              ).then(resolve, reject),
          }
          return q
        },
      }),
      update: (table: unknown) => ({
        set: (values: Record<string, unknown>) => ({
          where: () => ({
            returning: async () => {
              if (tableName(table) !== 'withdrawal_payment_conflicts') return []
              H.updates.push(values)
              const row = H.rows[0]
              if (row) Object.assign(row, values)
              return row ? [{ id: row.id }] : []
            },
          }),
        }),
      }),
    },
  }
})

import { adminShopRoutes } from '../src/routes/admin-shop-routes.js'

describe('后台回单号冲突列表与核对', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(adminShopRoutes, { prefix: '/api/admin' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    H.updates.length = 0
    H.rows = [
      {
        id: '33333333-3333-4333-8333-333333333333',
        kind: 'wechat_payment_no',
        outBillNo: 'BILL-IN',
        transferBillNo: 'WX-OUT',
        ownerFlowId: '44444444-4444-4444-8444-444444444444',
        ownerPartnerTradeNo: 'BILL-OWNER',
        status: 'open',
        attemptCount: 3,
        firstSeenAt: new Date('2026-11-29T04:00:00Z'),
        lastSeenAt: new Date('2026-11-29T04:05:00Z'),
        lastError: 'duplicate payment_no',
        payload: { state: 'SUCCESS' },
        resolvedAt: null,
        resolvedBy: null,
        resolutionNote: null,
      },
    ]
  })

  it('列表返回冲突双方单号/占用次数/状态', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/shop/withdrawals/payment-conflicts?status=open&page=1&pageSize=10',
    })

    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data.total).toBe(1)
    expect(body.data.list[0]).toMatchObject({
      kind: 'wechat_payment_no',
      outBillNo: 'BILL-IN',
      transferBillNo: 'WX-OUT',
      ownerPartnerTradeNo: 'BILL-OWNER',
      attemptCount: 3,
      status: 'open',
    })
  })

  it('核对动作写 resolved / resolvedBy，重复核对幂等', async () => {
    const id = '33333333-3333-4333-8333-333333333333'
    const first = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/payment-conflicts/${id}/resolve`,
      payload: {},
    })
    expect(first.statusCode).toBe(200)
    expect(H.updates[0]).toMatchObject({
      status: 'resolved',
      resolvedBy: H.adminId,
      resolutionNote: null,
    })
    expect(H.updates[0]!.resolvedAt).toBeInstanceOf(Date)

    const second = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/payment-conflicts/${id}/resolve`,
      payload: {},
    })
    expect(second.statusCode).toBe(200)
    expect(second.json().data).toMatchObject({ status: 'resolved', idempotent: true })
  })

  it('未知 id 返回 404，不写审计字段', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/shop/withdrawals/payment-conflicts/99999999-9999-4999-8999-999999999999/resolve',
      payload: {},
    })
    expect(res.statusCode).toBe(404)
    expect(H.updates).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
