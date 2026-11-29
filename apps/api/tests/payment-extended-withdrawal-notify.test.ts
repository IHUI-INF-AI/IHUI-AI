// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { PgDialect } from 'drizzle-orm/pg-core'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.REDIS_URL ??= 'redis://localhost:6379/0'
})

const { mockTransaction, mockVerifyCallbackSignature, mockConsumeNotifyNonce, mockRecordConflict } =
  vi.hoisted(() => ({
    mockTransaction: vi.fn(),
    mockVerifyCallbackSignature: vi.fn(),
    mockConsumeNotifyNonce: vi.fn(),
    mockRecordConflict: vi.fn(),
  }))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { transaction: mockTransaction },
}))

vi.mock('../src/db/commission-queries.js', () => ({
  recordWithdrawalPaymentConflict: mockRecordConflict,
  failWithdrawal: vi.fn(),
}))

vi.mock('../src/services/wechat-pay.js', () => ({
  verifyCallbackSignature: mockVerifyCallbackSignature,
  consumeNotifyNonce: mockConsumeNotifyNonce,
  isWechatPayConfigured: vi.fn().mockReturnValue(false),
  jsapiPrepay: vi.fn(),
  buildJsapiSign: vi.fn(),
  deductRecurring: vi.fn(),
  generateOutTradeNo: vi.fn(),
}))

vi.mock('../src/services/alipay.js', () => ({
  isAlipayConfigured: vi.fn().mockReturnValue(false),
  buildSignedUrl: vi.fn(),
}))

vi.mock('../src/services/order-service.js', () => ({ placeOrder: vi.fn() }))

import { paymentExtendedRoutes } from '../src/routes/payment-extended.js'

const NOTIFY_URL = '/api/payments/withdrawal/notify'

function notifyHeaders(): Record<string, string> {
  return {
    'content-type': 'application/json',
    'wechatpay-timestamp': '1700000000',
    'wechatpay-nonce': 'nonce-raw',
    'wechatpay-signature': 'sig-raw',
  }
}

// 空 tx:select 链返回 0 行(流水不存在,事务空转成功),update 链可 await
const emptyTx = {
  select: () => ({
    from: () => ({ where: () => ({ for: () => ({ limit: async () => [] }) }) }),
  }),
  update: () => ({ set: () => ({ where: async () => undefined }) }),
}

function tableName(table: unknown): string {
  return (table as Record<symbol, string> | undefined)?.[Symbol.for('drizzle:Name')] ?? ''
}

function feeFlowTx(
  updates: Array<{ table: string; values: Record<string, unknown> }>,
  flow: Record<string, unknown>,
) {
  return {
    select: () => ({
      from: (table: unknown) => ({
        where: () => ({
          for: () => ({
            limit: async () => (tableName(table) === 'withdrawal_flows' ? [flow] : []),
          }),
        }),
      }),
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          updates.push({ table: tableName(table), values })
        },
      }),
    }),
  }
}

describe('提现回调 rawBody 与失败重投(F-16/F-17)', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(paymentExtendedRoutes, { prefix: '/api' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    mockTransaction.mockReset()
    mockVerifyCallbackSignature.mockReset().mockReturnValue(true)
    mockConsumeNotifyNonce.mockReset().mockResolvedValue('ok')
    mockRecordConflict.mockReset().mockResolvedValue(undefined)
  })

  it('F-16:验签使用原始报文字节,而不是 JSON.stringify 后的规范化文本', async () => {
    const raw = '{"out_bill_no":"BILL-RAW","state":"SUCCESS", "amount":1.10}'
    mockTransaction.mockRejectedValueOnce(new Error('db down'))
    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: raw,
    })

    expect(res.statusCode).toBe(500)
    expect(mockVerifyCallbackSignature).toHaveBeenCalledTimes(1)
    const [ts, nonce, signedRaw, sig] = mockVerifyCallbackSignature.mock.calls[0]!
    expect(ts).toBe('1700000000')
    expect(nonce).toBe('nonce-raw')
    // 变异自证:改回 JSON.stringify(request.body) 会得到
    // {"out_bill_no":"BILL-RAW","state":"SUCCESS","amount":1.1}(空格丢失、1.10 变 1.1)。
    expect(signedRaw).toBe(raw)
    expect(sig).toBe('sig-raw')
  })

  it('F-17:事务失败回 FAIL/500,且不消费 nonce(保证重投可重放)', async () => {
    mockTransaction.mockRejectedValueOnce(new Error('db down'))
    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: '{"out_bill_no":"BILL-FAIL","state":"SUCCESS"}',
    })

    expect(res.statusCode).toBe(500)
    expect(res.json().code).toBe('FAIL')
    // 变异自证:把 consumeNotifyNonce 移回事务之前,本断言翻红
    expect(mockConsumeNotifyNonce).not.toHaveBeenCalled()
  })

  it('F-17:事务成功但 nonce 存储不可用 → 500 FAIL(不吞成 SUCCESS)', async () => {
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(emptyTx))
    mockConsumeNotifyNonce.mockResolvedValueOnce('unavailable')
    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: '{"out_bill_no":"BILL-QUAR","state":"SUCCESS"}',
    })

    expect(res.statusCode).toBe(500)
    expect(res.json().code).toBe('FAIL')
  })

  it('F-406:FAIL 回调按毛额退 token，手续费不蒸发', async () => {
    const updates: Array<{ table: string; values: Record<string, unknown> }> = []
    const flow = {
      id: 'flow-fee-1',
      userId: 'user-fee-1',
      amount: 980,
      fee: 20,
      originalAmount: 1000,
      status: 1,
      partnerTradeNo: 'BILL-FEE',
    }
    mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb(feeFlowTx(updates, flow)),
    )
    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: '{"out_bill_no":"BILL-FEE","state":"FAIL","fail_reason":"账户异常"}',
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().code).toBe('SUCCESS')
    const flowUpdate = updates.find((u) => u.table === 'withdrawal_flows')
    expect(flowUpdate?.values).toMatchObject({
      status: 3,
      rejectReason: null,
      failureReason: '账户异常',
      failureKind: 'payout_failed',
      failedBy: null,
    })
    expect(flowUpdate?.values.failedAt).toBeInstanceOf(Date)
    const margin = updates.find((u) => u.table === 'user_margins')
    expect(margin).toBeDefined()
    const dialect = new PgDialect()
    const token = dialect.sqlToQuery(margin!.values.tokenQuantity as never)
    const frozen = dialect.sqlToQuery(margin!.values.frozenQuantity as never)
    // 申请扣 1000、冻结 980；失败必须退 1000，而不是只退净额 980
    expect(token.params).toContain(1000)
    expect(frozen.params).toContain(980)
  })

  it('FAIL 回调超长 fail_reason 截断到 500，不触发 22001', async () => {
    const updates: Array<{ table: string; values: Record<string, unknown> }> = []
    const flow = {
      id: 'flow-long-reason',
      userId: 'user-long-reason',
      amount: 980,
      fee: 20,
      originalAmount: 1000,
      status: 1,
      partnerTradeNo: 'BILL-LONG',
    }
    mockTransaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb(feeFlowTx(updates, flow)),
    )

    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: JSON.stringify({
        out_bill_no: 'BILL-LONG',
        state: 'FAIL',
        fail_reason: 'x'.repeat(600),
      }),
    })

    expect(res.statusCode).toBe(200)
    const flowUpdate = updates.find((u) => u.table === 'withdrawal_flows')
    expect(flowUpdate?.values.failureReason).toHaveLength(500)
  })

  it('F-17:事务成功后 nonce=ok → SUCCESS(正常路径不回退)', async () => {
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(emptyTx))
    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: '{"out_bill_no":"BILL-OK","state":"SUCCESS"}',
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().code).toBe('SUCCESS')
    expect(mockConsumeNotifyNonce).toHaveBeenCalledWith('withdrawal', '1700000000', 'nonce-raw')
  })

  it('SUCCESS 回调回单号撞跨单唯一索引 → 409/FAIL 且不消费 nonce', async () => {
    const pgError = Object.assign(
      new Error('duplicate key value violates unique constraint "withdrawal_flows_payment_no_uq"'),
      { code: '23505', constraint_name: 'withdrawal_flows_payment_no_uq' },
    )
    // drizzle 0.45 会包一层 DrizzleQueryError，SQLSTATE 在 cause 上
    const wrapped = Object.assign(new Error('Failed query'), { cause: pgError })
    mockTransaction.mockRejectedValueOnce(wrapped)

    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload:
        '{"out_bill_no":"BILL-DUP","state":"SUCCESS","transfer_bill_no":"WX-BILL-DUP"}',
    })

    expect(res.statusCode).toBe(409)
    expect(res.json().code).toBe('FAIL')
    expect(res.json().message).toContain('回单号')
    expect(mockConsumeNotifyNonce).not.toHaveBeenCalled()
    expect(mockRecordConflict).toHaveBeenCalledWith(
      expect.objectContaining({
        outBillNo: 'BILL-DUP',
        transferBillNo: 'WX-BILL-DUP',
        payload: expect.objectContaining({ state: 'SUCCESS' }),
      }),
    )
  })

  it('冲突审计落库失败时仍保持 409，不把 fail-closed 变成 500', async () => {
    const pgError = Object.assign(
      new Error('duplicate key value violates unique constraint "withdrawal_flows_payment_no_uq"'),
      { code: '23505', constraint_name: 'withdrawal_flows_payment_no_uq' },
    )
    mockTransaction.mockRejectedValueOnce(
      Object.assign(new Error('Failed query'), { cause: pgError }),
    )
    mockRecordConflict.mockRejectedValueOnce(new Error('audit table unavailable'))

    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload:
        '{"out_bill_no":"BILL-DUP-AUDIT","state":"SUCCESS","transfer_bill_no":"WX-DUP-AUDIT"}',
    })

    expect(res.statusCode).toBe(409)
    expect(res.json().code).toBe('FAIL')
  })

  it('其他 23505 不被误报成回单号冲突，仍回 500 让微信重投', async () => {
    const pgError = Object.assign(new Error('duplicate key value violates unique constraint'), {
      code: '23505',
      constraint_name: 'some_other_unique_index',
    })
    mockTransaction.mockRejectedValueOnce(Object.assign(new Error('Failed query'), { cause: pgError }))

    const res = await app.inject({
      method: 'POST',
      url: NOTIFY_URL,
      headers: notifyHeaders(),
      payload: '{"out_bill_no":"BILL-OTHER-UQ","state":"SUCCESS"}',
    })

    expect(res.statusCode).toBe(500)
    expect(res.json().code).toBe('FAIL')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
