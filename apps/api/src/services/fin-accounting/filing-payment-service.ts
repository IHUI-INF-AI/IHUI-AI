// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电子税务局缴款自动操作(申报受理后的缴款环节)。
 *
 * 定位:申报表自动报送成功后,任务状态为 accepted;AI 在内置浏览器已登录的
 * 电子税务局页面上,按已校准的缴款脚本完成「进入缴款 → 核对金额 → 点击缴款」
 * 并抓取缴款回执与实缴金额。与申报脚本严格分离:
 *   · 缴款脚本存 pay_<税种>,申报脚本存 tx_<税种>,互不覆盖;
 *   · 缴款脚本只允许一个 commit=true 的缴款/扣款/清缴按钮,禁止作废申报/提交申报;
 *   · 必须显式 confirm=true 且 expectedTaxAmount 与任务应纳税额逐分相等;
 *   · 已缴、部分缴款、零税额、上次缴款结果不确定一律阻断,禁止重复扣款;
 *   · 提交阶段出错或回执/金额缺失、不一致时标记不确定并禁止自动重试;
 *   · 成功后回写任务 paidAmount,并复用现有 tax-accrual-voucher 自动生成缴税草稿凭证。
 */
import { and, asc, eq, inArray, isNull, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'
import { finClient, finFilingTask } from '@ihui/database'
import {
  isCommitStep,
  runSteps,
  StepError,
  validateSteps,
  type OfficialStep,
} from '../official-channel/step-runner.js'
import { resolveOfficialPreflightSteps } from '../official-channel/preflight-steps.js'
import { loadOfficialScript, saveOfficialScript } from '../social-insurance-official-job.js'
import { ymd } from '../../utils/ymd.js'
import { fromCents, toCents } from './money.js'
import { tryPaymentAfterFilingUpdate, type TaxPaymentVoucherResult } from './tax-accrual-voucher.js'
import {
  buildOfficialScanGuidance,
  normalizeTaxPageScan,
  openTaxSession,
  resolveOfficialReceipt,
  TAX_PAGE_SCAN_EXPRESSION,
  type OfficialReadinessResult,
  type OfficialReceipt,
} from './filing-official-service.js'
import type { PublicTaxCertificateMeta } from './filing-certificate-service.js'

export type PaymentTask = typeof finFilingTask.$inferSelect

export interface PaymentVarsRow {
  id: string
  clientId: string
  taxType: string
  period: string
  taxAmount: string | null
  paidAmount: string | null
  receiptNo: string | null
}

export type PaymentScriptValidation =
  { ok: true; steps: OfficialStep[] } | { ok: false; code: string; reason: string }

export interface PaymentBatchRow {
  id: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
  paidAmount: string | null
  receiptPayload: Record<string, unknown> | null
}

export interface PaymentBatchScript {
  calibrated: boolean
  steps: readonly OfficialStep[]
}

export interface PaymentBatchPlan {
  runnable: string[]
  skipped: Array<{
    taskId: string
    taxType: string
    period: string
    code: string
    message: string
  }>
  totalAmountCents: number
  totalAmount: string
}

export interface PaymentBatchItemResult {
  taskId: string
  ok: boolean
  taxType?: string
  period?: string
  paidAmount?: string
  officialRef?: string | null
  summary?: string | null
  paymentVoucherId?: string | null
  paymentVoucherWarning?: string | null
  taxCertificate?: PublicTaxCertificateMeta | null
  certificateWarning?: string | null
  code?: string
  message?: string
}

export interface PaymentBatchRunResult {
  ok: boolean
  total: number
  runnable: number
  attempted: number
  succeeded: number
  failed: number
  remaining: number
  totalAmount: string
  expectedTotalTaxAmount: string
  results: PaymentBatchItemResult[]
  skipped: PaymentBatchPlan['skipped']
  stoppedAt: { taskId: string; code: string; message: string } | null
}

const PAYMENT_BUTTON_RE = /缴款|扣款|清缴/
const FORBIDDEN_PAYMENT_BUTTON_RE = /作废申报|提交申报|申报提交/
const PAYMENT_OK_RE = /缴款成功|扣款成功|支付成功|缴费成功|办理成功/

/** 缴款脚本键沿用现有官方脚本表:pay_VAT / pay_CIT / pay_IIT …(长度 ≤20) */
export function paymentScriptKey(taxType: string): string {
  const clean = String(taxType || 'OTHER')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
  return `pay_${clean || 'OTHER'}`.slice(0, 20)
}

function fail(code: string, message: string): OfficialReadinessResult {
  return { ok: false, code, message }
}

function clickTextsOf(step: OfficialStep): string[] {
  if (step.type === 'clickText') return [String(step.text ?? '').trim()].filter(Boolean)
  if (step.type === 'clickAnyText') {
    return (step.texts ?? []).map((text) => String(text).trim()).filter(Boolean)
  }
  return []
}

function moneyOrEmpty(raw: string | null | undefined): string {
  if (raw === null || raw === undefined || raw === '') return ''
  try {
    return fromCents(toCents(raw))
  } catch {
    return ''
  }
}

/** 供缴款脚本引用的变量:任务、税种、所属期、应纳税额/已缴税额/申报回执号 */
export function buildPaymentVars(task: PaymentVarsRow): Record<string, string> {
  const period = String(task.period ?? '')
  const matched = /^(\d{4})(?:-(\d{2}))?/.exec(period)
  return {
    taskId: task.id,
    clientId: task.clientId,
    taxType: task.taxType,
    period,
    year: matched?.[1] ?? '',
    month: matched?.[2] ?? '',
    taxAmount: moneyOrEmpty(task.taxAmount),
    paidAmount: moneyOrEmpty(task.paidAmount),
    receiptNo: task.receiptNo ?? '',
  }
}

/**
 * 校验缴款步骤脚本(纯函数):
 * - 只允许一个 commit=true 的最终缴款/扣款/清缴按钮;
 * - 其他文字含缴款字样的导航/查询按钮必须显式 commit:false,避免预检提前停住;
 * - 禁止点击作废申报/提交申报类按钮,禁止其他提交/保存动作混入。
 */
export function validatePaymentScriptSteps(steps: unknown): PaymentScriptValidation {
  const valid = validateSteps(steps)
  if (!valid.ok) {
    return {
      ok: false,
      code: 'FILING_PAYMENT_SCRIPT_INVALID',
      reason: `官方缴款步骤脚本无效：${valid.reason}`,
    }
  }
  const list = steps as OfficialStep[]
  for (const [index, step] of list.entries()) {
    if (clickTextsOf(step).some((text) => FORBIDDEN_PAYMENT_BUTTON_RE.test(text))) {
      return {
        ok: false,
        code: 'FILING_PAYMENT_SCRIPT_INVALID',
        reason: `第 ${index + 1} 步包含作废申报/提交申报类按钮，缴款自动脚本只允许操作缴款流程`,
      }
    }
  }
  const paymentSteps = list.filter((step) =>
    clickTextsOf(step).some((text) => PAYMENT_BUTTON_RE.test(text)),
  )
  if (paymentSteps.length === 0) {
    return {
      ok: false,
      code: 'FILING_PAYMENT_COMMIT_STEP_MISSING',
      reason: '缴款脚本没有找到缴款/扣款/清缴按钮，无法确认最终付款动作',
    }
  }
  const commitPaymentSteps = paymentSteps.filter((step) => step.commit === true)
  if (commitPaymentSteps.length !== 1) {
    return {
      ok: false,
      code: 'FILING_PAYMENT_COMMIT_STEP_MISSING',
      reason:
        commitPaymentSteps.length === 0
          ? '缴款脚本没有在最终缴款/扣款/清缴按钮上标记 commit:true，预检无法确认停在哪一步'
          : '缴款脚本只能在一个最终缴款按钮上标记 commit:true，请把其他缴款按钮改为 commit:false',
    }
  }
  const finalStep = commitPaymentSteps[0]!
  for (const [index, step] of list.entries()) {
    if (step === finalStep) continue
    if (clickTextsOf(step).some((text) => PAYMENT_BUTTON_RE.test(text)) && step.commit !== false) {
      return {
        ok: false,
        code: 'FILING_PAYMENT_SCRIPT_INVALID',
        reason: `第 ${index + 1} 步「${clickTextsOf(step).join('、')}」不是最终付款动作，必须显式写 commit:false，否则预检会提前停住`,
      }
    }
  }
  const commitSteps = list.filter((step) => isCommitStep(step))
  if (commitSteps.length !== 1 || commitSteps[0] !== finalStep) {
    return {
      ok: false,
      code: 'FILING_PAYMENT_SCRIPT_INVALID',
      reason:
        '缴款脚本只允许最终缴款按钮一个提交动作；其他步骤若含提交/保存/缴款等字样请显式写 commit:false',
    }
  }
  return { ok: true, steps: list }
}

/** 缴款结果是否处于「可能已扣款但不确定」状态;命中后禁止自动重试 */
export function isUncertainPaymentRun(
  payload: Record<string, unknown> | null | undefined,
): boolean {
  const raw = payload?.['officialPayment']
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  const run = raw as Record<string, unknown>
  return run['ok'] === false && run['committed'] === true
}

/** 是否已有成功的官方自动缴款记录(即使人工把已缴金额改回 0 也禁止再次扣款) */
export function hasSuccessfulPaymentRun(
  payload: Record<string, unknown> | null | undefined,
): boolean {
  const raw = payload?.['officialPayment']
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  return (raw as Record<string, unknown>)['ok'] === true
}

/** 缴款预检闸门:任务已受理 + 脚本合法且只有一个最终缴款动作 */
export function evaluatePaymentPreflight(input: {
  status: string
  steps: readonly OfficialStep[]
}): OfficialReadinessResult {
  if (input.status !== 'accepted') {
    return fail(
      'FILING_PAYMENT_TASK_NOT_READY',
      `申报任务尚未受理(当前状态 ${input.status})，请先完成电子税务局申报并登记受理后再预检缴款`,
    )
  }
  const checked = validatePaymentScriptSteps(input.steps)
  if (!checked.ok) return fail(checked.code, checked.reason)
  return { ok: true }
}

/** 缴款正式执行前硬闸门(纯函数便于单测) */
export function evaluatePaymentReadiness(input: {
  status: string
  calibrated: boolean
  steps: readonly OfficialStep[]
  taxAmountCents: number
  paidAmountCents: number
  expectedAmountCents: number
  uncertainPriorRun?: boolean
  priorSuccessfulRun?: boolean
}): OfficialReadinessResult {
  if (input.uncertainPriorRun) {
    return fail(
      'FILING_PAYMENT_PRIOR_RUN_UNCERTAIN',
      '上次自动缴款已进入缴款阶段但结果不确定，禁止重复扣款；请先到电子税务局核对缴款记录与税票，再人工处理后续',
    )
  }
  if (input.priorSuccessfulRun) {
    return fail(
      'FILING_PAYMENT_ALREADY_PAID_OFFICIAL',
      '该任务已有成功的自动缴款记录，禁止重复扣款；如需更正已缴税额请先人工核对缴款记录与税票',
    )
  }
  if (input.status !== 'accepted') {
    return fail(
      'FILING_PAYMENT_TASK_NOT_READY',
      `只有已受理(accepted)的申报任务才能自动缴款，当前状态为 ${input.status}`,
    )
  }
  if (input.paidAmountCents > 0) {
    if (input.taxAmountCents > 0 && input.paidAmountCents >= input.taxAmountCents) {
      return fail('FILING_PAYMENT_ALREADY_PAID', '该申报任务已登记缴清，无需重复缴款')
    }
    return fail(
      'FILING_PAYMENT_PARTIAL_PAID',
      `该申报任务已登记部分缴款(${fromCents(input.paidAmountCents)})，禁止自动补缴，请人工核对后处理`,
    )
  }
  if (input.taxAmountCents <= 0) {
    return fail('FILING_PAYMENT_ZERO_AMOUNT', '该申报任务应纳税额为 0，无需缴款')
  }
  if (input.expectedAmountCents !== input.taxAmountCents) {
    return fail(
      'FILING_PAYMENT_AMOUNT_MISMATCH',
      `确认缴款金额 ${fromCents(input.expectedAmountCents)} 与任务应纳税额 ${fromCents(input.taxAmountCents)} 不一致，禁止执行`,
    )
  }
  if (!input.calibrated) {
    return fail(
      'FILING_PAYMENT_SCRIPT_NOT_CALIBRATED',
      '该税种缴款页面步骤尚未校准，请先在电子税务局真实缴款页面扫描、预检并保存缴款脚本',
    )
  }
  const checked = validatePaymentScriptSteps(input.steps)
  if (!checked.ok) return fail(checked.code, checked.reason)
  return { ok: true }
}

/** 解析页面提取的实缴金额(元字符串/数字,容忍千分位与人民币符号) */
export function parseCapturedPaymentAmount(captured: Record<string, string>): number | null {
  const raw = captured['paidAmount'] ?? captured['amount'] ?? captured['taxAmount']
  if (raw === null || raw === undefined) return null
  const normalized = String(raw).replace(/[,，¥￥\s]/g, '')
  if (!normalized) return null
  try {
    return toCents(normalized, '缴款金额')
  } catch {
    return null
  }
}

export type PaymentReceiptResult =
  | { ok: true; receipt: OfficialReceipt; amountCents: number }
  | { ok: false; reason: string; amountCents: number | null }

/**
 * 缴款回执判定(纯函数):必须同时满足
 * 1) 有官方回执/税票号,或摘要明确出现缴款成功类提示;
 * 2) 页面提取到实缴金额且与应纳税额逐分相等。
 * 任一不满足按「可能已扣款但不确定」处理,禁止自动重试。
 */
export function resolvePaymentReceipt(
  captured: Record<string, string>,
  expectedCents: number,
): PaymentReceiptResult {
  const receipt = resolveOfficialReceipt(captured)
  const amountCents = parseCapturedPaymentAmount(captured)
  const summaryOk = Boolean(receipt?.summary && PAYMENT_OK_RE.test(receipt.summary))
  if (!receipt || (!receipt.officialRef && !summaryOk)) {
    return {
      ok: false,
      reason: '页面没有返回缴款回执/税票号或缴款成功提示(extract 需命名 officialRef 或 summary)',
      amountCents,
    }
  }
  if (amountCents === null) {
    return {
      ok: false,
      reason: '页面没有提取到实际缴款金额(extract 需命名 paidAmount)',
      amountCents,
    }
  }
  if (amountCents !== expectedCents) {
    return {
      ok: false,
      reason: `页面实际缴款金额 ${fromCents(amountCents)} 与应纳税额 ${fromCents(expectedCents)} 不一致`,
      amountCents,
    }
  }
  return { ok: true, receipt, amountCents }
}

async function getPaymentTask(taskId: string): Promise<PaymentTask> {
  const [row] = await db.select().from(finFilingTask).where(eq(finFilingTask.id, taskId)).limit(1)
  if (!row) throw new AppError('申报任务不存在', 404, 'FIN_FILING_TASK_NOT_FOUND')
  return row
}

export async function loadPaymentOfficialScript(taxType: string) {
  const key = paymentScriptKey(taxType)
  const loaded = await loadOfficialScript(key)
  const steps = Array.isArray(loaded.steps) ? loaded.steps : []
  const calibrated = Boolean(loaded.calibrated) && steps.length > 0
  return {
    key,
    calibrated,
    version: loaded.version ?? 0,
    note: steps.length ? loaded.note : '该税种缴款页面尚未在电子税务局真实页面校准步骤',
    calibratedAt: loaded.calibratedAt ?? null,
    steps,
  }
}

export async function getFilingTaskPaymentOfficialScript(taskId: string) {
  const task = await getPaymentTask(taskId)
  const script = await loadPaymentOfficialScript(task.taxType)
  return {
    taskId: task.id,
    taxType: task.taxType,
    period: task.period,
    taskStatus: task.status,
    taxAmount: task.taxAmount,
    paidAmount: task.paidAmount,
    scriptKey: script.key,
    calibrated: script.calibrated,
    version: script.version,
    note: script.note,
    calibratedAt: script.calibratedAt,
    steps: script.steps,
    availableVars: buildPaymentVars(task),
  }
}

export async function saveFilingTaskPaymentOfficialScript(
  taskId: string,
  input: { steps: unknown; note?: string | null; operatorId?: string | null },
) {
  const task = await getPaymentTask(taskId)
  const checked = validatePaymentScriptSteps(input.steps)
  if (!checked.ok) throw new AppError(checked.reason, 400, checked.code)
  try {
    await saveOfficialScript({
      jobType: paymentScriptKey(task.taxType),
      steps: checked.steps,
      operatorId: input.operatorId ?? null,
      note:
        input.note?.trim() ||
        `电子税务局「${task.taxType} ${task.period}」自动缴款脚本(已在真实页面校准,只操作缴款,禁止作废申报/提交申报)`,
    })
  } catch (err) {
    throw new AppError(
      err instanceof Error ? err.message : '官方缴款步骤脚本校验失败',
      400,
      'FILING_PAYMENT_SCRIPT_INVALID',
    )
  }
  const saved = await loadPaymentOfficialScript(task.taxType)
  return {
    taskId: task.id,
    taxType: task.taxType,
    period: task.period,
    scriptKey: saved.key,
    calibrated: saved.calibrated,
    version: saved.version,
    note: saved.note,
    steps: saved.steps,
  }
}

/** 只读扫描当前电子税务局缴款页面,供 AI 依据真实页面编写/校准缴款脚本 */
export async function scanFilingTaskPaymentPage(taskId: string, userId?: string | null) {
  const task = await getPaymentTask(taskId)
  const script = await loadPaymentOfficialScript(task.taxType)
  const session = await openTaxSession(userId)
  try {
    const raw = await session.evaluate<unknown>(TAX_PAGE_SCAN_EXPRESSION)
    const scan = normalizeTaxPageScan(raw)
    return {
      ok: true,
      taskId: task.id,
      taxType: task.taxType,
      period: task.period,
      taskStatus: task.status,
      scriptKey: script.key,
      calibrated: script.calibrated,
      scan,
      guidance: buildOfficialScanGuidance(scan, { mode: 'payment' }),
      availableVars: buildPaymentVars(task),
    }
  } catch (err) {
    if (err instanceof AppError) throw err
    throw new AppError(
      `电子税务局缴款页面扫描失败：${err instanceof Error ? err.message : '未知原因'}`,
      409,
      'FILING_PAYMENT_SCAN_FAILED',
    )
  } finally {
    session.close()
  }
}

/** 缴款预检:真实打开缴款页面执行到最终缴款按钮之前停住,绝不点击付款;传候选步骤时不保存直接试跑 */
export async function preflightFilingTaskPaymentOfficial(
  taskId: string,
  userId?: string | null,
  candidateSteps?: unknown,
) {
  const task = await getPaymentTask(taskId)
  const script = await loadPaymentOfficialScript(task.taxType)
  const selection = resolveOfficialPreflightSteps(script.steps, candidateSteps)
  const pre = evaluatePaymentPreflight({ status: task.status, steps: selection.steps })
  if (!pre.ok) throw new AppError(pre.message, 409, pre.code)
  const session = await openTaxSession(userId)
  try {
    const result = await runSteps(session, selection.steps, buildPaymentVars(task), {
      stopBeforeCommit: true,
    })
    return {
      ok: true,
      taskId: task.id,
      taxType: task.taxType,
      period: task.period,
      taskStatus: task.status,
      scriptKey: script.key,
      calibrated: script.calibrated,
      scriptNote: script.note,
      source: selection.source,
      stoppedBeforeCommit: result.stoppedBeforeCommit ?? null,
      logLines: result.log,
    }
  } catch (err) {
    if (err instanceof StepError) {
      throw new AppError(
        `电子税务局缴款页面预检未通过(第 ${err.stepIndex + 1} 步)：${err.message}`,
        409,
        'FILING_PAYMENT_PREFLIGHT_FAILED',
      )
    }
    if (err instanceof AppError) throw err
    throw new AppError(
      `电子税务局缴款页面预检失败：${err instanceof Error ? err.message : '未知原因'}`,
      409,
      'FILING_PAYMENT_PREFLIGHT_FAILED',
    )
  } finally {
    session.close()
  }
}

async function recordPaymentFailure(
  task: PaymentTask,
  input: { message: string; logLines: string[]; userId?: string | null; expectedCents: number },
) {
  const record: Record<string, unknown> = {
    ok: false,
    committed: true,
    message: input.message.slice(0, 300),
    expectedAmount: fromCents(input.expectedCents),
    scriptKey: paymentScriptKey(task.taxType),
    by: input.userId ?? null,
    at: new Date().toISOString(),
    logLines: input.logLines.slice(-30),
  }
  await db
    .update(finFilingTask)
    .set({
      receiptPayload: { ...(task.receiptPayload ?? {}), officialPayment: record },
      updatedAt: new Date(),
    })
    .where(eq(finFilingTask.id, task.id))
}

/**
 * 正式自动缴款:必须 confirm=true 且 expectedTaxAmount 精确等于应纳税额。
 * 成功后回写 paidAmount 与 officialPayment 记录,并复用现有缴税凭证自动制单。
 */
export async function runFilingTaskPaymentOfficial(
  taskId: string,
  input: { confirm: boolean; expectedTaxAmount: string | number; userId?: string | null },
) {
  if (!input.confirm) {
    throw new AppError(
      '自动缴款前必须已向用户复述税种、所属期间与缴款金额并取得明确确认(confirm=true)',
      400,
      'FILING_PAYMENT_CONFIRM_REQUIRED',
    )
  }
  const rawExpected = input.expectedTaxAmount
  if (rawExpected === null || rawExpected === undefined || String(rawExpected).trim() === '') {
    throw new AppError(
      '自动缴款必须传 expectedTaxAmount(与申报任务应纳税额完全一致的确认金额)',
      400,
      'FILING_PAYMENT_EXPECTED_AMOUNT_REQUIRED',
    )
  }
  let expectedCents: number
  try {
    expectedCents = toCents(rawExpected, 'expectedTaxAmount')
  } catch {
    throw new AppError(
      'expectedTaxAmount 必须是两位以内小数的金额(元)',
      400,
      'FILING_PAYMENT_AMOUNT_INVALID',
    )
  }
  const task = await getPaymentTask(taskId)
  const script = await loadPaymentOfficialScript(task.taxType)
  const taxAmountCents = toCents(task.taxAmount, '应纳税额')
  const paidAmountCents = toCents(task.paidAmount, '已缴税额')
  const readiness = evaluatePaymentReadiness({
    status: task.status,
    calibrated: script.calibrated,
    steps: script.steps,
    taxAmountCents,
    paidAmountCents,
    expectedAmountCents: expectedCents,
    uncertainPriorRun: isUncertainPaymentRun(task.receiptPayload),
    priorSuccessfulRun: hasSuccessfulPaymentRun(task.receiptPayload),
  })
  if (!readiness.ok) throw new AppError(readiness.message, 409, readiness.code)

  const session = await openTaxSession(input.userId)
  let result: Awaited<ReturnType<typeof runSteps>>
  try {
    result = await runSteps(session, script.steps, buildPaymentVars(task))
  } catch (err) {
    const stepError = err instanceof StepError ? err : null
    const committed = stepError?.committed === true
    const detail = stepError
      ? `第 ${stepError.stepIndex + 1} 步：${stepError.message}`
      : err instanceof Error
        ? err.message
        : '未知错误'
    const logLines = stepError?.partialLog ?? []
    if (committed) {
      await recordPaymentFailure(task, {
        message: detail,
        logLines,
        userId: input.userId,
        expectedCents,
      })
      throw new AppError(
        `电子税务局官方页面已进入缴款阶段后出错(${detail})，可能已扣款，禁止自动重试；请先到电子税务局核对缴款记录与税票`,
        409,
        'FILING_PAYMENT_COMMITTED_UNCERTAIN',
      )
    }
    throw new AppError(`电子税务局自动缴款失败：${detail}`, 409, 'FILING_PAYMENT_RUN_FAILED')
  } finally {
    session.close()
  }

  const resolved = resolvePaymentReceipt(result.captured, expectedCents)
  if (!resolved.ok) {
    await recordPaymentFailure(task, {
      message: resolved.reason,
      logLines: result.log,
      userId: input.userId,
      expectedCents,
    })
    throw new AppError(
      `缴款步骤已执行但${resolved.reason}，可能已扣款，禁止自动重试；请到电子税务局核对缴款记录与税票`,
      409,
      'FILING_PAYMENT_COMMITTED_UNCERTAIN',
    )
  }

  const now = new Date()
  const paymentRecord = {
    ok: true,
    committed: true,
    amount: fromCents(expectedCents),
    officialRef: resolved.receipt.officialRef,
    summary: resolved.receipt.summary,
    scriptKey: script.key,
    scriptVersion: script.version,
    by: input.userId ?? null,
    at: now.toISOString(),
    logLines: result.log.slice(-30),
  }
  const [updated] = await db
    .update(finFilingTask)
    .set({
      paidAmount: fromCents(expectedCents),
      receiptPayload: { ...(task.receiptPayload ?? {}), officialPayment: paymentRecord },
      updatedAt: now,
    })
    .where(eq(finFilingTask.id, task.id))
    .returning()
  if (!updated) {
    throw new AppError(
      '缴款已成功但回写申报任务失败(任务可能已被删除)，请立即到电子税务局核对缴款记录并人工登记',
      500,
      'FILING_PAYMENT_TASK_UPDATE_FAILED',
    )
  }

  let paymentVoucher: TaxPaymentVoucherResult | null = null
  let paymentVoucherWarning: string | null = null
  try {
    const voucherResult = await tryPaymentAfterFilingUpdate(updated, input.userId ?? null, ymd(now))
    paymentVoucher = voucherResult.voucher
    paymentVoucherWarning = voucherResult.warning
  } catch (err) {
    paymentVoucherWarning = err instanceof Error ? err.message : '缴税凭证自动生成失败'
  }

  // 缴款成功后自动尝试取回官方完税凭证并归档；凭证取回失败不影响已成功的缴款结果
  let taxCertificate: PublicTaxCertificateMeta | null = null
  let certificateWarning: string | null = null
  try {
    const { runFilingTaskCertificateOfficial } = await import('./filing-certificate-service.js')
    const certResult = await runFilingTaskCertificateOfficial(task.id, {
      userId: input.userId ?? null,
    })
    taxCertificate = certResult.certificate
  } catch (err) {
    certificateWarning =
      err instanceof Error ? err.message : '完税凭证自动取回失败，可在缴款后单独执行取回'
  }

  return {
    ok: true,
    taskId: task.id,
    taxType: task.taxType,
    period: task.period,
    paidAmount: fromCents(expectedCents),
    officialRef: resolved.receipt.officialRef,
    summary: resolved.receipt.summary,
    paymentRecord,
    paymentVoucher,
    paymentVoucherWarning,
    taxCertificate,
    certificateWarning,
    logLines: result.log,
    task: updated,
  }
}

/** 批量缴款选单:逐任务复用单任务同一套硬闸门,挑出真正可缴的并汇总合计金额 */
export function planPaymentBatch(
  rows: readonly PaymentBatchRow[],
  scriptOf: (taxType: string) => PaymentBatchScript,
): PaymentBatchPlan {
  const runnable: string[] = []
  const skipped: PaymentBatchPlan['skipped'] = []
  let totalAmountCents = 0
  for (const row of rows) {
    let taxAmountCents: number | null = null
    let paidAmountCents: number | null = null
    try {
      taxAmountCents = toCents(row.taxAmount, '应纳税额')
      paidAmountCents = toCents(row.paidAmount, '已缴税额')
    } catch {
      skipped.push({
        taskId: row.id,
        taxType: row.taxType,
        period: row.period,
        code: 'FILING_PAYMENT_AMOUNT_INVALID',
        message: '申报任务金额格式无效，无法自动缴款',
      })
      continue
    }
    const script = scriptOf(row.taxType)
    const readiness = evaluatePaymentReadiness({
      status: row.status,
      calibrated: script.calibrated,
      steps: script.steps,
      taxAmountCents,
      paidAmountCents,
      expectedAmountCents: taxAmountCents,
      uncertainPriorRun: isUncertainPaymentRun(row.receiptPayload),
      priorSuccessfulRun: hasSuccessfulPaymentRun(row.receiptPayload),
    })
    if (readiness.ok) {
      runnable.push(row.id)
      totalAmountCents += taxAmountCents
    } else {
      skipped.push({
        taskId: row.id,
        taxType: row.taxType,
        period: row.period,
        code: readiness.code,
        message: readiness.message,
      })
    }
  }
  return {
    runnable,
    skipped,
    totalAmountCents,
    totalAmount: fromCents(totalAmountCents),
  }
}

/** 多任务批量自动缴款:要求确认合计金额;逐任务执行,任一失败立即停止后续 */
export async function runFilingPaymentBatch(input: {
  clientId?: string | undefined
  period?: string | undefined
  confirm: boolean
  expectedTotalTaxAmount: string | number | null | undefined
  userId?: string | null | undefined
  ownerUserId?: string | null | undefined
}): Promise<PaymentBatchRunResult> {
  if (!input.confirm) {
    throw new AppError(
      '批量自动缴款前必须先向用户复述本批全部待缴任务(税种、所属期间、每笔金额)与合计金额并取得明确确认(confirm=true)',
      400,
      'FILING_PAYMENT_BATCH_CONFIRM_REQUIRED',
    )
  }
  const rawExpected = input.expectedTotalTaxAmount
  if (rawExpected === null || rawExpected === undefined || String(rawExpected).trim() === '') {
    throw new AppError(
      '批量自动缴款必须传 expectedTotalTaxAmount(与本批可缴任务应纳税额合计完全一致的确认金额)',
      400,
      'FILING_PAYMENT_BATCH_AMOUNT_REQUIRED',
    )
  }
  let expectedCents: number
  try {
    expectedCents = toCents(rawExpected, 'expectedTotalTaxAmount')
  } catch {
    throw new AppError(
      'expectedTotalTaxAmount 必须是两位以内小数的金额(元)',
      400,
      'FILING_PAYMENT_BATCH_AMOUNT_INVALID',
    )
  }

  const filters: SQL[] = [eq(finFilingTask.status, 'accepted')]
  if (input.clientId) filters.push(eq(finFilingTask.clientId, input.clientId))
  if (input.period) filters.push(eq(finFilingTask.period, input.period))
  if (input.ownerUserId) {
    filters.push(
      inArray(
        finFilingTask.clientId,
        db
          .select({ id: finClient.id })
          .from(finClient)
          .where(and(eq(finClient.createdBy, input.ownerUserId), isNull(finClient.deletedAt))),
      ),
    )
  }
  const rows = await db
    .select()
    .from(finFilingTask)
    .where(and(...filters))
    .orderBy(asc(finFilingTask.dueDate), asc(finFilingTask.createdAt))
    .limit(100)

  const scripts = new Map<string, PaymentBatchScript>()
  for (const row of rows) {
    if (scripts.has(row.taxType)) continue
    const loaded = await loadPaymentOfficialScript(row.taxType)
    scripts.set(row.taxType, { calibrated: loaded.calibrated, steps: loaded.steps })
  }
  const plan = planPaymentBatch(
    rows.map((row) => ({
      id: row.id,
      taxType: row.taxType,
      period: row.period,
      status: row.status,
      taxAmount: row.taxAmount,
      paidAmount: row.paidAmount,
      receiptPayload: row.receiptPayload,
    })),
    (taxType) => scripts.get(taxType) ?? { calibrated: false, steps: [] },
  )
  if (plan.runnable.length === 0) {
    const reasons = plan.skipped
      .slice(0, 3)
      .map((item) => `${item.taxType} ${item.period}：${item.message}`)
      .join('；')
    throw new AppError(
      `本批没有可自动缴款的任务${reasons ? `（${reasons}）` : ''}`,
      409,
      'FILING_PAYMENT_BATCH_NOTHING_TO_PAY',
    )
  }
  if (expectedCents !== plan.totalAmountCents) {
    throw new AppError(
      `确认合计金额 ${fromCents(expectedCents)} 与本批可缴任务应纳税额合计 ${plan.totalAmount} 不一致，禁止批量缴款`,
      409,
      'FILING_PAYMENT_BATCH_AMOUNT_MISMATCH',
    )
  }

  const rowById = new Map(rows.map((row) => [row.id, row]))
  const results: PaymentBatchItemResult[] = []
  let stoppedAt: PaymentBatchRunResult['stoppedAt'] = null
  for (const taskId of plan.runnable) {
    const row = rowById.get(taskId)
    if (!row) continue
    try {
      const out = await runFilingTaskPaymentOfficial(taskId, {
        confirm: true,
        expectedTaxAmount: row.taxAmount ?? '',
        userId: input.userId ?? null,
      })
      results.push({
        taskId,
        ok: true,
        taxType: row.taxType,
        period: row.period,
        paidAmount: out.paidAmount,
        officialRef: out.officialRef,
        summary: out.summary,
        paymentVoucherId: out.paymentVoucher?.voucherId ?? null,
        paymentVoucherWarning: out.paymentVoucherWarning ?? null,
        taxCertificate: out.taxCertificate,
        certificateWarning: out.certificateWarning,
      })
    } catch (err) {
      const code = err instanceof AppError ? err.errorCode : 'FILING_PAYMENT_BATCH_ITEM_FAILED'
      const message = err instanceof Error ? err.message : '自动缴款失败'
      results.push({ taskId, ok: false, taxType: row.taxType, period: row.period, code, message })
      stoppedAt = { taskId, code, message }
      break
    }
  }
  const succeeded = results.filter((item) => item.ok).length
  return {
    ok: stoppedAt === null,
    total: rows.length,
    runnable: plan.runnable.length,
    attempted: results.length,
    succeeded,
    failed: results.length - succeeded,
    remaining: plan.runnable.length - results.length,
    totalAmount: plan.totalAmount,
    expectedTotalTaxAmount: fromCents(expectedCents),
    results,
    skipped: plan.skipped,
    stoppedAt,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
