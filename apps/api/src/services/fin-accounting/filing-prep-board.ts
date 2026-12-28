// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报准备看板(2026-12-17 立):把「什么时候该报、现在该准备什么材料」摆到台面上。
 *
 * 取未来 horizonDays 天内(含已逾期 30 天)待申报与已受理但尚未完成全闭环的申报任务,
 * 按截止日排序,每条带上建议开始准备日、紧急度与对应税种的备料清单/后续办税动作。
 */

import { and, asc, eq, gte, inArray, isNull, lte, or, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finClient, finFilingReturn, finFilingTask, finVoucher } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import { autoCheckReturn, type ReturnAutoCheckResult } from './filing-return-auto-check.js'
import { publicCertificateMeta, readTaxCertificateMeta, certificateScriptKey } from './filing-certificate-service.js'
import { taxPaymentSourceRef } from './tax-accrual-voucher.js'
import { supportsDeterministicFilingDerivation } from './filing-derive-service.js'
import { fromCents, toCents } from './money.js'
import { readReconcile } from './filing-reconcile-service.js'
import { filingScriptKey } from './filing-official-service.js'
import { hasSuccessfulPaymentRun, paymentScriptKey } from './filing-payment-service.js'
import { loadOfficialScriptStates } from '../social-insurance-official-job.js'
import {
  cycleOfPeriod,
  prepareLeadDays,
  prepareStartDate,
  prepGuideFor,
  taxTypeLabel,
} from './filing-prep-guide.js'
import { ymd } from '../../utils/ymd.js'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function addDays(iso: string, days: number): string {
  const t = Date.parse(`${iso}T00:00:00Z`)
  return new Date(t + days * 86_400_000).toISOString().slice(0, 10)
}

function diffDays(fromIso: string, toIso: string): number {
  return Math.round(
    (Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000,
  )
}

type PrepUrgency = 'overdue' | 'urgent' | 'soon' | 'normal'

export type PrepNextAction =
  | 'generate_return'
  | 'enter_manual_amount'
  | 'fix_blockers'
  | 'fill_manual_lines'
  | 'prefill_compare'
  | 'submit_review'
  | 'review_return'
  | 'calibrate_filing_script'
  | 'report_and_register'
  | 'calibrate_payment_script'
  | 'pay_tax'
  | 'reconcile_payment'
  | 'calibrate_certificate_script'
  | 'fetch_certificate'
  | 'bind_ledger'
  | 'book_payment_voucher'
  | 'completed'
  | 'wait'

export const PREP_NEXT_ACTION_LABELS: Record<PrepNextAction, string> = {
  generate_return: '取数并生成申报表',
  enter_manual_amount: '手工录入计税依据与应纳税额后生成申报表',
  fix_blockers: '处理自动复核阻断项',
  fill_manual_lines: '补录表样人工行',
  prefill_compare: '做税局预填数比对',
  submit_review: '提交复核',
  review_return: '复核通过/驳回',
  calibrate_filing_script: '先校准电子税务局申报表页面脚本',
  report_and_register: '在电子税务局自动填报报送并登记回执',
  calibrate_payment_script: '先校准电子税务局缴款页面脚本',
  pay_tax: '在电子税务局自动缴款',
  reconcile_payment: '核对缴款金额与到账状态',
  calibrate_certificate_script: '先校准电子税务局完税凭证下载脚本',
  fetch_certificate: '自动取回完税凭证并归档',
  bind_ledger: '绑定账套后生成缴税凭证',
  book_payment_voucher: '生成缴税凭证并挂接完税凭证',
  completed: '已完成申报缴款与凭证归档',
  wait: '等待后续流转',
}

export interface PrepTaxContext {
  taxAmount?: string | null
  paidAmount?: string | null
  certificateArchived?: boolean
  hasLedger?: boolean
  hasPaymentVoucher?: boolean
  /** 已有成功的官方自动缴款记录：即使已缴金额异常偏小也先去核对，不再提示再次缴款 */
  officialPaymentSucceeded?: boolean
}

export interface PrepScriptGate {
  key: string
  calibrated: boolean
}

export interface PrepScriptReadiness {
  filing: PrepScriptGate
  payment: PrepScriptGate
  certificate: PrepScriptGate
}

export interface PrepScriptReadinessDetail extends PrepScriptGate {
  version: number
  calibratedAt: string | null
}

export interface PrepScriptReadinessView {
  filing: PrepScriptReadinessDetail
  payment: PrepScriptReadinessDetail
  certificate: PrepScriptReadinessDetail
}

export interface PrepReturnLite {
  status: string
  autoCheckOk: boolean
  manualPending: number
  reconcile: 'passed' | 'failed' | 'pending'
}

function safeCents(value: string | null | undefined): number {
  try {
    return toCents(value)
  } catch {
    return 0
  }
}

/**
 * 按「先除阻断,再补录/比对,最后提审/复核/报送」给出下一步动作;纯函数便于单测。
 * 已受理(accepted)任务传入缴款与凭证上下文时,继续给出缴款、核对、取回凭证或已完成动作;
 * 不传上下文保持旧口径(等待后续流转)。
 */
export interface PrepScriptStateLike {
  calibrated: boolean
  version: number
  calibratedAt: Date | string | null
}

/** 汇总某税种的申报/缴款/完税凭证三类官方页面脚本校准状态与缺口说明 */
export function buildPrepScriptReadiness(
  taxType: string,
  states: Record<string, PrepScriptStateLike>,
): { view: PrepScriptReadinessView; blockers: string[] } {
  const itemOf = (key: string): PrepScriptReadinessDetail => {
    const state = states[key]
    const at = state?.calibratedAt ?? null
    return {
      key,
      calibrated: state?.calibrated === true,
      version: state?.version ?? 0,
      calibratedAt: at instanceof Date ? at.toISOString() : typeof at === 'string' ? at : null,
    }
  }
  const view: PrepScriptReadinessView = {
    filing: itemOf(filingScriptKey(taxType)),
    payment: itemOf(paymentScriptKey(taxType)),
    certificate: itemOf(certificateScriptKey(taxType)),
  }
  const blockers: string[] = []
  if (!view.filing.calibrated) {
    blockers.push(
      `申报表页面脚本 ${view.filing.key} 尚未校准：先在电子税务局打开真实申报页面做只读扫描，再保存校准步骤并预检`,
    )
  }
  if (!view.payment.calibrated) {
    blockers.push(
      `缴款页面脚本 ${view.payment.key} 尚未校准：先在电子税务局打开真实缴款页面做只读扫描，再保存校准步骤并预检`,
    )
  }
  if (!view.certificate.calibrated) {
    blockers.push(
      `完税凭证下载脚本 ${view.certificate.key} 尚未校准：先在电子税务局打开真实完税证明页面做只读扫描，再保存校准步骤`,
    )
  }
  return { view, blockers }
}

export function derivePrepNextAction(
  taskStatus: string,
  returns: PrepReturnLite[],
  tax?: PrepTaxContext,
  scripts?: PrepScriptReadiness,
  manualEntryRequired = false,
  zeroFilingNeedsReturn = false,
): PrepNextAction {
  if (taskStatus === 'accepted' && tax) {
    const taxCents = safeCents(tax.taxAmount)
    const paidCents = safeCents(tax.paidAmount)
    if (taxCents <= 0) return 'completed'
    if (paidCents < taxCents) {
      if (tax.officialPaymentSucceeded) return 'reconcile_payment'
      if (paidCents === 0) {
        return scripts && !scripts.payment.calibrated ? 'calibrate_payment_script' : 'pay_tax'
      }
      return 'reconcile_payment'
    }
    if (paidCents > taxCents) return 'reconcile_payment'
    if (!tax.certificateArchived) {
      return scripts && !scripts.certificate.calibrated
        ? 'calibrate_certificate_script'
        : 'fetch_certificate'
    }
    if (tax.hasLedger === false) return 'bind_ledger'
    if (tax.hasPaymentVoucher === false) return 'book_payment_voucher'
    return 'completed'
  }
  if (returns.length === 0) {
    if (taskStatus === 'drafted' && !zeroFilingNeedsReturn) return 'wait'
    return manualEntryRequired ? 'enter_manual_amount' : 'generate_return'
  }
  if (returns.some((r) => !r.autoCheckOk)) return 'fix_blockers'
  const active = returns.filter((r) => r.status !== 'approved' && r.status !== 'filed')
  if (active.length === 0) {
    if (returns.every((r) => r.status === 'filed')) return 'wait'
    if (taskStatus === 'accepted' || taskStatus === 'submitted') return 'wait'
    return scripts && !scripts.filing.calibrated ? 'calibrate_filing_script' : 'report_and_register'
  }
  const drafts = active.filter((r) => r.status === 'draft' || r.status === 'rejected')
  if (drafts.some((r) => r.manualPending > 0)) return 'fill_manual_lines'
  if (active.some((r) => r.reconcile === 'pending')) return 'prefill_compare'
  if (drafts.length > 0) return 'submit_review'
  if (active.some((r) => r.status === 'submitted')) return 'review_return'
  return 'wait'
}

export interface PrepReturnBrief {
  id: string
  formCode: string
  formName: string
  status: string
  version: number
  autoCheckOk: boolean
  errorCount: number
  warningCount: number
  manualPending: number
  reconcile: 'passed' | 'failed' | 'pending'
  blockers: string[]
}

export interface PrepReturnSummary {
  total: number
  draft: number
  submitted: number
  approved: number
  rejected: number
  blocked: number
  manualPending: number
  prefillPending: number
}

export function summarizePrepReturns(returns: PrepReturnBrief[]): PrepReturnSummary {
  return {
    total: returns.length,
    draft: returns.filter((r) => r.status === 'draft').length,
    submitted: returns.filter((r) => r.status === 'submitted').length,
    approved: returns.filter((r) => r.status === 'approved' || r.status === 'filed').length,
    rejected: returns.filter((r) => r.status === 'rejected').length,
    blocked: returns.filter((r) => !r.autoCheckOk).length,
    manualPending: returns.reduce((sum, r) => sum + r.manualPending, 0),
    prefillPending: returns.filter((r) => r.reconcile === 'pending').length,
  }
}

/** 汇总当前看板涉及的未校准官方页面脚本键(跨任务按脚本键去重,供待校准数口径使用) */
export function collectPendingPrepScriptKeys(
  items: ReadonlyArray<{ scriptReadiness: PrepScriptReadiness }>,
): string[] {
  const keys = new Set<string>()
  for (const item of items) {
    const gates = [
      item.scriptReadiness.filing,
      item.scriptReadiness.payment,
      item.scriptReadiness.certificate,
    ]
    for (const gate of gates) if (!gate.calibrated) keys.add(gate.key)
  }
  return [...keys].sort()
}

/** 任务是否存在阻断(已完成任务不再计入;否则未校准脚本缺口会让历史任务永久显示阻断) */
export function isPrepItemBlocked(item: {
  blockerCount: number
  scriptBlockers: readonly string[]
  nextAction?: PrepNextAction | undefined
}): boolean {
  if (item.nextAction === 'completed') return false
  return item.blockerCount > 0 || item.scriptBlockers.length > 0
}

export interface FilingPrepClientSummary {
  clientId: string
  clientName: string
  tasks: number
  overdue: number
  blocked: number
}

export interface FilingPrepSummary {
  clients: number
  tasks: number
  overdue: number
  blocked: number
  accepted: number
  unpaid: number
  unpaidAmount: string
  certificatePending: number
  voucherPending: number
  scriptPending: number
  completed: number
  byNextAction: Record<PrepNextAction, number>
}

interface FilingPrepItem {
  taskId: string
  clientId: string
  clientName: string
  taxType: string
  taxName: string
  period: string
  dueDate: string
  status: string
  /** 距截止日天数(负数=已逾期) */
  daysLeft: number
  urgency: PrepUrgency
  /** 建议开始准备日 */
  prepareStartDate: string
  /** 今天是否已进入准备期(该开始备料了) */
  inPrepareWindow: boolean
  prepareLeadDays: number
  materials: string[]
  returns: PrepReturnBrief[]
  returnSummary: PrepReturnSummary
  taxAmount: string | null
  paidAmount: string | null
  unpaidAmount: string | null
  ledgerId: string | null
  paymentVoucherId: string | null
  certificateArchived: boolean
  certificateDownloadPath: string | null
  nextAction: PrepNextAction
  nextActionLabel: string
  /** 该税种无确定性取数器且尚未手工录入金额,需先补金额再编表 */
  manualEntryRequired: boolean
  scriptReadiness: PrepScriptReadinessView
  scriptBlockers: string[]
  blockers: string[]
  blockerCount: number
}

interface FilingPrepBoard {
  today: string
  horizon: string
  summary: FilingPrepSummary
  clients: FilingPrepClientSummary[]
  items: FilingPrepItem[]
}

export async function filingPrepBoard(params?: {
  today?: string
  horizonDays?: number
  clientId?: string
  ownerUserId?: string | null | undefined
}): Promise<FilingPrepBoard> {
  const today = params?.today ?? ymd(new Date())
  if (!DATE_RE.test(today)) throw new AppError('today 必须是 YYYY-MM-DD', 400, 'FIN_DATE_INVALID')
  const horizonDays = Math.min(120, Math.max(1, params?.horizonDays ?? 30))
  const horizon = addDays(today, horizonDays)
  const floor = addDays(today, -30)

  const where: SQL[] = [
    or(
      inArray(finFilingTask.status, ['pending', 'computed', 'drafted']),
      eq(finFilingTask.status, 'accepted'),
    )!,
    gte(finFilingTask.dueDate, floor),
    lte(finFilingTask.dueDate, horizon),
  ]
  if (params?.clientId) where.push(eq(finFilingTask.clientId, params.clientId))
  if (params?.ownerUserId) where.push(eq(finClient.createdBy, params.ownerUserId))

  const rows = await db
    .select({
      taskId: finFilingTask.id,
      clientId: finFilingTask.clientId,
      clientName: finClient.name,
      taxType: finFilingTask.taxType,
      period: finFilingTask.period,
      dueDate: finFilingTask.dueDate,
      status: finFilingTask.status,
      taxableBase: finFilingTask.taxableBase,
      taxAmount: finFilingTask.taxAmount,
      paidAmount: finFilingTask.paidAmount,
      ledgerId: finFilingTask.ledgerId,
      draftRef: finFilingTask.draftRef,
      receiptPayload: finFilingTask.receiptPayload,
    })
    .from(finFilingTask)
    .innerJoin(finClient, eq(finFilingTask.clientId, finClient.id))
    .where(and(...where))
    .orderBy(asc(finFilingTask.dueDate))

  const taskIds = rows.map((r) => r.taskId)
  const returnRows =
    taskIds.length === 0
      ? []
      : await db
          .select({
            id: finFilingReturn.id,
            taskId: finFilingReturn.taskId,
            taxType: finFilingReturn.taxType,
            period: finFilingReturn.period,
            formCode: finFilingReturn.formCode,
            formName: finFilingReturn.formName,
            status: finFilingReturn.status,
            version: finFilingReturn.version,
            taxableBase: finFilingReturn.taxableBase,
            taxAmount: finFilingReturn.taxAmount,
            payload: finFilingReturn.payload,
          })
          .from(finFilingReturn)
          .where(inArray(finFilingReturn.taskId, taskIds))

  const returnsByTask = new Map<string, typeof returnRows>()
  for (const ret of returnRows) {
    const list = returnsByTask.get(ret.taskId) ?? []
    list.push(ret)
    returnsByTask.set(ret.taskId, list)
  }

  const acceptedTaskIds = rows.filter((r) => r.status === 'accepted').map((r) => r.taskId)
  const voucherRows =
    acceptedTaskIds.length === 0
      ? []
      : await db
          .select({ id: finVoucher.id, sourceRef: finVoucher.sourceRef })
          .from(finVoucher)
          .where(
            and(
              inArray(
                finVoucher.sourceRef,
                acceptedTaskIds.map((taskId) => taxPaymentSourceRef(taskId)),
              ),
              isNull(finVoucher.deletedAt),
            ),
          )
  const voucherIdBySourceRef = new Map(voucherRows.map((v) => [v.sourceRef, v.id]))

  const scriptKeys = new Set<string>()
  for (const row of rows) {
    scriptKeys.add(filingScriptKey(row.taxType))
    scriptKeys.add(paymentScriptKey(row.taxType))
    scriptKeys.add(certificateScriptKey(row.taxType))
  }
  const scriptStates = await loadOfficialScriptStates([...scriptKeys])

  const items: FilingPrepItem[] = rows.map((r) => {
    const dueDate = r.dueDate.slice(0, 10)
    const daysLeft = diffDays(today, dueDate)
    const cycle = cycleOfPeriod(r.period)
    const taxType = r.taxType as Parameters<typeof prepGuideFor>[0]
    const guide = prepGuideFor(taxType, cycle)
    const lead = prepareLeadDays(taxType, cycle)
    const urgency: PrepUrgency =
      daysLeft < 0 ? 'overdue' : daysLeft <= 3 ? 'urgent' : daysLeft <= lead ? 'soon' : 'normal'
    const returns: PrepReturnBrief[] = (returnsByTask.get(r.taskId) ?? []).map((ret) => {
      const check: ReturnAutoCheckResult = autoCheckReturn({
        formCode: ret.formCode,
        taxType: ret.taxType,
        period: ret.period,
        taxableBase: ret.taxableBase,
        taxAmount: ret.taxAmount,
        payload: ret.payload,
        task: { taxableBase: r.taxableBase, taxAmount: r.taxAmount },
      })
      const reconcile = readReconcile(ret.payload)
      const errorFindings = check.findings.filter((f) => f.severity === 'error')
      return {
        id: ret.id,
        formCode: ret.formCode,
        formName: ret.formName,
        status: ret.status,
        version: ret.version,
        autoCheckOk: check.ok,
        errorCount: check.errorCount,
        warningCount: check.warningCount,
        manualPending: Math.max(0, check.manualTotal - check.manualFilled),
        reconcile: reconcile ? (reconcile.ok ? 'passed' : 'failed') : 'pending',
        blockers: errorFindings.map((f) => f.message),
      }
    })
    const returnSummary = summarizePrepReturns(returns)
    const blockers = [...new Set(returns.flatMap((ret) => ret.blockers))]
    const taxCents = safeCents(r.taxAmount)
    const paidCents = safeCents(r.paidAmount)
    const unpaidCents = Math.max(0, taxCents - paidCents)
    const certMeta = readTaxCertificateMeta(r.receiptPayload)
    const certificateArchived = Boolean(certMeta)
    const paymentVoucherId =
      r.status === 'accepted'
        ? (voucherIdBySourceRef.get(taxPaymentSourceRef(r.taskId)) ?? null)
        : null
    const scriptInfo = buildPrepScriptReadiness(r.taxType, scriptStates)
    const manualEntryRequired =
      !supportsDeterministicFilingDerivation(r.taxType) &&
      (r.taxableBase === null || r.taxAmount === null)
    const zeroFilingNeedsReturn =
      r.status === 'drafted' && r.draftRef === 'zero-filing' && returns.length === 0
    const nextAction = derivePrepNextAction(
      r.status,
      returns.map((ret) => ({
        status: ret.status,
        autoCheckOk: ret.autoCheckOk,
        manualPending: ret.manualPending,
        reconcile: ret.reconcile,
      })),
      r.status === 'accepted'
        ? {
            taxAmount: r.taxAmount,
            paidAmount: r.paidAmount,
            certificateArchived,
            hasLedger: Boolean(r.ledgerId),
            hasPaymentVoucher: Boolean(paymentVoucherId),
            officialPaymentSucceeded: hasSuccessfulPaymentRun(r.receiptPayload),
          }
        : undefined,
      scriptInfo.view,
      manualEntryRequired,
      zeroFilingNeedsReturn,
    )
    return {
      taskId: r.taskId,
      clientId: r.clientId,
      clientName: r.clientName,
      taxType: r.taxType,
      taxName: taxTypeLabel(r.taxType),
      period: r.period,
      dueDate,
      status: r.status,
      daysLeft,
      urgency,
      prepareStartDate: prepareStartDate(dueDate, lead),
      inPrepareWindow: daysLeft <= lead,
      prepareLeadDays: lead,
      materials: guide.materials,
      returns,
      returnSummary,
      taxAmount: r.taxAmount ?? null,
      paidAmount: r.paidAmount ?? null,
      unpaidAmount: r.status === 'accepted' ? fromCents(unpaidCents) : null,
      ledgerId: r.ledgerId ?? null,
      paymentVoucherId,
      certificateArchived,
      certificateDownloadPath:
        certMeta && r.status === 'accepted'
          ? publicCertificateMeta(r.taskId, certMeta).downloadPath
          : null,
      nextAction,
      nextActionLabel: PREP_NEXT_ACTION_LABELS[nextAction],
      manualEntryRequired,
      scriptReadiness: scriptInfo.view,
      scriptBlockers: scriptInfo.blockers,
      blockers,
      blockerCount: returns.reduce((sum, ret) => sum + ret.errorCount, 0),
    }
  })

  const byNextAction = Object.fromEntries(
    (Object.keys(PREP_NEXT_ACTION_LABELS) as PrepNextAction[]).map((action) => [action, 0]),
  ) as Record<PrepNextAction, number>
  const clientMap = new Map<string, FilingPrepClientSummary>()
  for (const item of items) {
    byNextAction[item.nextAction] += 1
    const client = clientMap.get(item.clientId) ?? {
      clientId: item.clientId,
      clientName: item.clientName,
      tasks: 0,
      overdue: 0,
      blocked: 0,
    }
    client.tasks += 1
    if (item.urgency === 'overdue') client.overdue += 1
    if (isPrepItemBlocked(item)) client.blocked += 1
    clientMap.set(item.clientId, client)
  }
  const clients = [...clientMap.values()].sort(
    (a, b) =>
      b.overdue - a.overdue ||
      b.blocked - a.blocked ||
      b.tasks - a.tasks ||
      a.clientName.localeCompare(b.clientName, 'zh-CN'),
  )
  const summary: FilingPrepSummary = {
    clients: clients.length,
    tasks: items.length,
    overdue: items.filter((i) => i.urgency === 'overdue').length,
    blocked: items.filter((i) => isPrepItemBlocked(i)).length,
    accepted: items.filter((i) => i.status === 'accepted').length,
    unpaid: items.filter(
      (i) =>
        i.nextAction === 'pay_tax' ||
        i.nextAction === 'reconcile_payment' ||
        i.nextAction === 'calibrate_payment_script',
    ).length,
    unpaidAmount: fromCents(
      items.reduce((sum, i) => sum + (i.unpaidAmount ? safeCents(i.unpaidAmount) : 0), 0),
    ),
    certificatePending: items.filter(
      (i) =>
        i.nextAction === 'fetch_certificate' || i.nextAction === 'calibrate_certificate_script',
    ).length,
    voucherPending: items.filter(
      (i) => i.nextAction === 'bind_ledger' || i.nextAction === 'book_payment_voucher',
    ).length,
    scriptPending: collectPendingPrepScriptKeys(items).length,
    completed: items.filter((i) => i.nextAction === 'completed').length,
    byNextAction,
  }

  return { today, horizon, summary, clients, items }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
