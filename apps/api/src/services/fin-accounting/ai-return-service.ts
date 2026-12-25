// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​​‌‌‌​‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍​‌‌​‌​‌​‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍‌​​‌‌‌‌‌‍‌​‌​​​‌‍‌​‌​​‌‌​‍‌‌​​​​‌‍‌​​‌​​​‌‍‌​‌‌‌​​​‍‌‌​‌‌​‌‍‌​‌‌‌‌‌‌‍‌​⁠

/**
 * AI 财税工作流 · 本期申报表一键生成草稿。
 *
 * 只做「把已有申报任务推进到草稿申报表」这一段：
 *   · 任务范围只取逾期未办 + 最近一个未来截止日的那一组，后续周期不提前生成；
 *   · 复用 filing-return-service 的 generateReturn（自动取数、自动复核、一表型一 version）；
 *   · 已有草稿直接复用，不重复升版；单个税种失败不影响其他税种，失败原因逐条返回；
 *   · 只生成草稿，不提交申报、不缴款。
 */

import { and, eq, inArray } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finFilingReturn, finFilingTask } from '@ihui/database'
import { getClient } from './ledger-service.js'
import { listFilingTasks } from './tax-service.js'
import {
  generateReturn,
  getReturn,
  reviewReturn,
  runReturnAutoCheck,
  submitReturn,
} from './filing-return-service.js'
import type { AutoCheckFinding } from './filing-return-auto-check.js'
import { autoCheckBriefOf, type FinTaxAutoCheckBrief } from './filing-automation-service.js'
import {
  assertReconcilePassed,
  readReconcile,
  type ReconcileResult,
} from './filing-reconcile-service.js'
import {
  evaluateFilingOfficialReadiness,
  isReturnAutoCheckOkForCurrentTask,
  isUncertainOfficialRun,
  loadFilingOfficialScript,
} from './filing-official-service.js'
import { selectActionableFilingTasks } from './ai-workflow-service.js'
import { taxTypeLabel } from './filing-prep-guide.js'
import { ymd } from '../../utils/ymd.js'
import { AppError } from '../../errors/AppError.js'

export interface AiReturnResultItem {
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  returnId: string
  formCode: string
  formName: string
  version: number
  status: string
  autoCheck?: FinTaxAutoCheckBrief | null
}

export interface AiReturnFailureItem {
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  errorCode?: string
  message: string
}

export interface AiReturnGenerateResult {
  today: string
  dueDate: string | null
  scanned: number
  generated: AiReturnResultItem[]
  reused: AiReturnResultItem[]
  failed: AiReturnFailureItem[]
  laterCount: number
}

export interface AiReturnReviewItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formCode: string
  formName: string
  version: number
  status: string
  ok: boolean
  errorCount: number
  warningCount: number
  manualFilled: number
  manualTotal: number
  findings: AutoCheckFinding[]
  note?: string
}

export interface AiReturnReviewResult {
  today: string
  dueDate: string | null
  scanned: number
  passed: number
  warned: number
  failed: number
  items: AiReturnReviewItem[]
}

const inFlight = new Map<string, Promise<AiReturnGenerateResult>>()
const reviewInFlight = new Map<string, Promise<AiReturnReviewResult>>()
const submitReviewInFlight = new Map<string, Promise<AiReturnSubmitResult>>()
const approveInFlight = new Map<string, Promise<AiReturnApproveResult>>()

export interface AiReturnSubmitFailureItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formName: string
  version: number
  errorCode?: string
  message: string
}

export interface AiReturnSubmitResult {
  today: string
  dueDate: string | null
  scanned: number
  submitted: AiReturnResultItem[]
  failed: AiReturnSubmitFailureItem[]
}

export interface AiReturnApproveResult {
  today: string
  scanned: number
  approved: AiReturnResultItem[]
  failed: AiReturnSubmitFailureItem[]
}

export interface AiPrefillReturnItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formCode: string
  formName: string
  taxAmount: string | null
  status: string
  reconcileOk: boolean
  reconcile: ReconcileResult | null
}

export interface AiPrefillPendingResult {
  total: number
  pendingCount: number
  items: AiPrefillReturnItem[]
}

/**
 * 列出本期已提交复核的申报表及税局预填数比对状态，供 AI 流程页引导补做预填比对。
 * 只读，不修改申报表；真正写入仍走既有 /filing/returns/:id/prefill-compare。
 */
export async function listSubmittedForPrefill(clientId: string): Promise<AiPrefillPendingResult> {
  await getClient(clientId)
  const rows = await db
    .select()
    .from(finFilingReturn)
    .where(and(eq(finFilingReturn.clientId, clientId), eq(finFilingReturn.status, 'submitted')))
  const sorted = [...rows].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.taxType.localeCompare(b.taxType) ||
      a.formCode.localeCompare(b.formCode),
  )
  const items: AiPrefillReturnItem[] = sorted.map((row) => {
    const reconcile = readReconcile(row.payload)
    return {
      returnId: row.id,
      taskId: row.taskId,
      taxType: row.taxType,
      taxTypeName: taxTypeLabel(row.taxType),
      period: row.period,
      formCode: row.formCode,
      formName: row.formName,
      taxAmount: row.taxAmount ?? null,
      status: row.status,
      reconcileOk: reconcile?.ok === true,
      reconcile,
    }
  })
  return {
    total: items.length,
    pendingCount: items.filter((item) => !item.reconcileOk).length,
    items,
  }
}

export interface AiOfficialReturnItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formCode: string
  formName: string
  taxAmount: string | null
  status: string
  ready: boolean
  code?: string
  message?: string
}

export interface AiOfficialPendingResult {
  total: number
  readyCount: number
  blockedCount: number
  items: AiOfficialReturnItem[]
}

/**
 * 列出复核通过、等待正式报送的申报表及就绪状态，供 AI 流程页在用户明确确认后调用既有正式报送接口。
 * 只读，不修改任何申报表；正式报送仍走既有 /filing/returns/official/batch-run（必须 confirm=true）。
 */
export async function listApprovedForOfficial(
  clientId: string,
): Promise<AiOfficialPendingResult> {
  await getClient(clientId)
  const rows = await db
    .select()
    .from(finFilingReturn)
    .where(and(eq(finFilingReturn.clientId, clientId), eq(finFilingReturn.status, 'approved')))
  const sorted = [...rows].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.taxType.localeCompare(b.taxType) ||
      a.formCode.localeCompare(b.formCode),
  )
  const taskIds = [...new Set(sorted.map((row) => row.taskId))]
  const taskRows = taskIds.length
    ? await db
        .select({
          id: finFilingTask.id,
          taxableBase: finFilingTask.taxableBase,
          taxAmount: finFilingTask.taxAmount,
        })
        .from(finFilingTask)
        .where(inArray(finFilingTask.id, taskIds))
    : []
  const taskById = new Map(taskRows.map((task) => [task.id, task]))

  const items: AiOfficialReturnItem[] = []
  for (const row of sorted) {
    const task = taskById.get(row.taskId)
    const script = await loadFilingOfficialScript(row.taxType)
    const readiness = evaluateFilingOfficialReadiness({
      status: row.status,
      autoCheckOk: isReturnAutoCheckOkForCurrentTask(row, task),
      reconcileOk: readReconcile(row.payload)?.ok,
      calibrated: script.calibrated,
      steps: script.steps,
      uncertainPriorRun: isUncertainOfficialRun(row.payload),
    })
    items.push({
      returnId: row.id,
      taskId: row.taskId,
      taxType: row.taxType,
      taxTypeName: taxTypeLabel(row.taxType),
      period: row.period,
      formCode: row.formCode,
      formName: row.formName,
      taxAmount: row.taxAmount ?? null,
      status: row.status,
      ready: readiness.ok,
      ...(readiness.ok ? {} : { code: readiness.code, message: readiness.message }),
    })
  }
  const readyCount = items.filter((item) => item.ready).length
  return {
    total: items.length,
    readyCount,
    blockedCount: items.length - readyCount,
    items,
  }
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message
  return '生成失败，请稍后重试'
}

/**
 * 为客户的「本期」申报任务生成草稿申报表。
 * 归属校验由路由 finGuard 完成；这里只按 clientId 调用已有申报服务。
 */
export async function generateCurrentReturns(params: {
  clientId: string
  userId?: string | null | undefined
  today?: string | undefined
}): Promise<AiReturnGenerateResult> {
  const existing = inFlight.get(params.clientId)
  if (existing) return existing
  const run = runGenerateCurrentReturns(params).finally(() => {
    inFlight.delete(params.clientId)
  })
  inFlight.set(params.clientId, run)
  return run
}

async function runGenerateCurrentReturns(params: {
  clientId: string
  userId?: string | null | undefined
  today?: string | undefined
}): Promise<AiReturnGenerateResult> {
  const today = params.today ?? ymd(new Date())
  await getClient(params.clientId)
  const taskResult = await listFilingTasks({
    clientId: params.clientId,
    includeCompleted: false,
    limit: 200,
  })
  const filingWindow = selectActionableFilingTasks(taskResult.list, today)

  const generated: AiReturnResultItem[] = []
  const reused: AiReturnResultItem[] = []
  const failed: AiReturnFailureItem[] = []

  for (const task of filingWindow.tasks) {
    const base = {
      taskId: task.id,
      taxType: task.taxType,
      taxTypeName: taxTypeLabel(task.taxType),
      period: task.period,
    }

    if (task.status === 'drafted' && task.draftRef) {
      try {
        const row = await getReturn(task.draftRef)
        reused.push({
          ...base,
          returnId: row.id,
          formCode: row.formCode,
          formName: row.formName,
          version: row.version,
          status: row.status,
          autoCheck: autoCheckBriefOf(row.payload),
        })
        continue
      } catch {
        // draftRef 已失效（被删除/迁移）：继续走重新生成，避免把旧引用当成功。
      }
    }

    try {
      const saved = await generateReturn({ taskId: task.id, userId: params.userId ?? undefined })
      generated.push({
        ...base,
        returnId: saved.id,
        formCode: saved.formCode,
        formName: saved.formName,
        version: saved.version,
        status: saved.status,
        autoCheck: autoCheckBriefOf(saved.payload),
      })
    } catch (error) {
      failed.push({
        ...base,
        ...(error instanceof AppError ? { errorCode: error.errorCode } : {}),
        message: messageOf(error),
      })
    }
  }

  return {
    today,
    dueDate: filingWindow.dueDate,
    scanned: filingWindow.tasks.length,
    generated,
    reused,
    failed,
    laterCount: filingWindow.laterCount,
  }
}

/**
 * 对「本期」的草稿/被驳回申报表逐表重跑自动复核（只读检查并落痕，不改变状态机）。
 * 复用 filing-return-service.runReturnAutoCheck，不自行重算税额，也不自动提交。
 */
export async function reviewCurrentReturns(params: {
  clientId: string
  today?: string | undefined
}): Promise<AiReturnReviewResult> {
  const existing = reviewInFlight.get(params.clientId)
  if (existing) return existing
  const run = runReviewCurrentReturns(params).finally(() => {
    reviewInFlight.delete(params.clientId)
  })
  reviewInFlight.set(params.clientId, run)
  return run
}

async function runReviewCurrentReturns(params: {
  clientId: string
  today?: string | undefined
}): Promise<AiReturnReviewResult> {
  const today = params.today ?? ymd(new Date())
  await getClient(params.clientId)
  const taskResult = await listFilingTasks({
    clientId: params.clientId,
    includeCompleted: false,
    limit: 200,
  })
  const filingWindow = selectActionableFilingTasks(taskResult.list, today)
  const taskIds = filingWindow.tasks.map((t) => t.id)
  if (taskIds.length === 0) {
    return {
      today,
      dueDate: filingWindow.dueDate,
      scanned: 0,
      passed: 0,
      warned: 0,
      failed: 0,
      items: [],
    }
  }

  const rows = await db
    .select()
    .from(finFilingReturn)
    .where(
      and(
        eq(finFilingReturn.clientId, params.clientId),
        inArray(finFilingReturn.taskId, taskIds),
        inArray(finFilingReturn.status, ['draft', 'rejected']),
      ),
    )
  const sorted = [...rows].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.taxType.localeCompare(b.taxType) ||
      a.formCode.localeCompare(b.formCode),
  )

  const items: AiReturnReviewItem[] = []
  for (const row of sorted) {
    const base = {
      returnId: row.id,
      taskId: row.taskId,
      taxType: row.taxType,
      taxTypeName: taxTypeLabel(row.taxType),
      period: row.period,
      formCode: row.formCode,
      formName: row.formName,
      version: row.version,
      status: row.status,
    }
    try {
      const check = await runReturnAutoCheck(row.id)
      items.push({
        ...base,
        ok: check.ok,
        errorCount: check.errorCount,
        warningCount: check.warningCount,
        manualFilled: check.manualFilled,
        manualTotal: check.manualTotal,
        findings: check.findings,
      })
    } catch (error) {
      items.push({
        ...base,
        ok: false,
        errorCount: 1,
        warningCount: 0,
        manualFilled: 0,
        manualTotal: 0,
        findings: [],
        note: messageOf(error),
      })
    }
  }

  const passed = items.filter((i) => i.ok).length
  const warned = items.filter((i) => i.ok && i.warningCount > 0).length
  return {
    today,
    dueDate: filingWindow.dueDate,
    scanned: items.length,
    passed,
    warned,
    failed: items.length - passed,
    items,
  }
}

/**
 * 把「本期」复核后的草稿/被驳回申报表逐张提交复核（draft/rejected → submitted）。
 * 复用 submitReturn 自带自动复核门禁；不直接向税局报送，也不扣款。
 * 调用方（页面）必须在用户明确确认后才发起；每张表独立成败，失败不影响其他表。
 */
export async function submitCurrentReturnsForReview(params: {
  clientId: string
  userId?: string | null | undefined
  today?: string | undefined
}): Promise<AiReturnSubmitResult> {
  const existing = submitReviewInFlight.get(params.clientId)
  if (existing) return existing
  const run = runSubmitCurrentReturns(params).finally(() => {
    submitReviewInFlight.delete(params.clientId)
  })
  submitReviewInFlight.set(params.clientId, run)
  return run
}

async function runSubmitCurrentReturns(params: {
  clientId: string
  userId?: string | null | undefined
  today?: string | undefined
}): Promise<AiReturnSubmitResult> {
  const today = params.today ?? ymd(new Date())
  await getClient(params.clientId)
  const taskResult = await listFilingTasks({
    clientId: params.clientId,
    includeCompleted: false,
    limit: 200,
  })
  const filingWindow = selectActionableFilingTasks(taskResult.list, today)
  const taskIds = filingWindow.tasks.map((t) => t.id)
  if (taskIds.length === 0) {
    return {
      today,
      dueDate: filingWindow.dueDate,
      scanned: 0,
      submitted: [],
      failed: [],
    }
  }

  const rows = await db
    .select()
    .from(finFilingReturn)
    .where(
      and(
        eq(finFilingReturn.clientId, params.clientId),
        inArray(finFilingReturn.taskId, taskIds),
        inArray(finFilingReturn.status, ['draft', 'rejected']),
      ),
    )
  const sorted = [...rows].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.taxType.localeCompare(b.taxType) ||
      a.formCode.localeCompare(b.formCode),
  )

  const submitted: AiReturnResultItem[] = []
  const failed: AiReturnSubmitFailureItem[] = []
  for (const row of sorted) {
    const base = {
      returnId: row.id,
      taskId: row.taskId,
      taxType: row.taxType,
      taxTypeName: taxTypeLabel(row.taxType),
      period: row.period,
      formName: row.formName,
      version: row.version,
    }
    try {
      const saved = await submitReturn({
        id: row.id,
        userId: params.userId ?? undefined,
      })
      submitted.push({
        taskId: saved.taskId,
        taxType: saved.taxType,
        taxTypeName: taxTypeLabel(saved.taxType),
        period: saved.period,
        returnId: saved.id,
        formCode: saved.formCode,
        formName: saved.formName,
        version: saved.version,
        status: saved.status,
        autoCheck: autoCheckBriefOf(saved.payload),
      })
    } catch (error) {
      failed.push({
        ...base,
        ...(error instanceof AppError ? { errorCode: error.errorCode } : {}),
        message: messageOf(error),
      })
    }
  }

  return {
    today,
    dueDate: filingWindow.dueDate,
    scanned: sorted.length,
    submitted,
    failed,
  }
}

/**
 * 对已提交复核的申报表逐张复核通过（submitted → approved）。
 * 复用 reviewReturn 的自动复核门禁；不直接向税局报送，也不扣款。
 * 调用方（页面）必须在用户明确确认后才发起；每张表独立成败，失败不影响其他表。
 */
export async function approveSubmittedReturns(params: {
  clientId: string
  userId?: string | null | undefined
  today?: string | undefined
}): Promise<AiReturnApproveResult> {
  const existing = approveInFlight.get(params.clientId)
  if (existing) return existing
  const run = runApproveSubmittedReturns(params).finally(() => {
    approveInFlight.delete(params.clientId)
  })
  approveInFlight.set(params.clientId, run)
  return run
}

async function runApproveSubmittedReturns(params: {
  clientId: string
  userId?: string | null | undefined
  today?: string | undefined
}): Promise<AiReturnApproveResult> {
  const today = params.today ?? ymd(new Date())
  await getClient(params.clientId)
  const rows = await db
    .select()
    .from(finFilingReturn)
    .where(
      and(eq(finFilingReturn.clientId, params.clientId), eq(finFilingReturn.status, 'submitted')),
    )
  const sorted = [...rows].sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.taxType.localeCompare(b.taxType) ||
      a.formCode.localeCompare(b.formCode),
  )

  const approved: AiReturnResultItem[] = []
  const failed: AiReturnSubmitFailureItem[] = []
  for (const row of sorted) {
    const base = {
      returnId: row.id,
      taskId: row.taskId,
      taxType: row.taxType,
      taxTypeName: taxTypeLabel(row.taxType),
      period: row.period,
      formName: row.formName,
      version: row.version,
    }
    try {
      // 复核通过前必须先有通过的税局预填数比对；否则即使通过也无法通过正式报送硬闸门，
      // 会留下“已复核通过却永远不能报送”的死状态，所以在此直接拦住并逐表说明原因。
      assertReconcilePassed(row.payload)
      const saved = await reviewReturn({
        id: row.id,
        approve: true,
        userId: params.userId ?? undefined,
      })
      approved.push({
        taskId: saved.taskId,
        taxType: saved.taxType,
        taxTypeName: taxTypeLabel(saved.taxType),
        period: saved.period,
        returnId: saved.id,
        formCode: saved.formCode,
        formName: saved.formName,
        version: saved.version,
        status: saved.status,
        autoCheck: autoCheckBriefOf(saved.payload),
      })
    } catch (error) {
      failed.push({
        ...base,
        ...(error instanceof AppError ? { errorCode: error.errorCode } : {}),
        message: messageOf(error),
      })
    }
  }

  return {
    today,
    scanned: sorted.length,
    approved,
    failed,
  }
}
