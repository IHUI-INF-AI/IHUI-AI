// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import { AppError } from '../src/errors/AppError.js'
import {
  buildTaxAccrualDraft,
  splitSurtaxCents,
  taxAccrualSourceRef,
  tryAccrualAfterDerive,
  type TaxAccrualTaskLike,
} from '../src/services/fin-accounting/tax-accrual-voucher.js'
import { periodLastMonth } from '../src/services/fin-accounting/tax-period.js'

/**
 * 税金计提自动制单单测(2026-12-24 立)。
 * 只测纯口径:支持税种、借贷科目与金额、期间归属(月/季/年)、状态/金额门槛。不连库。
 */

function task(over: Partial<TaxAccrualTaskLike> = {}): TaxAccrualTaskLike {
  return {
    id: 'task-1',
    taxType: 'STAMP',
    period: '2026-03',
    status: 'computed',
    taxAmount: '50.00',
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

describe('buildTaxAccrualDraft:印花税与企业所得税', () => {
  it('印花税月报:借 5403 / 贷 222110,计提月取所属期当月', () => {
    const d = buildTaxAccrualDraft(task())
    expect(d).toMatchObject({
      taxType: 'STAMP',
      taxLabel: '印花税',
      voucherPeriod: '2026-03',
      voucherDate: '2026-03-31',
      amount: '50.00',
      summary: '2026-03 计提印花税(所属期 2026-03)',
    })
    expect(d.lines).toHaveLength(2)
    expect(d.lines[0]).toMatchObject({ accountCode: '5403', direction: 'debit', amount: '50.00' })
    expect(d.lines[1]).toMatchObject({ accountCode: '222110', direction: 'credit', amount: '50.00' })
    expect(d.lines[0]!.aux).toMatchObject({
      source: 'tax-accrual',
      taskId: 'task-1',
      taxType: 'STAMP',
      taskPeriod: '2026-03',
    })
  })

  it('企业所得税季报:借 5701 / 贷 222111,计提月取季末月', () => {
    const d = buildTaxAccrualDraft(
      task({ taxType: 'CIT', period: '2026-Q2', taxAmount: '1234.56', status: 'drafted' }),
    )
    expect(d.voucherPeriod).toBe('2026-06')
    expect(d.voucherDate).toBe('2026-06-30')
    expect(d.summary).toBe('2026-06 计提企业所得税(所属期 2026-Q2)')
    expect(d.lines[0]).toMatchObject({ accountCode: '5701', direction: 'debit', amount: '1234.56' })
    expect(d.lines[1]).toMatchObject({ accountCode: '222111', direction: 'credit', amount: '1234.56' })
  })

  it('企业所得税年度汇算:计提月取 12 月,日期取月末', () => {
    const d = buildTaxAccrualDraft(
      task({ taxType: 'CIT', period: '2025', taxAmount: '1000', status: 'accepted' }),
    )
    expect(d.voucherPeriod).toBe('2025-12')
    expect(d.voucherDate).toBe('2025-12-31')
    expect(d.amount).toBe('1000.00')
  })

  it('附加税季报:借 5403 / 贷 222107/222108/222109,按 7:3:2 分摊任务总额', () => {
    const d = buildTaxAccrualDraft(
      task({ taxType: 'SURTAX', period: '2026-Q1', taxAmount: '120.00', status: 'computed' }),
    )
    expect(d).toMatchObject({
      taxType: 'SURTAX',
      taxLabel: '附加税',
      voucherPeriod: '2026-03',
      voucherDate: '2026-03-31',
      amount: '120.00',
      summary: '2026-03 计提附加税(所属期 2026-Q1)',
    })
    expect(d.lines).toHaveLength(4)
    expect(d.lines[0]).toMatchObject({ accountCode: '5403', direction: 'debit', amount: '120.00' })
    expect(d.lines[1]).toMatchObject({
      accountCode: '222107',
      direction: 'credit',
      amount: '70.00',
    })
    expect(d.lines[2]).toMatchObject({
      accountCode: '222108',
      direction: 'credit',
      amount: '30.00',
    })
    expect(d.lines[3]).toMatchObject({
      accountCode: '222109',
      direction: 'credit',
      amount: '20.00',
    })
  })

  it('附加税一分钱时只保留有金额的分项,借贷仍然平衡', () => {
    const d = buildTaxAccrualDraft(task({ taxType: 'SURTAX', taxAmount: '0.01' }))
    expect(d.lines.map((l) => [l.accountCode, l.direction, l.amount])).toEqual([
      ['5403', 'debit', '0.01'],
      ['222107', 'credit', '0.01'],
    ])
  })

  it('附加税分项尾差按最大余数法落分,分项合计始终等于总额', () => {
    expect(splitSurtaxCents(1).map((p) => p.cents)).toEqual([1, 0, 0])
    expect(splitSurtaxCents(50).map((p) => p.cents)).toEqual([29, 13, 8])
    for (const cents of [1, 2, 3, 10, 50, 100, 12345, 999999]) {
      const parts = splitSurtaxCents(cents)
      expect(parts.reduce((sum, part) => sum + part.cents, 0)).toBe(cents)
      expect(parts.every((part) => part.cents >= 0)).toBe(true)
    }
  })

  it('一位小数金额补齐两位,借贷两侧金额一致', () => {
    const d = buildTaxAccrualDraft(task({ taxAmount: '100.5' }))
    expect(d.amount).toBe('100.50')
    expect(d.lines.map((l) => l.amount)).toEqual(['100.50', '100.50'])
  })

  it('sourceRef 按任务 id 固定,重复触发走同一幂等键', () => {
    expect(taxAccrualSourceRef('abc')).toBe('tax-accrual:abc')
  })
})

describe('buildTaxAccrualDraft:拒绝边界(不猜不静默)', () => {
  it('不支持的税种一律拒绝(增值税/个税等不自动计提)', () => {
    for (const taxType of ['VAT', 'IIT', 'CONSUMPTION', 'PROPERTY', 'LAND_USE', 'OTHER']) {
      expect(codeOf(() => buildTaxAccrualDraft(task({ taxType })))).toBe('TAX_ACCRUAL_UNSUPPORTED')
    }
  })

  it('任务未算出税额(pending/failed)拒绝计提', () => {
    for (const status of ['pending', 'failed']) {
      expect(codeOf(() => buildTaxAccrualDraft(task({ status })))).toBe('TAX_ACCRUAL_TASK_NOT_READY')
    }
  })

  it('应纳税额为 0/空/负数 不生成凭证', () => {
    for (const taxAmount of [null, '0', '0.00', '-5.00']) {
      expect(codeOf(() => buildTaxAccrualDraft(task({ taxAmount })))).toBe('TAX_ACCRUAL_AMOUNT_EMPTY')
    }
  })

  it('所属期非法时报期间格式错误', () => {
    expect(codeOf(() => buildTaxAccrualDraft(task({ period: '2026-Q5' })))).toBe('FIN_BAD_PERIOD')
  })
})

describe('periodLastMonth(单一真相源在 tax-period)', () => {
  it('月报/季报/年报分别落到最后一个月', () => {
    expect(periodLastMonth('2026-03')).toBe('2026-03')
    expect(periodLastMonth('2026-Q3')).toBe('2026-09')
    expect(periodLastMonth('2025')).toBe('2025-12')
  })
})

describe('tryAccrualAfterDerive:无账套不触发', () => {
  it('任务没绑账套直接返回空,不查库不报错', async () => {
    const r = await tryAccrualAfterDerive({ ...task(), ledgerId: null })
    expect(r).toEqual({ voucher: null, warning: null })
  })
})