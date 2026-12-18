// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  buildPayrollVoucherDraft,
  payrollVoucherSourceRef,
  type PayrollHandoffEntryLike,
} from '../src/services/fin-accounting/payroll-auto-voucher.js'

/**
 * 工资交割自动制单单测(2026-12-19 立)。只钉纯口径:科目映射、零金额丢弃、借贷平衡闸、
 * 方向/科目 fail-closed、幂等键;不连库。
 */

const full: PayrollHandoffEntryLike[] = [
  { group: '计提', account: '管理费用', direction: '借', amount: '30000.00' },
  { group: '计提', account: '应付职工薪酬', direction: '贷', amount: '30000.00' },
  { group: '发放', account: '应付职工薪酬', direction: '借', amount: '30000.00' },
  { group: '发放', account: '银行存款', direction: '贷', amount: '24500.00' },
  { group: '发放', account: '其他应付款—社保个人', direction: '贷', amount: '3200.00' },
  { group: '发放', account: '其他应付款—公积金个人', direction: '贷', amount: '1800.00' },
  { group: '发放', account: '应交税费—应交个人所得税', direction: '贷', amount: '500.00' },
]

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn()
  } catch (e) {
    return (e as { errorCode?: string }).errorCode
  }
  return undefined
}

describe('buildPayrollVoucherDraft:工资交割→财务凭证行', () => {
  it('全量分录:科目映射与借贷合计正确(财务 2241 两行按摘要区分社保/公积金)', () => {
    const d = buildPayrollVoucherDraft('2026-12', full)
    expect(d.lines).toHaveLength(7)
    expect(d.totalDebit).toBe('60000.00')
    expect(d.totalCredit).toBe('60000.00')
    expect(d.summary).toBe('2026-12 工资计提与发放(人事交割)')

    expect(d.lines.filter((l) => l.accountCode === '5502')).toHaveLength(1)
    expect(d.lines.filter((l) => l.accountCode === '2211')).toHaveLength(2)
    expect(d.lines.filter((l) => l.accountCode === '1002')).toHaveLength(1)
    expect(d.lines.filter((l) => l.accountCode === '222112')).toHaveLength(1)

    const other = d.lines.filter((l) => l.accountCode === '2241')
    expect(other).toHaveLength(2)
    expect(other.map((l) => l.summary).join('|')).toContain('社保个人')
    expect(other.map((l) => l.summary).join('|')).toContain('公积金个人')
    for (const l of other) expect(l.direction).toBe('credit')
  })

  it('零金额行丢弃:当月无社保/无公积金/无个税时只剩 4 行且仍平衡', () => {
    const noDeduction: PayrollHandoffEntryLike[] = [
      { group: '计提', account: '管理费用', direction: '借', amount: '5000.00' },
      { group: '计提', account: '应付职工薪酬', direction: '贷', amount: '5000.00' },
      { group: '发放', account: '应付职工薪酬', direction: '借', amount: '5000.00' },
      { group: '发放', account: '银行存款', direction: '贷', amount: '5000.00' },
      { group: '发放', account: '其他应付款—社保个人', direction: '贷', amount: '0.00' },
      { group: '发放', account: '其他应付款—公积金个人', direction: '贷', amount: '0.00' },
      { group: '发放', account: '应交税费—应交个人所得税', direction: '贷', amount: '0.00' },
    ]
    const d = buildPayrollVoucherDraft('2026-12', noDeduction)
    expect(d.lines).toHaveLength(4)
    expect(d.totalDebit).toBe('10000.00')
    expect(d.totalCredit).toBe('10000.00')
    expect(d.lines.every((l) => Number(l.amount) > 0)).toBe(true)
  })

  it('借贷不平衡 ⇒ PAYROLL_VOUCHER_UNBALANCED(拒绝入账,不硬配平)', () => {
    const broken = full.map((e) =>
      e.account === '银行存款' ? { ...e, amount: '24400.00' } : e,
    )
    expect(codeOf(() => buildPayrollVoucherDraft('2026-12', broken))).toBe(
      'PAYROLL_VOUCHER_UNBALANCED',
    )
  })

  it('未知科目/非法方向/负数金额均 fail-closed', () => {
    const badAccount = full.map((e) =>
      e.account === '管理费用' ? { ...e, account: '营业外支出' } : e,
    )
    expect(codeOf(() => buildPayrollVoucherDraft('2026-12', badAccount))).toBe(
      'PAYROLL_VOUCHER_ACCOUNT_UNMAPPED',
    )

    const badDirection = full.map((e) =>
      e.account === '银行存款' ? { ...e, direction: '计入' } : e,
    )
    expect(codeOf(() => buildPayrollVoucherDraft('2026-12', badDirection))).toBe(
      'PAYROLL_VOUCHER_BAD_DIRECTION',
    )

    const negative = full.map((e) =>
      e.account === '银行存款' ? { ...e, amount: '-1.00' } : e,
    )
    expect(codeOf(() => buildPayrollVoucherDraft('2026-12', negative))).toBe(
      'PAYROLL_VOUCHER_NEGATIVE',
    )
  })

  it('全 0 分录 ⇒ PAYROLL_VOUCHER_EMPTY;非法期间 ⇒ FIN_BAD_PERIOD', () => {
    const zeros = full.map((e) => ({ ...e, amount: '0.00' }))
    expect(codeOf(() => buildPayrollVoucherDraft('2026-12', zeros))).toBe('PAYROLL_VOUCHER_EMPTY')
    expect(codeOf(() => buildPayrollVoucherDraft('2026-13', full))).toBe('FIN_BAD_PERIOD')
  })

  it('幂等键固定为 payroll:<YYYY-MM>', () => {
    expect(payrollVoucherSourceRef('2026-12')).toBe('payroll:2026-12')
  })
})