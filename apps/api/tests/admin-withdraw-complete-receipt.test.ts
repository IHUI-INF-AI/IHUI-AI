// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: async (request: { userId?: string }) => {
    request.userId = '11111111-1111-4111-8111-111111111111'
  },
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
  dbRead: { select: vi.fn() },
  dbClient: {},
}))

import { db } from '../src/db/index.js'
import { adminShopRoutes } from '../src/routes/admin-shop-routes.js'

const SRC = readFileSync(path.resolve(__dirname, '../src/routes/admin-shop-routes.ts'), 'utf8')
const WID = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'

function selectChain(result: unknown[]) {
  const limit = vi.fn().mockResolvedValue(result)
  const where = vi.fn().mockReturnValue({ limit })
  const from = vi.fn().mockReturnValue({ where })
  return { from, where, limit }
}

function updateChain(result: unknown[]) {
  const returning = vi.fn().mockResolvedValue(result)
  const where = vi.fn().mockReturnValue({ returning })
  const set = vi.fn().mockReturnValue({ where })
  return { set, where, returning }
}

describe('管理端提现回单登记', () => {
  let app: FastifyInstance
  let setMock: ReturnType<typeof vi.fn>

  const complete = (body: Record<string, unknown>, id = WID) =>
    app.inject({
      method: 'POST',
      url: `/api/admin/shop/withdrawals/${id}/complete`,
      headers: { authorization: 'Bearer admin-token' },
      payload: body,
    })

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(adminShopRoutes, { prefix: '/api/admin' })
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    vi.mocked(db.select).mockReset()
    vi.mocked(db.update).mockReset()
    const update = updateChain([{ id: WID }])
    setMock = update.set
    vi.mocked(db.update).mockReturnValue(update as never)
  })

  it('approved 单登记回单后置 completed，写回单号/处理时间/操作人', async () => {
    vi.mocked(db.select).mockReturnValueOnce(selectChain([]) as never)
    const res = await complete({ paymentNo: 'BANK-20261128-001' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      code: 0,
      data: { id: WID, status: 'completed', paymentNo: 'BANK-20261128-001', idempotent: false },
    })
    const payload = setMock.mock.calls[0]?.[0] as Record<string, unknown>
    expect(payload.status).toBe(2)
    expect(payload.paymentNo).toBe('BANK-20261128-001')
    expect(payload.processedAt).toBeInstanceOf(Date)
    expect(payload.updatedBy).toBe('11111111-1111-4111-8111-111111111111')
    expect(payload).not.toHaveProperty('amount')
    expect(payload).not.toHaveProperty('originalAmount')

    const block = SRC.slice(
      SRC.indexOf("'/shop/withdrawals/:id/complete'"),
      SRC.indexOf("'/shop/withdrawals/:id/reject'"),
    )
    expect(block).toMatch(/eq\(withdrawalFlows\.status, WITHDRAWAL_INT\.approved\)/)
    expect(block).toMatch(/paymentNo/)
  })

  it('回单号已被其他已完成单使用 ⇒ 409，且不更新', async () => {
    vi.mocked(db.select).mockReturnValueOnce(selectChain([{ id: OTHER }]) as never)
    const res = await complete({ paymentNo: 'BANK-20261128-001' })
    expect(res.statusCode).toBe(409)
    expect(res.json().message).toContain('已被其他提现单使用')
    expect(db.update).not.toHaveBeenCalled()
  })

  it('pending/其他状态 ⇒ 409，不宣称完成', async () => {
    vi.mocked(db.select)
      .mockReturnValueOnce(selectChain([]) as never)
      .mockReturnValueOnce(selectChain([{ id: WID, status: 0, paymentNo: null }]) as never)
    vi.mocked(db.update).mockReturnValue(updateChain([]) as never)
    const res = await complete({ paymentNo: 'BANK-20261128-002' })
    expect(res.statusCode).toBe(409)
    expect(res.json().data).toBeUndefined()
  })

  it('同一单同一回单号重复提交 ⇒ 幂等 200', async () => {
    vi.mocked(db.select)
      .mockReturnValueOnce(selectChain([]) as never)
      .mockReturnValueOnce(
        selectChain([{ id: WID, status: 2, paymentNo: 'BANK-20261128-003' }]) as never,
      )
    vi.mocked(db.update).mockReturnValue(updateChain([]) as never)
    const res = await complete({ paymentNo: 'BANK-20261128-003' })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({ idempotent: true, status: 'completed' })
  })

  it('并发登记撞唯一索引 ⇒ 409，而不是 500', async () => {
    vi.mocked(db.select).mockReturnValueOnce(selectChain([]) as never)
    const update = updateChain([])
    update.returning.mockRejectedValue(
      Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' }),
    )
    vi.mocked(db.update).mockReturnValue(update as never)
    const res = await complete({ paymentNo: 'BANK-20261128-005' })
    expect(res.statusCode).toBe(409)
    expect(res.json().message).toContain('已被其他提现单使用')
  })

  it('回单号过短、带状态字段或非 uuid ⇒ 400，零写库', async () => {
    const badReceipt = await complete({ paymentNo: 'abc' })
    expect(badReceipt.statusCode).toBe(400)
    const extraStatus = await complete({ paymentNo: 'BANK-20261128-004', status: 'completed' })
    expect(extraStatus.statusCode).toBe(400)
    const badId = await complete({ paymentNo: 'BANK-20261128-004' }, 'not-a-uuid')
    expect(badId.statusCode).toBe(400)
    expect(db.select).not.toHaveBeenCalled()
    expect(db.update).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
