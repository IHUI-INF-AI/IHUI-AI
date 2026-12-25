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

import { getClient } from './ledger-service.js'
import { listFilingTasks } from './tax-service.js'
import { generateReturn, getReturn } from './filing-return-service.js'
import { autoCheckBriefOf, type FinTaxAutoCheckBrief } from './filing-automation-service.js'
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

const inFlight = new Map<string, Promise<AiReturnGenerateResult>>()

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