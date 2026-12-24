// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { AppError } from '../src/errors/AppError.js'
import {
  buildTaxPaymentDraft,
  taxPaymentSourceRef,
  tryPaymentAfterFilingUpdate,
  type TaxPaymentTaskLike,
} from '../src/services/fin-accounting/tax-accrual-voucher.js'

/**
 * 税金缴纳自动制单单测(2026-12-24 立)。
 * 只测纯口径:支持税种、借贷科目与金额、缴款日期归属、状态/金额门槛。不连库。
 */

function task(over: Partial<TaxPaymentTaskLike> = {}): TaxPaymentTaskLike {
  return {
    id: 'task-1',
    taxType: 'STAMP',
    period: '2026-03',
    status: 'submitted',
    taxAmount: '50.00',
    paidAmount: '50.00',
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

describe('buildTaxPaymentDraft:增值税/印花税/企业所得税/个人所得税/附加税', () => {
  it('增值税:借 222106 未交增值税 / 贷 1002,冲减月末结转的未交增值税', () => {
    const d = buildTaxPaymentDraft(
      task({ taxType: 'VAT', period: '2026-03', taxAmount: '1300.00', paidAmount: '1300.00' }),
      '2026-04-15',
    )
    expect(d).toMatchObject({
      taxType: 'VAT',
      taxLabel: '增值税',
      voucherPeriod: '2026-04',
      voucherDate: '2026-04-15',
      amount: '1300.00',
      summary: '2026-04 缴纳增值税(所属期 2026-03)',
    })
    expect(d.lines[0]).toMatchObject({ accountCode: '222106', direction: 'debit', amount: '1300.00' })
    expect(d.lines[1]).toMatchObject({ accountCode: '1002', direction: 'credit', amount: '1300.00' })
  })

  it('印花税:借 222110 / 贷 1002,期间取缴款日期所在月', () => {
    const d = buildTaxPaymentDraft(task(), '2026-04-10')
    expect(d).toMatchObject({
      taxType: 'STAMP',
      taxLabel: '印花税',
      voucherPeriod: '2026-04',
      voucherDate: '2026-04-10',
      amount: '50.00',
      summary: '2026-04 缴纳印花税(所属期 2026-03)',
    })
    expect(d.lines).toHaveLength(2)
    expect(d.lines[0]).toMatchObject({ accountCode: '222110', direction: 'debit', amount: '50.00' })
    expect(d.lines[1]).toMatchObject({ accountCode: '1002', direction: 'credit', amount: '50.00' })
    expect(d.lines[0]!.aux).toMatchObject({
      source: 'tax-payment',
      taskId: 'task-1',
      taxType: 'STAMP',
      taskPeriod: '2026-03',
    })
  })

  it('企业所得税:借 222111 / 贷 1002', () => {
    const d = buildTaxPaymentDraft(
      task({ taxType: 'CIT', period: '2026-Q1', taxAmount: '1234.56', paidAmount: '1234.56' }),
      '2026-04-20',
    )
    expect(d.summary).toBe('2026-04 缴纳企业所得税(所属期 2026-Q1)')
    expect(d.lines[0]).toMatchObject({ accountCode: '222111', direction: 'debit', amount: '1234.56' })
    expect(d.lines[1]).toMatchObject({ accountCode: '1002', direction: 'credit', amount: '1234.56' })
  })

  it('个人所得税:借 222112 / 贷 1002', () => {
    const d = buildTaxPaymentDraft(
      task({ taxType: 'IIT', period: '2026-03', status: 'accepted', taxAmount: '88.8', paidAmount: '88.8' }),
      '2026-04-15',
    )
    expect(d.amount).toBe('88.80')
    expect(d.lines[0]).toMatchObject({ accountCode: '222112', direction: 'debit', amount: '88.80' })
    expect(d.lines[1]).toMatchObject({ accountCode: '1002', direction: 'credit', amount: '88.80' })
  })

  it('附加税:按 7:3:2 借 222107/222108/222109,贷 1002 总额', () => {
    const d = buildTaxPaymentDraft(
      task({
        taxType: 'SURTAX',
        period: '2026-Q1',
        status: 'accepted',
        taxAmount: '120.00',
        paidAmount: '120.00',
      }),
      '2026-04-15',
    )
    expect(d).toMatchObject({
      taxType: 'SURTAX',
      taxLabel: '附加税',
      voucherPeriod: '2026-04',
      voucherDate: '2026-04-15',
      amount: '120.00',
      summary: '2026-04 缴纳附加税(所属期 2026-Q1)',
    })
    expect(d.lines.map((l) => [l.accountCode, l.direction, l.amount])).toEqual([
      ['222107', 'debit', '70.00'],
      ['222108', 'debit', '30.00'],
      ['222109', 'debit', '20.00'],
      ['1002', 'credit', '120.00'],
    ])
  })

  it('附加税一分钱缴款只保留有金额的分项,贷方银行仍为总额', () => {
    const d = buildTaxPaymentDraft(
      task({ taxType: 'SURTAX', taxAmount: '0.01', paidAmount: '0.01' }),
      '2026-04-15',
    )
    expect(d.lines.map((l) => [l.accountCode, l.direction, l.amount])).toEqual([
      ['222107', 'debit', '0.01'],
      ['1002', 'credit', '0.01'],
    ])
  })

  it('sourceRef 按任务 id 固定,重复触发走同一幂等键', () => {
    expect(taxPaymentSourceRef('abc')).toBe('tax-payment:abc')
  })
})

describe('buildTaxPaymentDraft:拒绝边界(不猜不静默)', () => {
  it('不支持的税种一律拒绝(消费税/房产税等无自动制单口径)', () => {
    for (const taxType of ['CONSUMPTION', 'PROPERTY', 'LAND_USE', 'VEHICLE_VESSEL', 'OTHER']) {
      expect(codeOf(() => buildTaxPaymentDraft(task({ taxType }), '2026-04-10'))).toBe(
        'TAX_PAYMENT_UNSUPPORTED',
      )
    }
  })

  it('任务未提交/未受理一律拒绝(含草稿与失败态)', () => {
    for (const status of ['pending', 'computed', 'drafted', 'failed']) {
      expect(codeOf(() => buildTaxPaymentDraft(task({ status }), '2026-04-10'))).toBe(
        'TAX_PAYMENT_TASK_NOT_READY',
      )
    }
  })

  it('应纳或已缴为 0/空时无需生成凭证', () => {
    for (const taxAmount of [null, '0', '0.00', '-5.00']) {
      expect(codeOf(() => buildTaxPaymentDraft(task({ taxAmount }), '2026-04-10'))).toBe(
        'TAX_PAYMENT_AMOUNT_EMPTY',
      )
    }
    for (const paidAmount of [null, '0', '0.00', '-5.00']) {
      expect(codeOf(() => buildTaxPaymentDraft(task({ paidAmount }), '2026-04-10'))).toBe(
        'TAX_PAYMENT_AMOUNT_EMPTY',
      )
    }
  })

  it('已缴与应纳不一致(部分缴款/含滞纳金)拒绝自动制单', () => {
    expect(codeOf(() => buildTaxPaymentDraft(task({ paidAmount: '30.00' }), '2026-04-10'))).toBe(
      'TAX_PAYMENT_AMOUNT_MISMATCH',
    )
    expect(codeOf(() => buildTaxPaymentDraft(task({ paidAmount: '50.01' }), '2026-04-10'))).toBe(
      'TAX_PAYMENT_AMOUNT_MISMATCH',
    )
  })

  it('缴款日期非法时报参数错误', () => {
    expect(codeOf(() => buildTaxPaymentDraft(task(), '2026/04/10'))).toBe('TAX_PAYMENT_BAD_DATE')
  })
})

describe('tryPaymentAfterFilingUpdate:无账套不触发', () => {
  it('任务没绑账套直接返回空,不查库不报错', async () => {
    const r = await tryPaymentAfterFilingUpdate({ ...task(), ledgerId: null })
    expect(r).toEqual({ voucher: null, warning: null })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
