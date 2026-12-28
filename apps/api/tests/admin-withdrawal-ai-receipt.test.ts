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
  selectResponses: [] as unknown[][],
  aiCalls: [] as Array<{ image: string; expectedAmountCents: number }>,
  aiError: null as unknown,
  aiExtraction: {
    isReturnReceipt: true,
    returnReference: 'RET-AI-001',
    rawReturnReference: 'RET-AI-001',
    amount: 1,
    refundedAt: '2026-11-29 10:20:00',
    channel: '银行',
    payerName: null,
    payeeName: null,
    failureReason: '账户信息错误，原路退回',
    confidence: 96,
    model: 'vision-test',
  },
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn(async (request: { userId?: string }) => {
    request.userId = H.adminId
  }),
}))

vi.mock('../src/services/withdrawal-receipt-ai.js', () => ({
  extractWithdrawalReturnReceipt: vi.fn(async (image: string, expectedAmountCents: number) => {
    H.aiCalls.push({ image, expectedAmountCents })
    if (H.aiError) throw H.aiError
    return H.aiExtraction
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
              return H.selectResponses.shift() ?? []
            },
          }),
        }),
      }),
    },
  }
})

import { AppError } from '../src/errors/AppError.js'
import { adminShopRoutes } from '../src/routes/admin-shop-routes.js'

const FLOW_ID = '77777777-7777-4777-8777-777777777777'
const IMAGE = `data:image/png;base64,${'A'.repeat(120)}`

describe('后台 AI 识别退回回单', () => {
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
    H.selectResponses = []
    H.aiCalls = []
    H.aiError = null
    H.aiExtraction = {
      isReturnReceipt: true,
      returnReference: 'RET-AI-001',
      rawReturnReference: 'RET-AI-001',
      amount: 1,
      refundedAt: '2026-11-29 10:20:00',
      channel: '银行',
      payerName: null,
      payeeName: null,
      failureReason: '账户信息错误，原路退回',
      confidence: 96,
      model: 'vision-test',
    }
  })

  it('非已审批单拒绝 AI 识别，不调用模型', async () => {
    H.selectResponses = [[{ id: FLOW_ID, status: 0, amount: 98, fee: 2, originalAmount: 100 }]]
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/ai-return-receipt`,
      payload: { image: IMAGE },
    })
    expect(res.statusCode).toBe(409)
    expect(H.aiCalls).toHaveLength(0)
  })

  it('识别成功返回凭证号、金额校验与无重复占用', async () => {
    H.selectResponses = [
      [
        {
          id: FLOW_ID,
          status: 1,
          amount: 98,
          fee: 2,
          originalAmount: 100,
          partnerTradeNo: 'BILL-1',
        },
      ],
      [],
    ]
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/ai-return-receipt`,
      payload: { image: IMAGE },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data.extraction.returnReference).toBe('RET-AI-001')
    expect(body.data.checks.amountMatches).toBe(true)
    expect(body.data.checks.duplicate).toBe(false)
    expect(H.aiCalls[0]?.expectedAmountCents).toBe(100)
  })

  it('凭证号已被其他提现单占用时返回 duplicate 警告', async () => {
    H.selectResponses = [
      [
        {
          id: FLOW_ID,
          status: 1,
          amount: 98,
          fee: 2,
          originalAmount: 100,
          partnerTradeNo: 'BILL-1',
        },
      ],
      [{ id: '88888888-8888-4888-8888-888888888888', partnerTradeNo: 'BILL-OTHER' }],
    ]
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/ai-return-receipt`,
      payload: { image: IMAGE },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.checks).toMatchObject({
      duplicate: true,
      duplicateOutBillNo: 'BILL-OTHER',
    })
  })

  it('模型识别为非回单时返回 422，不写失败', async () => {
    H.selectResponses = [
      [
        {
          id: FLOW_ID,
          status: 1,
          amount: 98,
          fee: 2,
          originalAmount: 100,
          partnerTradeNo: 'BILL-1',
        },
      ],
    ]
    H.aiError = new AppError(
      '这张图不像退回回单，请换一张清晰的退款/退回详情截图',
      422,
      'NOT_RETURN_RECEIPT',
    )
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/ai-return-receipt`,
      payload: { image: IMAGE },
    })
    expect(res.statusCode).toBe(422)
    expect(res.json().message).toContain('不像退回回单')
  })

  it('模型服务异常返回 502，不把识别故障写成业务失败', async () => {
    H.selectResponses = [
      [
        {
          id: FLOW_ID,
          status: 1,
          amount: 98,
          fee: 2,
          originalAmount: 100,
          partnerTradeNo: 'BILL-1',
        },
      ],
    ]
    H.aiError = new Error('socket hang up')
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${FLOW_ID}/ai-return-receipt`,
      payload: { image: IMAGE },
    })
    expect(res.statusCode).toBe(502)
    expect(res.json().message).toBe('AI 识别失败，请手动填写退回凭证号')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
