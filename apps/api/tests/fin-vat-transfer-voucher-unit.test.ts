// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { AppError } from '../src/errors/AppError.js'
import {
  buildVatTransferDraft,
  taxVatTransferSourceRef,
  tryVatTransferAfterDerive,
  type TaxVatTransferTaskLike,
} from '../src/services/fin-accounting/tax-accrual-voucher.js'

/**
 * 增值税月末结转未交增值税草稿凭证单测(2026-12-24 立)。
 * 只测纯口径:借贷科目、金额、期间归属、状态/税额门槛与免查库边界。不连库。
 */

function task(over: Partial<TaxVatTransferTaskLike> = {}): TaxVatTransferTaskLike {
  return {
    id: 'vat-task-1',
    taxType: 'VAT',
    period: '2026-03',
    status: 'computed',
    taxAmount: '1300.00',
    ...over,
  }
}

function codeOf(fn: () => unknown): string | null {
  try {
    fn()
    return null
  } catch (err) {
    return err instanceof AppError ? err.errorCode : 'NOT_APP_ERROR'
  }
}

describe('buildVatTransferDraft:结转未交增值税', () => {
  it('按月任务:借 222105 转出未交增值税 / 贷 222106 未交增值税,日期取期末最后一天', () => {
    const d = buildVatTransferDraft(task())
    expect(d).toMatchObject({
      taxType: 'VAT',
      taxLabel: '增值税',
      voucherPeriod: '2026-03',
      voucherDate: '2026-03-31',
      amount: '1300.00',
      summary: '2026-03 结转未交增值税(所属期 2026-03)',
    })
    expect(d.lines).toHaveLength(2)
    expect(d.lines[0]).toMatchObject({
      accountCode: '222105',
      direction: 'debit',
      amount: '1300.00',
      summary: '2026-03 结转未交增值税(所属期 2026-03)',
    })
    expect(d.lines[1]).toMatchObject({
      accountCode: '222106',
      direction: 'credit',
      amount: '1300.00',
    })
    expect(d.lines[0]!.aux).toMatchObject({
      source: 'tax-vat-transfer',
      taskId: 'vat-task-1',
      taxType: 'VAT',
      taskPeriod: '2026-03',
    })
  })

  it('按季任务:所属期 2026-Q1 结转期间落到 2026-03', () => {
    const d = buildVatTransferDraft(task({ period: '2026-Q1', status: 'drafted', taxAmount: '88.8' }))
    expect(d.voucherPeriod).toBe('2026-03')
    expect(d.voucherDate).toBe('2026-03-31')
    expect(d.amount).toBe('88.80')
    expect(d.summary).toBe('2026-03 结转未交增值税(所属期 2026-Q1)')
  })

  it('状态为已提交/已受理也可补生成结转凭证', () => {
    for (const status of ['submitted', 'accepted']) {
      const d = buildVatTransferDraft(task({ status }))
      expect(d.lines[0]!.accountCode).toBe('222105')
      expect(d.lines[1]!.accountCode).toBe('222106')
    }
  })

  it('sourceRef 按任务 id 固定,重复触发走同一幂等键', () => {
    expect(taxVatTransferSourceRef('abc')).toBe('tax-vat-transfer:abc')
  })
})

describe('buildVatTransferDraft:拒绝边界(不猜不静默)', () => {
  it('非增值税任务一律拒绝', () => {
    for (const taxType of ['STAMP', 'CIT', 'IIT', 'SURTAX', 'OTHER']) {
      expect(codeOf(() => buildVatTransferDraft(task({ taxType })))).toBe(
        'TAX_VAT_TRANSFER_UNSUPPORTED',
      )
    }
  })

  it('任务尚未算出税额(待办/失败态)一律拒绝', () => {
    for (const status of ['pending', 'failed']) {
      expect(codeOf(() => buildVatTransferDraft(task({ status })))).toBe(
        'TAX_VAT_TRANSFER_TASK_NOT_READY',
      )
    }
  })

  it('留抵、零税额或空税额无需结转', () => {
    for (const taxAmount of [null, '0', '0.00', '-5.00']) {
      expect(codeOf(() => buildVatTransferDraft(task({ taxAmount })))).toBe(
        'TAX_VAT_TRANSFER_AMOUNT_EMPTY',
      )
    }
  })
})

describe('tryVatTransferAfterDerive:无账套或非增值税不触发', () => {
  it('任务没绑账套直接返回空,不查库不报错', async () => {
    const r = await tryVatTransferAfterDerive({ ...task(), ledgerId: null })
    expect(r).toEqual({ voucher: null, warning: null })
  })

  it('非增值税任务即使绑了账套也不触发', async () => {
    const r = await tryVatTransferAfterDerive({
      ...task({ taxType: 'STAMP' }),
      ledgerId: 'ledger-1',
    })
    expect(r).toEqual({ voucher: null, warning: null })
  })
})

