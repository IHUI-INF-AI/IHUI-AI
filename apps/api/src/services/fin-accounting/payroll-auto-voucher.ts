// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工资交割自动制单(2026-12-19)。
 *
 * 立因:人事侧 buildPayrollHandoffVoucher 已经产出借贷平衡的工资交割分录(计提+发放),
 * 但它「纯产出、不落库」——财务入账还得手工照抄一遍。本文件把交割凭证直接落成
 * 财务草稿凭证(source='payroll'),把「考勤→工资→个税→记账」的最后一公里接上。
 *
 * 口径(与发票自动制单同型,不越界):
 *   · 只落草稿(post=false),不自动过账——过账仍走账套的复核闸与结账期约束;
 *   · 幂等:同一账套同一月份只有一张(sourceRef = payroll:<YYYY-MM>),重复触发返回原凭证;
 *   · 科目映射写死小企业标准口径;遇到没映射的科目/方向一律报错,不猜科目;
 *   · 金额为 0 的分录(当月没社保/没个税等)丢弃;丢弃后整张仍须借贷平衡,否则拒落。
 *
 * 分录口径(来自人事交割凭证 buildPayrollHandoffVoucher):
 *   计提:借 管理费用 5502 / 贷 应付职工薪酬 2211
 *   发放:借 应付职工薪酬 2211 / 贷 银行存款 1002
 *        + 贷 其他应付款 2241(社保个人、公积金个人,按行摘要区分)
 *        + 贷 应交个人所得税 222112
 */

import { and, eq, isNull } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finVoucher } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import { buildPayrollHandoffVoucher } from '../hr-payroll.js'
import { fromCents, toCents } from './money.js'
import { assertPeriod, lastDayOf } from './period.js'
import { createVoucher } from './voucher-service.js'

/** 人事交割科目名 → 财务科目编码(标准小企业口径) */
const ACCOUNT_CODE_BY_NAME: Record<string, string> = {
  管理费用: '5502',
  应付职工薪酬: '2211',
  银行存款: '1002',
  '其他应付款—社保个人': '2241',
  '其他应付款—公积金个人': '2241',
  '应交税费—应交个人所得税': '222112',
}

export interface PayrollHandoffEntryLike {
  group: string
  account: string
  direction: string
  amount: string
}

export interface PayrollVoucherLineDraft {
  accountCode: string
  direction: 'debit' | 'credit'
  amount: string
  summary: string
}

export interface PayrollVoucherDraft {
  summary: string
  lines: PayrollVoucherLineDraft[]
  totalDebit: string
  totalCredit: string
}

export function payrollVoucherSourceRef(periodMonth: string): string {
  return `payroll:${periodMonth}`
}

/**
 * 纯函数:把人事交割分录翻成财务凭证行。
 * 零金额行丢弃;科目/方向认不出就报错(fail-closed),丢弃后不平衡也报错。
 */
export function buildPayrollVoucherDraft(
  periodMonth: string,
  entries: ReadonlyArray<PayrollHandoffEntryLike>,
): PayrollVoucherDraft {
  assertPeriod(periodMonth, 'periodMonth')
  const lines: PayrollVoucherLineDraft[] = []
  let debit = 0
  let credit = 0
  for (const e of entries) {
    const cents = toCents(e.amount)
    if (cents < 0) {
      throw new AppError(
        `工资交割分录金额不能为负:${e.account} ${e.amount}`,
        400,
        'PAYROLL_VOUCHER_NEGATIVE',
      )
    }
    if (cents === 0) continue
    const accountCode = ACCOUNT_CODE_BY_NAME[e.account]
    if (!accountCode) {
      throw new AppError(
        `工资交割科目「${e.account}」没有对应的财务科目`,
        400,
        'PAYROLL_VOUCHER_ACCOUNT_UNMAPPED',
      )
    }
    const direction = e.direction === '借' ? 'debit' : e.direction === '贷' ? 'credit' : null
    if (!direction) {
      throw new AppError(
        `工资交割分录方向「${e.direction}」非法`,
        400,
        'PAYROLL_VOUCHER_BAD_DIRECTION',
      )
    }
    if (direction === 'debit') debit += cents
    else credit += cents
    lines.push({
      accountCode,
      direction,
      amount: fromCents(cents),
      summary: `${periodMonth} ${e.group}·${e.account}`,
    })
  }
  if (lines.length < 2) {
    throw new AppError('工资交割凭证没有可入账的金额(全为 0)', 409, 'PAYROLL_VOUCHER_EMPTY')
  }
  if (debit !== credit) {
    throw new AppError(
      `工资交割凭证借贷不平衡(借 ${fromCents(debit)} / 贷 ${fromCents(credit)}),拒绝入账`,
      409,
      'PAYROLL_VOUCHER_UNBALANCED',
    )
  }
  return {
    summary: `${periodMonth} 工资计提与发放(人事交割)`,
    lines,
    totalDebit: fromCents(debit),
    totalCredit: fromCents(credit),
  }
}

export interface PayrollVoucherResult {
  created: boolean
  voucherId: string
  voucherNo: string
  period: string
  totalDebit: string
  totalCredit: string
  lineCount: number
}

async function findPayrollVoucher(ledgerId: string, sourceRef: string) {
  const [row] = await db
    .select({
      id: finVoucher.id,
      voucherNo: finVoucher.voucherNo,
      period: finVoucher.period,
      totalDebit: finVoucher.totalDebit,
      totalCredit: finVoucher.totalCredit,
    })
    .from(finVoucher)
    .where(
      and(
        eq(finVoucher.ledgerId, ledgerId),
        eq(finVoucher.source, 'payroll'),
        eq(finVoucher.sourceRef, sourceRef),
        isNull(finVoucher.deletedAt),
      ),
    )
    .limit(1)
  return row ?? null
}

function toResult(
  created: boolean,
  row: { id: string; voucherNo: string; period: string; totalDebit: string; totalCredit: string },
  lineCount: number,
): PayrollVoucherResult {
  return {
    created,
    voucherId: row.id,
    voucherNo: row.voucherNo,
    period: row.period,
    totalDebit: row.totalDebit,
    totalCredit: row.totalCredit,
    lineCount,
  }
}

/**
 * 把某月已审批的工资交割结果落成财务草稿凭证。幂等:
 * 已有同月工资凭证直接返回(created=false),不再新建。
 */
export async function autoVoucherForPayroll(
  ledgerId: string,
  periodMonth: string,
  userId?: string | null,
): Promise<PayrollVoucherResult> {
  assertPeriod(periodMonth, 'periodMonth')
  const sourceRef = payrollVoucherSourceRef(periodMonth)
  const existing = await findPayrollVoucher(ledgerId, sourceRef)
  if (existing) return toResult(false, existing, 0)

  const handoff = await buildPayrollHandoffVoucher(periodMonth)
  const draft = buildPayrollVoucherDraft(periodMonth, handoff.entries)
  try {
    const voucher = await createVoucher(
      ledgerId,
      {
        period: periodMonth,
        voucherDate: `${periodMonth}-${lastDayOf(periodMonth)}`,
        summary: draft.summary,
        source: 'payroll',
        sourceRef,
        post: false,
        lines: draft.lines.map((l) => ({ ...l, aux: { source: 'payroll' } })),
      },
      userId ?? null,
    )
    return toResult(true, voucher, draft.lines.length)
  } catch (err) {
    // 并发双击:另一路已把同月凭证落下 → 返回那张,不报错也不重造
    const again = await findPayrollVoucher(ledgerId, sourceRef)
    if (again) return toResult(false, again, 0)
    throw err
  }
}