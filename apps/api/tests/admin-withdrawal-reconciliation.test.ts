// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

const H = vi.hoisted(() => ({
  adminId: '22222222-2222-4222-8222-222222222222',
  limitResponses: [] as unknown[][],
  updateError: null as unknown,
  failError: null as unknown,
  auditError: null as unknown,
  audits: [] as Array<Record<string, unknown>>,
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async (request: { userId?: string }) => {
    request.userId = H.adminId
  }),
}))

vi.mock('../src/db/commission-queries.js', () => ({
  failWithdrawal: vi.fn(async () => {
    if (H.failError) throw H.failError
    return undefined
  }),
  recordWithdrawalPaymentConflict: vi.fn(async (input: Record<string, unknown>) => {
    if (H.auditError) throw H.auditError
    H.audits.push(input)
  }),
}))

vi.mock('../src/db/index.js', async () => {
  const tableName = (table: unknown): string =>
    (table as Record<symbol, string> | undefined)?.[Symbol.for('drizzle:Name')] ?? ''
  return {
    db: {
      select: () => ({
        from: (table: unknown) => ({
          where: () => ({
            limit: async () => {
              if (tableName(table) !== 'withdrawal_flows') return []
              return H.limitResponses.shift() ?? []
            },
          }),
        }),
      }),
      update: (table: unknown) => ({
        set: () => ({
          where: () => ({
            returning: async () => {
              if (tableName(table) !== 'withdrawal_flows') return []
              if (H.updateError) throw H.updateError
              return []
            },
          }),
        }),
      }),
    },
  }
})

import { adminShopRoutes } from '../src/routes/admin-shop-routes.js'

const FLOW_ID = '77777777-7777-4777-8777-777777777777'

function uniqueError(constraint: string): Error {
  const error = new Error(`duplicate key value violates unique constraint "${constraint}"`)
  Object.assign(error, { cause: { code: '23505', constraint_name: constraint } })
  return error
}

describe('后台手工回单/退回凭证冲突转 409 并落审计', () => {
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
    H.limitResponses = []
    H.updateError = null
    H.failError = null
    H.auditError = null
    H.audits = []
  })

  it('手工完成撞 payment_no：409 并记录 manual_payment_no', async () => {
    H.limitResponses = [[], [{ partnerTradeNo: 'BILL-MANUAL' }]]
    H.updateError = uniqueError('withdrawal_flows_payment_no_uq')

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/complete`,
      payload: { paymentNo: 'DUP-PAY-001' },
    })

    expect(res.statusCode).toBe(409)
    expect(res.json().message).toBe('该回单号已被其他提现单使用')
    expect(H.audits[0]).toMatchObject({
      kind: 'manual_payment_no',
      outBillNo: 'BILL-MANUAL',
      transferBillNo: 'DUP-PAY-001',
    })
  })

  it('退回凭证撞 return_reference：409 并记录 return_reference', async () => {
    H.limitResponses = [[{ partnerTradeNo: 'BILL-FAIL' }]]
    H.failError = uniqueError('withdrawal_flows_return_reference_uq')

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/fail`,
      payload: { reason: '银行退回', returnReference: 'RET-DUP-001' },
    })

    expect(res.statusCode).toBe(409)
    expect(res.json().message).toBe('该退回凭证号已登记到其他提现单，需核对')
    expect(H.audits[0]).toMatchObject({
      kind: 'return_reference',
      outBillNo: 'BILL-FAIL',
      transferBillNo: 'RET-DUP-001',
    })
  })

  it('审计写入失败不改变 409，避免把冲突变成 500', async () => {
    H.limitResponses = [[{ partnerTradeNo: 'BILL-FAIL' }]]
    H.failError = uniqueError('withdrawal_flows_return_reference_uq')
    H.auditError = new Error('audit insert failed')

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/fail`,
      payload: { reason: '银行退回', returnReference: 'RET-DUP-002' },
    })

    expect(res.statusCode).toBe(409)
    expect(H.audits).toHaveLength(0)
  })

  it('退回凭证号含空格或中文：400，不触发业务写入', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/fail`,
      payload: { reason: '银行退回', returnReference: '银行 退回' },
    })

    expect(res.statusCode).toBe(400)
    expect(H.failError).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
