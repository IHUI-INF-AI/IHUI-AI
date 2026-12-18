// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

const { mockSelect, mockInsert, mockValues, mockConflict, mockLimit } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockValues: vi.fn(),
  mockConflict: vi.fn(),
  mockLimit: vi.fn(),
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: { select: mockSelect, insert: mockInsert },
}))

import { recordWithdrawalPaymentConflict } from '../src/db/commission-queries.js'

describe('提现回单号冲突审计落库', () => {
  beforeEach(() => {
    mockSelect.mockReset()
    mockInsert.mockReset()
    mockValues.mockReset()
    mockConflict.mockReset()
    mockLimit.mockReset()

    mockSelect.mockReturnValue({
      from: () => ({ where: () => ({ limit: mockLimit }) }),
    })
    mockInsert.mockReturnValue({ values: mockValues })
    mockValues.mockReturnValue({ onConflictDoUpdate: mockConflict })
    mockConflict.mockResolvedValue(undefined)
  })

  it('记录已占用单、截断错误并按 outBillNo+回单号幂等累加', async () => {
    mockLimit.mockResolvedValueOnce([{ id: 'owner-flow', partnerTradeNo: 'OWNER-001' }])

    await recordWithdrawalPaymentConflict({
      outBillNo: 'BILL-INCOMING',
      transferBillNo: 'WX-BILL-001',
      payload: { state: 'SUCCESS', transfer_bill_no: 'WX-BILL-001' },
      errorMessage: 'x'.repeat(1200),
    })

    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'wechat_payment_no',
        outBillNo: 'BILL-INCOMING',
        transferBillNo: 'WX-BILL-001',
        ownerFlowId: 'owner-flow',
        ownerPartnerTradeNo: 'OWNER-001',
        status: 'open',
        attemptCount: 1,
      }),
    )
    const inserted = mockValues.mock.calls[0]![0] as { lastError: string }
    expect(inserted.lastError).toHaveLength(1000)
    expect(mockConflict).toHaveBeenCalledWith(
      expect.objectContaining({
        set: expect.objectContaining({
          ownerFlowId: 'owner-flow',
          ownerPartnerTradeNo: 'OWNER-001',
          status: 'open',
          resolvedAt: null,
          resolvedBy: null,
          resolutionNote: null,
        }),
      }),
    )
  })

  it('占用单查不到时保留空归属，不阻断审计写入', async () => {
    mockLimit.mockResolvedValueOnce([])

    await recordWithdrawalPaymentConflict({
      outBillNo: 'BILL-ORPHAN',
      transferBillNo: 'WX-BILL-ORPHAN',
      payload: { state: 'SUCCESS' },
      errorMessage: 'conflict',
    })

    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerFlowId: null,
        ownerPartnerTradeNo: null,
        status: 'open',
      }),
    )
  })

  it('退回凭证冲突按 return_reference 记录来源', async () => {
    mockLimit.mockResolvedValueOnce([{ id: 'owner-flow', partnerTradeNo: 'OWNER-REF' }])

    await recordWithdrawalPaymentConflict({
      kind: 'return_reference',
      outBillNo: 'BILL-RETURN',
      transferBillNo: 'RET-20261129-001',
      payload: { source: 'admin_fail', returnReference: 'RET-20261129-001' },
      errorMessage: 'duplicate return_reference',
    })

    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'return_reference',
        transferBillNo: 'RET-20261129-001',
        ownerFlowId: 'owner-flow',
        ownerPartnerTradeNo: 'OWNER-REF',
      }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
