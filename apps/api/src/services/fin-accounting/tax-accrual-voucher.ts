// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 税金凭证自动制单(2026-12-24 立):计提 + 缴纳。
 *
 * 立因:申报任务算出应纳税额后,账上仍要会计手工做一笔"计提税金"凭证
 * (借 税金及附加/所得税费用,贷 应交税费);实际缴款后还要再做一笔
 * "缴纳"凭证(借 应交税费,贷 银行存款)。本文件把「申报取数 → 计提入账 → 缴款冲销」
 * 这最后一公里接上,与发票/工资自动制单同型:
 *
 *   · 只落草稿(post=false),不自动过账——过账仍走账套的复核闸与结账期约束;
 *   · 幂等:同一申报任务只有一张计提凭证(sourceRef = tax-accrual:<taskId>)与
 *     一张缴税凭证(sourceRef = tax-payment:<taskId>),重复触发返回原凭证;
 *   · 计提支持科目口径确定的税种:
 *       印花税 STAMP    借 5403 税金及附加 / 贷 222110 应交税费—印花税
 *       企业所得税 CIT  借 5701 所得税费用 / 贷 222111 应交税费—企业所得税
 *       附加税 SURTAX   借 5403 税金及附加 / 贷 222107 城建税、222108 教育费附加、
 *                       222109 地方教育附加(按现行系统 7%/3%/2% 口径对任务总额分摊,
 *                       尾差按最大余数法落分;城建税为 5%/1% 的地区请人工复核调整)
 *     个税(工资自动制单已贷 222112)等不在计提里生成,避免重复或错分。
 *   · 增值税月末结转(2026-12-24):VAT 任务算出应纳税额且 > 0 时自动落「结转未交增值税」
 *     草稿凭证(sourceRef = tax-vat-transfer:<taskId>,借 222105 / 贷 222106),
 *     留抵/零税额不生成;缴款后由缴税凭证冲减 222106。
 *   · 计提期间归属:按月/季/年任务取「所属期最后一个月」作为计提月(如 2026-Q1 → 2026-03,
 *     2025 年度 → 2025-12),凭证日期取该月最后一天;
 *     只在任务状态为 computed/drafted/submitted/accepted 且应纳税额 > 0 时生成;
 *     已结账期间由 createVoucher 拒绝,调用方拿到明确错误而不是硬写。
 *   · 缴税凭证:任务已提交/已受理,且已缴税额 > 0 并等于应纳税额时生成
 *     (借 222106 增值税/222107-222109 附加税分项/222110/222111/222112,贷 1002 银行存款);
 *     部分缴款、含滞纳金导致已缴 ≠ 应纳税额时拒绝自动制单交人工;缴款日期由调用方给(缺省取当天)。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { and, eq, isNull } from 'drizzle-orm'

import type { CertificateVoucherAttachmentResult } from './filing-certificate-service.js'

import { db } from '../../db/index.js'
import { finFilingTask, finVoucher } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import { ymd } from '../../utils/ymd.js'
import { fromCents, toCents } from './money.js'
import { assertPeriod, lastDayOf } from './period.js'
import { periodLastMonth } from './tax-period.js'
import { createVoucher } from './voucher-service.js'

/** 附加税分项科目与现行 7%/3%/2% 分摊权重(与申报取数/表样口径一致)。 */
const SURTAX_SPLIT_ITEMS = [
  { accountCode: '222107', label: '城市维护建设税', weight: 7 },
  { accountCode: '222108', label: '教育费附加', weight: 3 },
  { accountCode: '222109', label: '地方教育附加', weight: 2 },
] as const

/**
 * 纯函数:把附加税总额(分)按 7:3:2 分摊到城建税/教育费附加/地方教育附加。
 * 用最大余数法处理尾差,三项之和始终等于总额;权重并列时按科目顺序优先。
 */
export function splitSurtaxCents(cents: number): Array<{
  accountCode: string
  label: string
  cents: number
}> {
  const totalWeight = SURTAX_SPLIT_ITEMS.reduce((sum, item) => sum + item.weight, 0)
  const allocated = SURTAX_SPLIT_ITEMS.map((item) =>
    Math.floor((cents * item.weight) / totalWeight),
  )
  const remainder = cents - allocated.reduce((sum, value) => sum + value, 0)
  const order = SURTAX_SPLIT_ITEMS.map((item, index) => ({
    index,
    fraction: (cents * item.weight) % totalWeight,
  })).sort((a, b) => b.fraction - a.fraction || a.index - b.index)
  for (let i = 0; i < remainder; i += 1) {
    const target = order[i]
    if (target) allocated[target.index] = (allocated[target.index] ?? 0) + 1
  }
  return SURTAX_SPLIT_ITEMS.map((item, index) => ({
    accountCode: item.accountCode,
    label: item.label,
    cents: allocated[index] ?? 0,
  }))
}

const ACCRUAL_RULES: Record<
  string,
  { label: string; debit: string; credit?: string; surtaxSplit?: boolean }
> = {
  STAMP: { label: '印花税', debit: '5403', credit: '222110' },
  CIT: { label: '企业所得税', debit: '5701', credit: '222111' },
  SURTAX: { label: '附加税', debit: '5403', surtaxSplit: true },
}

const ELIGIBLE_STATUSES: ReadonlySet<string> = new Set([
  'computed',
  'drafted',
  'submitted',
  'accepted',
])

/** 计提/结转凭证支持的任务状态与税种口径(自动化补制与制单实现共用此单一真相源)。 */
export const TAX_VOUCHER_ELIGIBLE_STATUSES: readonly string[] = [...ELIGIBLE_STATUSES]
export const TAX_ACCRUAL_SUPPORTED_TYPES: readonly string[] = Object.keys(ACCRUAL_RULES)
export const VAT_TRANSFER_TAX_TYPE = 'VAT'
export const TAX_VAT_TRANSFER_SUPPORTED_TYPES: readonly string[] = [VAT_TRANSFER_TAX_TYPE]

export function canAutoAccrueTaxType(taxType: string): boolean {
  return Boolean(ACCRUAL_RULES[taxType])
}

export function canAutoTransferVatTaxType(taxType: string): boolean {
  return taxType === VAT_TRANSFER_TAX_TYPE
}

export function isTaxVoucherEligibleStatus(status: string): boolean {
  return ELIGIBLE_STATUSES.has(status)
}

export interface TaxAccrualTaskLike {
  id: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
}

export interface TaxAccrualDraftLine {
  accountCode: string
  direction: 'debit' | 'credit'
  amount: string
  summary: string
  aux: Record<string, string>
}

export interface TaxAccrualDraft {
  taxType: string
  taxLabel: string
  voucherPeriod: string
  voucherDate: string
  amount: string
  summary: string
  lines: TaxAccrualDraftLine[]
}

export interface TaxAccrualVoucherResult {
  created: boolean
  voucherId: string
  voucherNo: string
  period: string
  totalDebit: string
  totalCredit: string
  lineCount: number
  taxType: string
  taskId: string
}

export function taxAccrualSourceRef(taskId: string): string {
  return `tax-accrual:${taskId}`
}

/**
 * 纯函数:申报任务 → 税金计提草稿凭证。零 IO,单测直接钉口径。
 * 不支持的税种 / 未算出税额 / 状态未到 / 金额非正一律抛明确错误,不猜不静默跳过。
 */
export function buildTaxAccrualDraft(task: TaxAccrualTaskLike): TaxAccrualDraft {
  const rule = ACCRUAL_RULES[task.taxType]
  if (!rule) {
    throw new AppError(
      `${task.taxType} 暂不支持自动计提税金(仅印花税、企业所得税、附加税有确定科目口径)`,
      409,
      'TAX_ACCRUAL_UNSUPPORTED',
    )
  }
  if (!ELIGIBLE_STATUSES.has(task.status)) {
    throw new AppError(
      `申报任务状态为 ${task.status},尚未算出应纳税额,不能计提`,
      409,
      'TAX_ACCRUAL_TASK_NOT_READY',
    )
  }
  const cents = toCents(task.taxAmount, '应纳税额')
  if (cents <= 0) {
    throw new AppError('应纳税额为 0(或未填),无需计提税金', 409, 'TAX_ACCRUAL_AMOUNT_EMPTY')
  }
  const voucherPeriod = periodLastMonth(task.period)
  assertPeriod(voucherPeriod, 'voucherPeriod')
  const amount = fromCents(cents)
  const voucherDate = `${voucherPeriod}-${lastDayOf(voucherPeriod)}`
  const summary = `${voucherPeriod} 计提${rule.label}(所属期 ${task.period})`
  const aux: Record<string, string> = {
    source: 'tax-accrual',
    taskId: task.id,
    taxType: task.taxType,
    taskPeriod: task.period,
  }
  const lines: TaxAccrualDraftLine[] = [
    { accountCode: rule.debit, direction: 'debit', amount, summary, aux },
  ]
  if (rule.credit) {
    lines.push({ accountCode: rule.credit, direction: 'credit', amount, summary, aux })
  } else if (rule.surtaxSplit) {
    for (const part of splitSurtaxCents(cents)) {
      if (part.cents <= 0) continue
      lines.push({
        accountCode: part.accountCode,
        direction: 'credit',
        amount: fromCents(part.cents),
        summary,
        aux,
      })
    }
  }
  return {
    taxType: task.taxType,
    taxLabel: rule.label,
    voucherPeriod,
    voucherDate,
    amount,
    summary,
    lines,
  }
}

async function findAccrualVoucher(ledgerId: string, sourceRef: string) {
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
  task: { id: string; taxType: string },
  lineCount: number,
): TaxAccrualVoucherResult {
  return {
    created,
    voucherId: row.id,
    voucherNo: row.voucherNo,
    period: row.period,
    totalDebit: row.totalDebit,
    totalCredit: row.totalCredit,
    lineCount,
    taxType: task.taxType,
    taskId: task.id,
  }
}

/**
 * 为指定账套里的某条申报任务生成税金计提草稿凭证。幂等:
 * 已有同任务计提凭证直接返回(created=false),不重复入账。
 */
export async function autoVoucherForFilingTaskAccrual(
  ledgerId: string,
  taskId: string,
  userId?: string | null,
): Promise<TaxAccrualVoucherResult> {
  const [task] = await db
    .select({
      id: finFilingTask.id,
      ledgerId: finFilingTask.ledgerId,
      taxType: finFilingTask.taxType,
      period: finFilingTask.period,
      status: finFilingTask.status,
      taxAmount: finFilingTask.taxAmount,
    })
    .from(finFilingTask)
    .where(eq(finFilingTask.id, taskId))
  if (!task) throw new AppError('申报任务不存在', 404, 'FIN_FILING_TASK_NOT_FOUND')
  if (task.ledgerId !== ledgerId) {
    throw new AppError(
      '该申报任务未绑定到此账套,不能在当前账套计提(先给客户绑定账套或重选任务)',
      409,
      'TAX_ACCRUAL_LEDGER_MISMATCH',
    )
  }

  const sourceRef = taxAccrualSourceRef(task.id)
  const existing = await findAccrualVoucher(ledgerId, sourceRef)
  if (existing) return toResult(false, existing, task, 0)

  const draft = buildTaxAccrualDraft(task)
  try {
    const voucher = await createVoucher(
      ledgerId,
      {
        period: draft.voucherPeriod,
        voucherDate: draft.voucherDate,
        summary: draft.summary,
        source: 'auto',
        sourceRef,
        post: false,
        lines: draft.lines,
      },
      userId ?? null,
    )
    return toResult(true, voucher, task, draft.lines.length)
  } catch (err) {
    // 并发双击:另一路已把同任务计提凭证落下 → 返回那张,不报错也不重造
    const again = await findAccrualVoucher(ledgerId, sourceRef)
    if (again) return toResult(false, again, task, 0)
    throw err
  }
}

/**
 * 申报取数后的挂接入口:不因计提失败回滚取数结果。
 * 返回 null 表示该任务无需计提(税种不支持/零税额/状态未到);其余失败写入 warning。
 */
export async function tryAccrualAfterDerive(
  task: TaxAccrualTaskLike & { ledgerId: string | null },
  userId?: string | null,
): Promise<{ voucher: TaxAccrualVoucherResult | null; warning: string | null }> {
  if (!task.ledgerId) return { voucher: null, warning: null }
  try {
    const voucher = await autoVoucherForFilingTaskAccrual(task.ledgerId, task.id, userId ?? null)
    return { voucher, warning: null }
  } catch (err) {
    if (
      err instanceof AppError &&
      (err.errorCode === 'TAX_ACCRUAL_UNSUPPORTED' ||
        err.errorCode === 'TAX_ACCRUAL_AMOUNT_EMPTY' ||
        err.errorCode === 'TAX_ACCRUAL_TASK_NOT_READY')
    ) {
      return { voucher: null, warning: null }
    }
    return { voucher: null, warning: `税金计提凭证未生成:${errorMessage(err)}` }
  }
}

// ==================== 增值税月末结转未交增值税(2026-12-24) ====================

/** 结转未交增值税:借 222105 转出未交增值税 / 贷 222106 未交增值税。 */
const VAT_TRANSFER_DEBIT = '222105'
const VAT_TRANSFER_CREDIT = '222106'

export interface TaxVatTransferTaskLike {
  id: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
}

export function taxVatTransferSourceRef(taskId: string): string {
  return `tax-vat-transfer:${taskId}`
}

/**
 * 纯函数:增值税申报任务 → 结转未交增值税草稿凭证。零 IO,单测直接钉口径。
 * 只认 VAT 任务且已算出正税额;留抵/零税额无需结转,非增值税任务一律拒绝。
 */
export function buildVatTransferDraft(task: TaxVatTransferTaskLike): TaxAccrualDraft {
  if (!canAutoTransferVatTaxType(task.taxType)) {
    throw new AppError(
      `${task.taxType} 不是增值税任务,不能生成结转未交增值税凭证`,
      409,
      'TAX_VAT_TRANSFER_UNSUPPORTED',
    )
  }
  if (!ELIGIBLE_STATUSES.has(task.status)) {
    throw new AppError(
      `申报任务状态为 ${task.status},尚未算出应纳税额,不能结转未交增值税`,
      409,
      'TAX_VAT_TRANSFER_TASK_NOT_READY',
    )
  }
  const cents = toCents(task.taxAmount, '应纳税额')
  if (cents <= 0) {
    throw new AppError(
      '增值税应纳税额为 0(或未填,如留抵),无需结转未交增值税',
      409,
      'TAX_VAT_TRANSFER_AMOUNT_EMPTY',
    )
  }
  const voucherPeriod = periodLastMonth(task.period)
  assertPeriod(voucherPeriod, 'voucherPeriod')
  const amount = fromCents(cents)
  const voucherDate = `${voucherPeriod}-${lastDayOf(voucherPeriod)}`
  const summary = `${voucherPeriod} 结转未交增值税(所属期 ${task.period})`
  const aux: Record<string, string> = {
    source: 'tax-vat-transfer',
    taskId: task.id,
    taxType: task.taxType,
    taskPeriod: task.period,
  }
  return {
    taxType: task.taxType,
    taxLabel: '增值税',
    voucherPeriod,
    voucherDate,
    amount,
    summary,
    lines: [
      { accountCode: VAT_TRANSFER_DEBIT, direction: 'debit', amount, summary, aux },
      { accountCode: VAT_TRANSFER_CREDIT, direction: 'credit', amount, summary, aux },
    ],
  }
}

/**
 * 为指定账套里的增值税申报任务生成结转未交增值税草稿凭证。幂等:
 * 已有同任务结转凭证直接返回(created=false),不重复结转。
 */
export async function autoVoucherForFilingTaskVatTransfer(
  ledgerId: string,
  taskId: string,
  userId?: string | null,
): Promise<TaxAccrualVoucherResult> {
  const [task] = await db
    .select({
      id: finFilingTask.id,
      ledgerId: finFilingTask.ledgerId,
      taxType: finFilingTask.taxType,
      period: finFilingTask.period,
      status: finFilingTask.status,
      taxAmount: finFilingTask.taxAmount,
    })
    .from(finFilingTask)
    .where(eq(finFilingTask.id, taskId))
  if (!task) throw new AppError('申报任务不存在', 404, 'FIN_FILING_TASK_NOT_FOUND')
  if (task.ledgerId !== ledgerId) {
    throw new AppError(
      '该申报任务未绑定到此账套,不能在当前账套结转未交增值税(先给客户绑定账套或重选任务)',
      409,
      'TAX_VAT_TRANSFER_LEDGER_MISMATCH',
    )
  }

  const sourceRef = taxVatTransferSourceRef(task.id)
  const existing = await findAccrualVoucher(ledgerId, sourceRef)
  if (existing) return toResult(false, existing, task, 0)

  const draft = buildVatTransferDraft(task)
  try {
    const voucher = await createVoucher(
      ledgerId,
      {
        period: draft.voucherPeriod,
        voucherDate: draft.voucherDate,
        summary: draft.summary,
        source: 'auto',
        sourceRef,
        post: false,
        lines: draft.lines,
      },
      userId ?? null,
    )
    return toResult(true, voucher, task, draft.lines.length)
  } catch (err) {
    // 并发双击:另一路已把同任务结转凭证落下 → 返回那张,不报错也不重造
    const again = await findAccrualVoucher(ledgerId, sourceRef)
    if (again) return toResult(false, again, task, 0)
    throw err
  }
}

/**
 * 增值税取数后的挂接入口:不因结转失败回滚取数结果。
 * 返回 null 表示无需结转(非增值税/未绑账套/留抵零税额/状态未到);其余失败写入 warning。
 */
export async function tryVatTransferAfterDerive(
  task: TaxVatTransferTaskLike & { ledgerId: string | null },
  userId?: string | null,
): Promise<{ voucher: TaxAccrualVoucherResult | null; warning: string | null }> {
  if (!task.ledgerId || task.taxType !== 'VAT') return { voucher: null, warning: null }
  try {
    const voucher = await autoVoucherForFilingTaskVatTransfer(
      task.ledgerId,
      task.id,
      userId ?? null,
    )
    return { voucher, warning: null }
  } catch (err) {
    if (
      err instanceof AppError &&
      (err.errorCode === 'TAX_VAT_TRANSFER_UNSUPPORTED' ||
        err.errorCode === 'TAX_VAT_TRANSFER_AMOUNT_EMPTY' ||
        err.errorCode === 'TAX_VAT_TRANSFER_TASK_NOT_READY')
    ) {
      return { voucher: null, warning: null }
    }
    return { voucher: null, warning: `增值税结转凭证未生成:${errorMessage(err)}` }
  }
}

// ==================== 税金缴纳自动制单(2026-12-24) ====================

const PAYMENT_RULES: Record<string, { label: string; payable?: string; surtaxSplit?: boolean }> = {
  VAT: { label: '增值税', payable: '222106' },
  STAMP: { label: '印花税', payable: '222110' },
  CIT: { label: '企业所得税', payable: '222111' },
  IIT: { label: '个人所得税', payable: '222112' },
  SURTAX: { label: '附加税', surtaxSplit: true },
}

const PAYMENT_STATUSES: ReadonlySet<string> = new Set(['submitted', 'accepted'])

/** 缴税出账银行科目(与工资/发票自动制单同口径)。 */
const BANK_DEPOSIT_ACCOUNT = '1002'

export interface TaxPaymentTaskLike {
  id: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
  paidAmount: string | null
}

export interface TaxPaymentVoucherResult {
  created: boolean
  voucherId: string
  voucherNo: string
  period: string
  totalDebit: string
  totalCredit: string
  lineCount: number
  taxType: string
  taskId: string
  paidAmount: string
  /** 该任务已归档完税凭证时，制单/复用缴税凭证后自动挂接的附件摘要 */
  certificateAttachment?: CertificateVoucherAttachmentResult | null
  certificateAttachmentWarning?: string | null
}

/** 若任务已有归档完税凭证，则把它挂到刚创建/复用的缴税凭证附件；失败只告警不回滚凭证。 */
async function withCertificateAttachment(
  result: TaxPaymentVoucherResult,
  userId?: string | null,
): Promise<TaxPaymentVoucherResult> {
  try {
    const { attachArchivedCertificateToPaymentVoucher } =
      await import('./filing-certificate-service.js')
    const linked = await attachArchivedCertificateToPaymentVoucher(result.taskId, userId ?? null)
    if (linked.attachment) {
      return {
        ...result,
        certificateAttachment: linked.attachment,
        certificateAttachmentWarning: linked.warning,
      }
    }
    if (linked.warning) return { ...result, certificateAttachmentWarning: linked.warning }
    return result
  } catch (err) {
    return {
      ...result,
      certificateAttachmentWarning: err instanceof Error ? err.message : '完税凭证关联缴税凭证失败',
    }
  }
}

export function taxPaymentSourceRef(taskId: string): string {
  return `tax-payment:${taskId}`
}

/**
 * 纯函数:申报任务 + 缴款日期 → 税金缴纳草稿凭证。零 IO,单测直接钉口径。
 * 只认已提交/已受理且已缴 = 应纳 > 0 的任务;部分缴款/含滞纳金/不支持的税种一律拒绝,不猜。
 */
export function buildTaxPaymentDraft(task: TaxPaymentTaskLike, paidDate: string): TaxAccrualDraft {
  const rule = PAYMENT_RULES[task.taxType]
  if (!rule) {
    throw new AppError(
      `${task.taxType} 暂不支持自动生成缴税凭证(仅增值税、印花税、企业所得税、个人所得税、附加税有确定应交科目口径)`,
      409,
      'TAX_PAYMENT_UNSUPPORTED',
    )
  }
  if (!PAYMENT_STATUSES.has(task.status)) {
    throw new AppError(
      `申报任务状态为 ${task.status},尚未提交/受理,不能生成缴税凭证`,
      409,
      'TAX_PAYMENT_TASK_NOT_READY',
    )
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidDate)) {
    throw new AppError('缴款日期必须是 YYYY-MM-DD', 400, 'TAX_PAYMENT_BAD_DATE')
  }
  const voucherPeriod = paidDate.slice(0, 7)
  assertPeriod(voucherPeriod, 'paidDate')
  const taxCents = toCents(task.taxAmount, '应纳税额')
  const paidCents = toCents(task.paidAmount, '已缴税额')
  if (taxCents <= 0) {
    throw new AppError('应纳税额为 0(或未填),无需生成缴税凭证', 409, 'TAX_PAYMENT_AMOUNT_EMPTY')
  }
  if (paidCents <= 0) {
    throw new AppError('已缴税额为 0(或未填),无需生成缴税凭证', 409, 'TAX_PAYMENT_AMOUNT_EMPTY')
  }
  if (paidCents !== taxCents) {
    throw new AppError(
      `已缴税额 ${fromCents(paidCents)} 与应纳税额 ${fromCents(taxCents)} 不一致(可能为部分缴款或含滞纳金),请手工制单`,
      409,
      'TAX_PAYMENT_AMOUNT_MISMATCH',
    )
  }
  const amount = fromCents(paidCents)
  const summary = `${voucherPeriod} 缴纳${rule.label}(所属期 ${task.period})`
  const aux: Record<string, string> = {
    source: 'tax-payment',
    taskId: task.id,
    taxType: task.taxType,
    taskPeriod: task.period,
  }
  const lines: TaxAccrualDraftLine[] = []
  if (rule.surtaxSplit) {
    for (const part of splitSurtaxCents(paidCents)) {
      if (part.cents <= 0) continue
      lines.push({
        accountCode: part.accountCode,
        direction: 'debit',
        amount: fromCents(part.cents),
        summary,
        aux,
      })
    }
  } else if (rule.payable) {
    lines.push({ accountCode: rule.payable, direction: 'debit', amount, summary, aux })
  }
  lines.push({ accountCode: BANK_DEPOSIT_ACCOUNT, direction: 'credit', amount, summary, aux })
  return {
    taxType: task.taxType,
    taxLabel: rule.label,
    voucherPeriod,
    voucherDate: paidDate,
    amount,
    summary,
    lines,
  }
}

function toPaymentResult(
  created: boolean,
  row: { id: string; voucherNo: string; period: string; totalDebit: string; totalCredit: string },
  task: { id: string; taxType: string; paidAmount: string },
  lineCount: number,
): TaxPaymentVoucherResult {
  return {
    created,
    voucherId: row.id,
    voucherNo: row.voucherNo,
    period: row.period,
    totalDebit: row.totalDebit,
    totalCredit: row.totalCredit,
    lineCount,
    taxType: task.taxType,
    taskId: task.id,
    paidAmount: task.paidAmount,
  }
}

/**
 * 为指定账套里的某条申报任务生成缴税草稿凭证。幂等:
 * 已有同任务缴税凭证直接返回(created=false),不重复冲销应交税费。
 */
export async function autoVoucherForFilingTaskPayment(
  ledgerId: string,
  taskId: string,
  userId?: string | null,
  paidDate?: string,
): Promise<TaxPaymentVoucherResult> {
  const [task] = await db
    .select({
      id: finFilingTask.id,
      ledgerId: finFilingTask.ledgerId,
      taxType: finFilingTask.taxType,
      period: finFilingTask.period,
      status: finFilingTask.status,
      taxAmount: finFilingTask.taxAmount,
      paidAmount: finFilingTask.paidAmount,
    })
    .from(finFilingTask)
    .where(eq(finFilingTask.id, taskId))
  if (!task) throw new AppError('申报任务不存在', 404, 'FIN_FILING_TASK_NOT_FOUND')
  if (task.ledgerId !== ledgerId) {
    throw new AppError(
      '该申报任务未绑定到此账套,不能在当前账套生成缴税凭证(先给客户绑定账套或重选任务)',
      409,
      'TAX_PAYMENT_LEDGER_MISMATCH',
    )
  }

  const sourceRef = taxPaymentSourceRef(task.id)
  const existing = await findAccrualVoucher(ledgerId, sourceRef)
  if (existing) {
    return withCertificateAttachment(
      toPaymentResult(false, existing, { ...task, paidAmount: task.paidAmount ?? '0.00' }, 0),
      userId ?? null,
    )
  }

  const draft = buildTaxPaymentDraft(task, paidDate ?? ymd(new Date()))
  try {
    const voucher = await createVoucher(
      ledgerId,
      {
        period: draft.voucherPeriod,
        voucherDate: draft.voucherDate,
        summary: draft.summary,
        source: 'auto',
        sourceRef,
        post: false,
        lines: draft.lines,
      },
      userId ?? null,
    )
    return withCertificateAttachment(
      toPaymentResult(
        true,
        voucher,
        { id: task.id, taxType: task.taxType, paidAmount: draft.amount },
        draft.lines.length,
      ),
      userId ?? null,
    )
  } catch (err) {
    // 并发双击:另一路已把同任务缴税凭证落下 → 返回那张,不报错也不重造
    const again = await findAccrualVoucher(ledgerId, sourceRef)
    if (again) {
      return withCertificateAttachment(
        toPaymentResult(false, again, { ...task, paidAmount: task.paidAmount ?? '0.00' }, 0),
        userId ?? null,
      )
    }
    throw err
  }
}

/**
 * 申报任务更新后的挂接入口:任务进入已提交/已受理且已缴 = 应纳时自动补一张缴税草稿凭证。
 * 不因缴税凭证失败回滚任务更新;不支持/零税额/未到状态静默跳过,其余问题写 warning。
 */
export async function tryPaymentAfterFilingUpdate(
  task: TaxPaymentTaskLike & { ledgerId: string | null },
  userId?: string | null,
  paidDate?: string,
): Promise<{ voucher: TaxPaymentVoucherResult | null; warning: string | null }> {
  if (!task.ledgerId) return { voucher: null, warning: null }
  try {
    const voucher = await autoVoucherForFilingTaskPayment(
      task.ledgerId,
      task.id,
      userId ?? null,
      paidDate,
    )
    return { voucher, warning: null }
  } catch (err) {
    if (
      err instanceof AppError &&
      (err.errorCode === 'TAX_PAYMENT_UNSUPPORTED' ||
        err.errorCode === 'TAX_PAYMENT_AMOUNT_EMPTY' ||
        err.errorCode === 'TAX_PAYMENT_TASK_NOT_READY')
    ) {
      return { voucher: null, warning: null }
    }
    return { voucher: null, warning: `缴税凭证未生成:${errorMessage(err)}` }
  }
}
