// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 电子税务局完税凭证自动取回归档(申报受理并缴款完成后的凭证闭环)。
 *
 * 定位:缴款成功后,AI 在内置浏览器已登录的电子税务局页面上,按已校准的
 * 完税凭证下载脚本进入「税收完税证明/证明开具」页面,下载官方 PDF 并归档。
 * 安全边界:
 *   · 脚本键存 cert_<税种>,与申报脚本 tx_<税种>、缴款脚本 pay_<税种> 严格隔离;
 *   · 下载脚本只读:禁止缴款/扣款/作废/提交申报类按钮,也不含任何提交动作;
 *   · 必须含 name:"certificate" 的 fetchFile 步骤;
 *   · 只有已受理、税额>0 且已缴税额与应纳税额逐分相等的任务才允许自动取回;
 *   · 下载结果必须通过现有官方证据闸门(电子税务局 https 域名 + 非空 + %PDF- 文件头);
 *   · 原样落盘到私有存证目录,元数据写入申报任务 receiptPayload.taxCertificate;
 *   · 不生成、不重排、不改写官方 PDF;取回失败不触碰缴款与申报状态。
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'

import { and, asc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'

import { finClient, finFilingTask, finVoucher, finVoucherAttachment } from '@ihui/database'

import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'
import { privateUploadsDir } from '../../utils/upload-paths.js'
import { inspectOfficialEvidence } from '../official-channel/evidence-guard.js'
import {
  decodeDataUrl,
  isCommitStep,
  runSteps,
  StepError,
  validateSteps,
  type OfficialStep,
} from '../official-channel/step-runner.js'
import { resolveOfficialPreflightSteps } from '../official-channel/preflight-steps.js'
import { loadOfficialScript, saveOfficialScript } from '../social-insurance-official-job.js'
import {
  buildOfficialScanGuidance,
  normalizeTaxPageScan,
  openTaxSession,
  TAX_PAGE_SCAN_EXPRESSION,
  type OfficialReadinessResult,
} from './filing-official-service.js'
import {
  buildPaymentVars,
  type PaymentScriptValidation,
  type PaymentVarsRow,
} from './filing-payment-service.js'
import { taxPaymentSourceRef } from './tax-accrual-voucher.js'
import { addVoucherAttachment } from './voucher-attachment-service.js'
import { fromCents, toCents } from './money.js'

export type CertificateTask = typeof finFilingTask.$inferSelect

export interface TaxCertificateMeta {
  ok: true
  /** 相对 privateUploadsDir 的归档路径(tax-certificates/<期间>/<任务>.pdf) */
  path: string
  sha256: string
  sourceUrl: string
  bytes: number
  mime: string
  officialRef: string | null
  summary: string | null
  capturedAt: string
  by: string | null
  scriptKey: string
  scriptVersion: number
}

export interface PublicTaxCertificateMeta {
  ok: true
  taskId: string
  sha256: string
  sourceUrl: string
  bytes: number
  mime: string
  officialRef: string | null
  summary: string | null
  capturedAt: string
  by: string | null
  scriptKey: string
  scriptVersion: number
  downloadPath: string
}

export interface CertificateVoucherAttachmentResult {
  voucherId: string
  attachmentId: string
  fileId: string
  name: string
  url: string
  mimeType: string
  size: number
  sha256: string
  alreadyAttached: boolean
}

export interface CertificateBatchRow {
  id: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
  paidAmount: string | null
  receiptPayload: Record<string, unknown> | null
}

export interface CertificateBatchScript {
  calibrated: boolean
  steps: readonly OfficialStep[]
}

export interface CertificateBatchPlan {
  total: number
  runnable: string[]
  skipped: Array<{
    taskId: string
    taxType: string
    period: string
    code: string
    message: string
  }>
}

export interface CertificateBatchItemResult {
  taskId: string
  ok: boolean
  taxType?: string
  period?: string
  officialRef?: string | null
  summary?: string | null
  certificate?: PublicTaxCertificateMeta | null
  voucherAttachment?: CertificateVoucherAttachmentResult | null
  attachmentWarning?: string | null
  code?: string
  message?: string
}

export interface CertificateBatchRunResult {
  ok: boolean
  total: number
  runnable: number
  attempted: number
  succeeded: number
  failed: number
  results: CertificateBatchItemResult[]
  skipped: CertificateBatchPlan['skipped']
}

const CERTIFICATE_FORBIDDEN_ACTION_RE = /缴款|扣款|作废|提交申报|申报提交/

/** 完税凭证下载脚本键沿用现有官方脚本表:cert_VAT / cert_CIT / cert_IIT …(长度 ≤20) */
export function certificateScriptKey(taxType: string): string {
  const clean = String(taxType || 'OTHER')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
  return `cert_${clean || 'OTHER'}`.slice(0, 20)
}

function fail(code: string, message: string): OfficialReadinessResult {
  return { ok: false, code, message }
}

/** 供完税凭证下载脚本引用的变量(复用缴款变量并补充凭证类型) */
export function buildCertificateVars(task: PaymentVarsRow): Record<string, string> {
  return {
    ...buildPaymentVars(task),
    certificateType: '税收完税证明',
  }
}

/**
 * 校验完税凭证步骤脚本(纯函数):
 * - 只允许查询、开具、下载动作,禁止缴款/扣款/作废/提交申报类按钮;
 * - 脚本只读,不允许任何提交动作(导航按钮含提交/保存字样须显式 commit:false);
 * - 必须包含命名 name:"certificate" 的 fetchFile 下载步骤。
 */
export function validateCertificateScriptSteps(steps: unknown): PaymentScriptValidation {
  const valid = validateSteps(steps)
  if (!valid.ok) {
    return {
      ok: false,
      code: 'FILING_CERTIFICATE_SCRIPT_INVALID',
      reason: `官方完税凭证下载步骤脚本无效：${valid.reason}`,
    }
  }
  const list = steps as OfficialStep[]
  for (const [index, step] of list.entries()) {
    const texts =
      step.type === 'clickText'
        ? [String(step.text ?? '')]
        : step.type === 'clickAnyText'
          ? (step.texts ?? []).map((text) => String(text))
          : []
    const hit = texts.find((text) => CERTIFICATE_FORBIDDEN_ACTION_RE.test(text))
    if (hit) {
      return {
        ok: false,
        code: 'FILING_CERTIFICATE_SCRIPT_FORBIDDEN_ACTION',
        reason: `第 ${index + 1} 步按钮「${hit}」属于缴款/扣款/作废/提交申报类动作，完税凭证下载脚本不允许执行，只允许查询与下载官方完税证明`,
      }
    }
  }
  for (const [index, step] of list.entries()) {
    if (isCommitStep(step)) {
      return {
        ok: false,
        code: 'FILING_CERTIFICATE_SCRIPT_COMMIT_NOT_ALLOWED',
        reason: `第 ${index + 1} 步被判定为提交/保存/缴款类动作；完税凭证下载只读，不允许提交动作(导航按钮如确需点击请显式写 commit:false)`,
      }
    }
  }
  const fetchStep = list.find((step) => step.type === 'fetchFile' && step.name === 'certificate')
  if (!fetchStep) {
    return {
      ok: false,
      code: 'FILING_CERTIFICATE_FETCH_STEP_MISSING',
      reason: '完税凭证下载脚本缺少命名 name:"certificate" 的 fetchFile 下载步骤',
    }
  }
  return { ok: true, steps: list }
}

/** 纯门槛判定:任务已受理、应纳税额>0 且已缴税额与应纳税额逐分相等、脚本已校准且合规 */
export function evaluateCertificateReadiness(input: {
  status: string
  calibrated: boolean
  steps: readonly OfficialStep[]
  taxAmountCents: number
  paidAmountCents: number
}): OfficialReadinessResult {
  if (input.status !== 'accepted') {
    return fail('FILING_CERTIFICATE_TASK_NOT_READY', '只有已受理的申报任务才能下载完税凭证')
  }
  if (input.taxAmountCents <= 0) {
    return fail(
      'FILING_CERTIFICATE_NOT_PAID',
      '应纳税额为 0 的任务没有实际缴款，无法下载税收完税证明',
    )
  }
  if (input.paidAmountCents <= 0) {
    return fail(
      'FILING_CERTIFICATE_NOT_PAID',
      '该申报任务尚未登记已缴税额，请先完成缴款并回写后再下载完税凭证',
    )
  }
  if (input.paidAmountCents < input.taxAmountCents) {
    return fail(
      'FILING_CERTIFICATE_PARTIAL_PAID',
      `当前已缴 ${fromCents(input.paidAmountCents)} 小于应纳税额 ${fromCents(input.taxAmountCents)}，部分缴款暂不能自动下载完税证明`,
    )
  }
  if (input.paidAmountCents !== input.taxAmountCents) {
    return fail(
      'FILING_CERTIFICATE_PAID_MISMATCH',
      `已缴税额 ${fromCents(input.paidAmountCents)} 与应纳税额 ${fromCents(input.taxAmountCents)} 不一致(可能含滞纳金或重复缴款)，请人工核对后再下载完税证明`,
    )
  }
  if (!input.calibrated) {
    return fail(
      'FILING_CERTIFICATE_SCRIPT_NOT_CALIBRATED',
      '该税种完税凭证下载脚本尚未在电子税务局真实页面校准',
    )
  }
  const checked = validateCertificateScriptSteps(input.steps)
  if (!checked.ok) return fail(checked.code, checked.reason)
  return { ok: true }
}

/**
 * 批量完税凭证补取选单(纯函数):
 * - 已归档凭证的任务跳过,避免重复取回;
 * - 其余逐条复用 evaluateCertificateReadiness 同一套门槛;
 * - 不可取项带任务号/税种/期间/原因跳过,只把可执行任务按原顺序返回。
 */
export function planCertificateBatch(
  rows: readonly CertificateBatchRow[],
  scriptOf: (taxType: string) => CertificateBatchScript,
): CertificateBatchPlan {
  const runnable: string[] = []
  const skipped: CertificateBatchPlan['skipped'] = []
  const skip = (row: CertificateBatchRow, code: string, message: string) => {
    skipped.push({ taskId: row.id, taxType: row.taxType, period: row.period, code, message })
  }
  for (const row of rows) {
    if (readTaxCertificateMeta(row.receiptPayload)) {
      skip(row, 'FILING_CERTIFICATE_ALREADY_ARCHIVED', '该任务已归档完税凭证，无需重复取回')
      continue
    }
    let taxAmountCents: number
    let paidAmountCents: number
    try {
      taxAmountCents = toCents(row.taxAmount, '应纳税额')
      paidAmountCents = toCents(row.paidAmount, '已缴税额')
    } catch {
      skip(row, 'FILING_CERTIFICATE_AMOUNT_INVALID', '任务金额格式异常，无法自动下载完税凭证')
      continue
    }
    const script = scriptOf(row.taxType)
    const ready = evaluateCertificateReadiness({
      status: row.status,
      calibrated: script.calibrated,
      steps: script.steps,
      taxAmountCents,
      paidAmountCents,
    })
    if (!ready.ok) {
      skip(row, ready.code, ready.message)
      continue
    }
    runnable.push(row.id)
  }
  return { total: rows.length, runnable, skipped }
}

/** 归档相对路径(相对 privateUploadsDir),期间与任务号做字符白名单清洗 */
export function certificateArchiveRelPath(period: string, taskId: string): string {
  const safePeriod =
    String(period || 'unknown')
      .replace(/[^0-9A-Za-z_-]/g, '_')
      .slice(0, 32) || 'unknown'
  const safeTask =
    String(taskId || 'unknown')
      .replace(/[^0-9A-Za-z_-]/g, '_')
      .slice(0, 64) || 'unknown'
  return `tax-certificates/${safePeriod}/${safeTask}.pdf`
}

/** 归档绝对路径(始终位于传入的私有上传根目录内) */
export function certificateArchivePath(root: string, period: string, taskId: string): string {
  return resolve(root, ...certificateArchiveRelPath(period, taskId).split('/'))
}

export function isPathInsideDir(root: string, target: string): boolean {
  const rootAbs = resolve(root)
  const targetAbs = resolve(target)
  return targetAbs !== rootAbs && targetAbs.startsWith(rootAbs + sep)
}

/** 从 receiptPayload 读取已归档完税凭证元数据;缺失或结构不完整返回 null */
export function readTaxCertificateMeta(
  payload: Record<string, unknown> | null | undefined,
): TaxCertificateMeta | null {
  const raw = payload && typeof payload === 'object' ? payload['taxCertificate'] : null
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  if (record['ok'] !== true) return null
  const path = typeof record['path'] === 'string' ? record['path'] : ''
  const sha256 = typeof record['sha256'] === 'string' ? record['sha256'].toLowerCase() : ''
  const sourceUrl = typeof record['sourceUrl'] === 'string' ? record['sourceUrl'] : ''
  if (!path || !/^[0-9a-f]{64}$/.test(sha256) || !sourceUrl) return null
  return {
    ok: true,
    path,
    sha256,
    sourceUrl,
    bytes:
      typeof record['bytes'] === 'number' && Number.isFinite(record['bytes']) ? record['bytes'] : 0,
    mime: typeof record['mime'] === 'string' && record['mime'] ? record['mime'] : 'application/pdf',
    officialRef:
      typeof record['officialRef'] === 'string' && record['officialRef']
        ? record['officialRef']
        : null,
    summary: typeof record['summary'] === 'string' && record['summary'] ? record['summary'] : null,
    capturedAt: typeof record['capturedAt'] === 'string' ? record['capturedAt'] : '',
    by: typeof record['by'] === 'string' ? record['by'] : null,
    scriptKey: typeof record['scriptKey'] === 'string' ? record['scriptKey'] : '',
    scriptVersion:
      typeof record['scriptVersion'] === 'number' && Number.isFinite(record['scriptVersion'])
        ? record['scriptVersion']
        : 0,
  }
}

export function publicCertificateMeta(
  taskId: string,
  meta: TaxCertificateMeta,
): PublicTaxCertificateMeta {
  return {
    ok: true,
    taskId,
    sha256: meta.sha256,
    sourceUrl: meta.sourceUrl,
    bytes: meta.bytes,
    mime: meta.mime,
    officialRef: meta.officialRef,
    summary: meta.summary,
    capturedAt: meta.capturedAt,
    by: meta.by,
    scriptKey: meta.scriptKey,
    scriptVersion: meta.scriptVersion,
    downloadPath: `/api/fin-accounting/filing-tasks/${taskId}/certificate-official/file`,
  }
}

/** 挂到缴税凭证附件时使用的稳定文件标识(同一任务同一份完税凭证,长度 ≤64) */
export function certificateVoucherFileId(taskId: string): string {
  return `tax-certificate:${taskId}`.slice(0, 64)
}

/** 构造凭证附件输入(纯函数):只引用鉴权下载地址,不复制官方 PDF */
export function buildCertificateVoucherAttachment(
  task: Pick<CertificateTask, 'id' | 'taxType' | 'period'>,
  meta: Pick<TaxCertificateMeta, 'mime' | 'bytes' | 'sha256'>,
) {
  return {
    fileId: certificateVoucherFileId(task.id),
    name: `完税凭证-${task.taxType}-${task.period}.pdf`,
    url: `/api/fin-accounting/filing-tasks/${task.id}/certificate-official/file`,
    mimeType: meta.mime,
    size: meta.bytes,
    sha256: meta.sha256,
  }
}

async function attachCertificateToPaymentVoucher(
  task: CertificateTask,
  meta: TaxCertificateMeta,
  userId?: string | null,
): Promise<{ attachment: CertificateVoucherAttachmentResult | null; warning: string | null }> {
  const [voucher] = await db
    .select({ id: finVoucher.id })
    .from(finVoucher)
    .where(
      and(eq(finVoucher.sourceRef, taxPaymentSourceRef(task.id)), isNull(finVoucher.deletedAt)),
    )
    .limit(1)
  if (!voucher) return { attachment: null, warning: null }
  const input = buildCertificateVoucherAttachment(task, meta)
  try {
    const [existing] = await db
      .select({ id: finVoucherAttachment.id })
      .from(finVoucherAttachment)
      .where(
        and(
          eq(finVoucherAttachment.voucherId, voucher.id),
          eq(finVoucherAttachment.fileId, input.fileId),
          isNull(finVoucherAttachment.deletedAt),
        ),
      )
      .limit(1)
    if (existing) {
      return {
        attachment: {
          voucherId: voucher.id,
          attachmentId: existing.id,
          ...input,
          alreadyAttached: true,
        },
        warning: null,
      }
    }
    const added = await addVoucherAttachment(voucher.id, input, userId ?? null)
    return {
      attachment: {
        voucherId: voucher.id,
        attachmentId: added.attachment.id,
        ...input,
        alreadyAttached: false,
      },
      warning: null,
    }
  } catch (err) {
    return {
      attachment: null,
      warning: err instanceof Error ? err.message : '完税凭证附加到缴税凭证失败',
    }
  }
}

/**
 * 对已归档完税凭证的任务，补挂到其缴税凭证附件(幂等)。
 * 供缴税凭证生成/复用时反向调用，覆盖「先归档凭证、后生成缴税凭证」的补制场景。
 */
export async function attachArchivedCertificateToPaymentVoucher(
  taskId: string,
  userId?: string | null,
): Promise<{ attachment: CertificateVoucherAttachmentResult | null; warning: string | null }> {
  const task = await getTask(taskId)
  const meta = readTaxCertificateMeta(task.receiptPayload)
  if (!meta) return { attachment: null, warning: null }
  return attachCertificateToPaymentVoucher(task, meta, userId ?? null)
}

async function getTask(taskId: string): Promise<CertificateTask> {
  const [row] = await db.select().from(finFilingTask).where(eq(finFilingTask.id, taskId)).limit(1)
  if (!row) throw new AppError('申报任务不存在', 404, 'FIN_FILING_TASK_NOT_FOUND')
  return row
}

export async function loadCertificateOfficialScript(taxType: string) {
  const key = certificateScriptKey(taxType)
  const loaded = await loadOfficialScript(key)
  const steps = Array.isArray(loaded.steps) ? loaded.steps : []
  const calibrated = Boolean(loaded.calibrated) && steps.length > 0
  return {
    key,
    calibrated,
    version: loaded.version ?? 0,
    note: steps.length ? loaded.note : '该税种完税凭证页面尚未在电子税务局真实页面校准步骤',
    calibratedAt: loaded.calibratedAt ?? null,
    steps,
  }
}

export async function getFilingTaskCertificateScript(taskId: string) {
  const task = await getTask(taskId)
  const script = await loadCertificateOfficialScript(task.taxType)
  const archived = readTaxCertificateMeta(task.receiptPayload)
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
    availableVars: buildCertificateVars(task),
    archived: Boolean(archived),
    certificate: archived ? publicCertificateMeta(task.id, archived) : null,
  }
}

export async function saveFilingTaskCertificateOfficialScript(
  taskId: string,
  input: { steps: unknown; note?: string | null; operatorId?: string | null },
) {
  const task = await getTask(taskId)
  const checked = validateCertificateScriptSteps(input.steps)
  if (!checked.ok) throw new AppError(checked.reason, 400, checked.code)
  try {
    await saveOfficialScript({
      jobType: certificateScriptKey(task.taxType),
      steps: checked.steps,
      operatorId: input.operatorId ?? null,
      note:
        input.note?.trim() ||
        `电子税务局「${task.taxType} ${task.period}」完税凭证下载脚本(已在真实页面校准,只查询/下载官方证明,禁止缴款/作废/提交)`,
    })
  } catch (err) {
    throw new AppError(
      err instanceof Error ? err.message : '官方完税凭证步骤脚本校验失败',
      400,
      'FILING_CERTIFICATE_SCRIPT_INVALID',
    )
  }
  const saved = await loadCertificateOfficialScript(task.taxType)
  const archived = readTaxCertificateMeta(task.receiptPayload)
  return {
    taskId: task.id,
    taxType: task.taxType,
    period: task.period,
    scriptKey: saved.key,
    calibrated: saved.calibrated,
    version: saved.version,
    note: saved.note,
    steps: saved.steps,
    archived: Boolean(archived),
    certificate: archived ? publicCertificateMeta(task.id, archived) : null,
  }
}

/** 只读扫描当前电子税务局完税证明页面,供 AI 依据真实页面编写/校准下载脚本 */
export async function scanFilingTaskCertificatePage(taskId: string, userId?: string | null) {
  const task = await getTask(taskId)
  const script = await loadCertificateOfficialScript(task.taxType)
  const archived = readTaxCertificateMeta(task.receiptPayload)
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
      guidance: buildOfficialScanGuidance(scan, { mode: 'certificate' }),
      availableVars: buildCertificateVars(task),
      archived: Boolean(archived),
      certificate: archived ? publicCertificateMeta(task.id, archived) : null,
    }
  } catch (err) {
    if (err instanceof AppError) throw err
    throw new AppError(
      `电子税务局完税凭证页面扫描失败：${err instanceof Error ? err.message : '未知原因'}`,
      409,
      'FILING_CERTIFICATE_SCAN_FAILED',
    )
  } finally {
    session.close()
  }
}

async function captureOfficialCertificate(
  task: CertificateTask,
  steps: OfficialStep[],
  failureCode: string,
  userId?: string | null,
) {
  const session = await openTaxSession(userId)
  try {
    const result = await runSteps(session, steps, buildCertificateVars(task))
    const file = result.files['certificate']
    if (!file) {
      throw new AppError(
        '完税凭证脚本执行完成但页面没有返回名为 certificate 的官方 PDF 文件',
        409,
        'FILING_CERTIFICATE_FILE_MISSING',
      )
    }
    let bytes: Buffer
    try {
      bytes = decodeDataUrl(file.dataUrl).bytes
    } catch (err) {
      throw new AppError(
        `官方完税凭证文件解码失败：${err instanceof Error ? err.message : '未知原因'}`,
        409,
        'FILING_CERTIFICATE_EVIDENCE_INVALID',
      )
    }
    const inspection = inspectOfficialEvidence({
      sourceUrl: file.sourceUrl,
      buffer: bytes,
      channel: 'tax',
    })
    if (!inspection.ok) {
      throw new AppError(
        `完税凭证官方证据校验未通过：${inspection.reason ?? '不是电子税务局官方 PDF'}`,
        409,
        'FILING_CERTIFICATE_EVIDENCE_INVALID',
      )
    }
    return { result, file, bytes, inspection }
  } catch (err) {
    if (err instanceof StepError) {
      throw new AppError(
        `电子税务局完税凭证下载未通过(第 ${err.stepIndex + 1} 步)：${err.message}`,
        409,
        failureCode,
      )
    }
    if (err instanceof AppError) throw err
    throw new AppError(
      `电子税务局完税凭证下载失败：${err instanceof Error ? err.message : '未知原因'}`,
      409,
      failureCode,
    )
  } finally {
    session.close()
  }
}

/** 完税凭证预检:真实下载到内存并通过官方证据闸门,不落盘、不改申报任务数据;传候选步骤时不保存直接试跑 */
export async function preflightFilingTaskCertificate(
  taskId: string,
  userId?: string | null,
  candidateSteps?: unknown,
) {
  const task = await getTask(taskId)
  const script = await loadCertificateOfficialScript(task.taxType)
  const selection = resolveOfficialPreflightSteps(script.steps, candidateSteps)
  const readiness = evaluateCertificateReadiness({
    status: task.status,
    calibrated: selection.source === 'candidate' ? true : script.calibrated,
    steps: selection.steps,
    taxAmountCents: toCents(task.taxAmount, '应纳税额'),
    paidAmountCents: toCents(task.paidAmount, '已缴税额'),
  })
  if (!readiness.ok) throw new AppError(readiness.message, 409, readiness.code)
  const captured = await captureOfficialCertificate(
    task,
    selection.steps,
    'FILING_CERTIFICATE_PREFLIGHT_FAILED',
    userId,
  )
  const archived = readTaxCertificateMeta(task.receiptPayload)
  const officialRef =
    captured.result.captured['officialRef']?.trim() ||
    captured.result.captured['receiptNo']?.trim() ||
    null
  const summary = captured.result.captured['summary']?.trim() || null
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
    preview: {
      sourceUrl: captured.file.sourceUrl,
      sha256: captured.inspection.sha256,
      bytes: captured.inspection.bytes,
      contentType: captured.inspection.contentType,
      officialRef,
      summary,
    },
    note: '预检仅下载到内存校验电子税务局官方域名与 PDF 文件头，不落盘、不修改申报任务数据',
    archived: Boolean(archived),
    certificate: archived ? publicCertificateMeta(task.id, archived) : null,
    logLines: captured.result.log,
  }
}

/**
 * 自动取回并归档完税凭证:校验通过后原样写入私有存证目录,
 * 元数据写入申报任务 receiptPayload.taxCertificate;可重复执行刷新归档。
 */
export async function runFilingTaskCertificateOfficial(
  taskId: string,
  input: { userId?: string | null } = {},
) {
  const task = await getTask(taskId)
  const script = await loadCertificateOfficialScript(task.taxType)
  const readiness = evaluateCertificateReadiness({
    status: task.status,
    calibrated: script.calibrated,
    steps: script.steps,
    taxAmountCents: toCents(task.taxAmount, '应纳税额'),
    paidAmountCents: toCents(task.paidAmount, '已缴税额'),
  })
  if (!readiness.ok) throw new AppError(readiness.message, 409, readiness.code)
  const captured = await captureOfficialCertificate(
    task,
    script.steps,
    'FILING_CERTIFICATE_RUN_FAILED',
    input.userId,
  )
  const now = new Date()
  const root = privateUploadsDir()
  const fullPath = certificateArchivePath(root, task.period, task.id)
  if (!isPathInsideDir(root, fullPath)) {
    throw new AppError('完税凭证归档路径不安全，已拒绝写入', 400, 'FILING_CERTIFICATE_PATH_INVALID')
  }
  await mkdir(dirname(fullPath), { recursive: true })
  await writeFile(fullPath, captured.bytes)
  const officialRef =
    captured.result.captured['officialRef']?.trim() ||
    captured.result.captured['receiptNo']?.trim() ||
    null
  const summary = captured.result.captured['summary']?.trim() || null
  const meta: TaxCertificateMeta = {
    ok: true,
    path: certificateArchiveRelPath(task.period, task.id),
    sha256: captured.inspection.sha256,
    sourceUrl: captured.file.sourceUrl,
    bytes: captured.inspection.bytes,
    mime: 'application/pdf',
    officialRef,
    summary,
    capturedAt: now.toISOString(),
    by: input.userId ?? null,
    scriptKey: script.key,
    scriptVersion: script.version,
  }
  const [updated] = await db
    .update(finFilingTask)
    .set({
      receiptPayload: { ...(task.receiptPayload ?? {}), taxCertificate: meta },
      updatedAt: now,
    })
    .where(eq(finFilingTask.id, task.id))
    .returning({
      id: finFilingTask.id,
      status: finFilingTask.status,
      paidAmount: finFilingTask.paidAmount,
      updatedAt: finFilingTask.updatedAt,
    })
  if (!updated) {
    throw new AppError(
      '完税凭证已下载并通过官方校验，但归档记录保存失败(申报任务可能已被删除)，请重新执行取回',
      500,
      'FILING_CERTIFICATE_TASK_UPDATE_FAILED',
    )
  }
  const linked = await attachCertificateToPaymentVoucher(task, meta, input.userId ?? null)
  return {
    ok: true,
    taskId: task.id,
    taxType: task.taxType,
    period: task.period,
    taskStatus: updated.status,
    paidAmount: updated.paidAmount,
    officialRef,
    summary,
    archived: true,
    certificate: publicCertificateMeta(task.id, meta),
    voucherAttachment: linked.attachment,
    attachmentWarning: linked.warning,
    task: updated,
    logLines: captured.result.log,
  }
}

/** 读取已归档完税凭证原件并复核 sha256(供鉴权后的下载接口返回) */
export async function readFilingTaskCertificateFile(taskId: string) {
  const task = await getTask(taskId)
  const meta = readTaxCertificateMeta(task.receiptPayload)
  if (!meta) {
    throw new AppError(
      '该申报任务还没有归档完税凭证，请先执行自动取回',
      404,
      'FILING_CERTIFICATE_NOT_FOUND',
    )
  }
  const root = resolve(privateUploadsDir())
  const fullPath = resolve(root, ...meta.path.replace(/\\/g, '/').split('/'))
  if (!isPathInsideDir(root, fullPath)) {
    throw new AppError('完税凭证归档路径不安全，已拒绝读取', 409, 'FILING_CERTIFICATE_PATH_INVALID')
  }
  let bytes: Buffer
  try {
    bytes = await readFile(fullPath)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new AppError(
        '归档的完税凭证文件已丢失，请重新执行自动取回',
        404,
        'FILING_CERTIFICATE_NOT_FOUND',
      )
    }
    throw err
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (sha256 !== meta.sha256) {
    throw new AppError(
      '归档完税凭证指纹与登记不一致，文件可能被篡改，已拒绝返回',
      409,
      'FILING_CERTIFICATE_HASH_MISMATCH',
    )
  }
  return {
    bytes,
    filename: `完税凭证-${task.taxType}-${task.period}.pdf`,
    mime: 'application/pdf',
    sha256,
    sourceUrl: meta.sourceUrl,
    officialRef: meta.officialRef,
  }
}

/**
 * 多任务/多客户批量补取完税凭证:
 * - 只挑已受理、已缴税、尚未归档且脚本已校准的任务(单批最多 50 条);
 * - 逐任务复用单任务同一套门槛与官方证据校验;
 * - 取回是只读操作,单条失败不终止后续,失败项可重试;已成功项照常归档。
 */
export async function runFilingCertificateBatch(input: {
  clientId?: string | undefined
  period?: string | undefined
  userId?: string | null | undefined
  ownerUserId?: string | null | undefined
}): Promise<CertificateBatchRunResult> {
  const filters: SQL[] = [
    eq(finFilingTask.status, 'accepted'),
    sql`coalesce(${finFilingTask.taxAmount}, 0) > 0`,
    sql`coalesce(${finFilingTask.paidAmount}, 0) > 0`,
    sql`coalesce(${finFilingTask.receiptPayload}->'taxCertificate'->>'ok', '') <> 'true'`,
  ]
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
    .limit(50)

  const scripts = new Map<string, CertificateBatchScript>()
  for (const row of rows) {
    if (scripts.has(row.taxType)) continue
    const loaded = await loadCertificateOfficialScript(row.taxType)
    scripts.set(row.taxType, { calibrated: loaded.calibrated, steps: loaded.steps })
  }
  const plan = planCertificateBatch(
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
      `本批没有可自动取回完税凭证的任务${reasons ? `（${reasons}）` : ''}`,
      409,
      'FILING_CERTIFICATE_BATCH_NOTHING_TO_FETCH',
    )
  }

  const rowById = new Map(rows.map((row) => [row.id, row]))
  const results: CertificateBatchItemResult[] = []
  for (const taskId of plan.runnable) {
    const row = rowById.get(taskId)
    if (!row) continue
    try {
      const out = await runFilingTaskCertificateOfficial(taskId, {
        userId: input.userId ?? null,
      })
      results.push({
        taskId,
        ok: true,
        taxType: row.taxType,
        period: row.period,
        officialRef: out.officialRef,
        summary: out.summary,
        certificate: out.certificate,
        voucherAttachment: out.voucherAttachment,
        attachmentWarning: out.attachmentWarning,
      })
    } catch (err) {
      const code = err instanceof AppError ? err.errorCode : 'FILING_CERTIFICATE_BATCH_ITEM_FAILED'
      const message = err instanceof Error ? err.message : '完税凭证自动取回失败'
      results.push({
        taskId,
        ok: false,
        taxType: row.taxType,
        period: row.period,
        code,
        message,
      })
    }
  }
  const succeeded = results.filter((item) => item.ok).length
  return {
    ok: results.every((item) => item.ok),
    total: rows.length,
    runnable: plan.runnable.length,
    attempted: results.length,
    succeeded,
    failed: results.length - succeeded,
    results,
    skipped: plan.skipped,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
