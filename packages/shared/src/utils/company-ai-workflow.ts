// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 公司级 AI 流程总览（Web 与 RN 共用的纯数据整理层，2026-12-26）。
 * 仅负责识别现有接口形状、选出主客户与提取需要展示的字段，不碰任何视图或请求库。
 * 页面文案仍由两端各自本地化，避免把UI语言耦合进共享层。
 */

export interface CompanyFinanceClientLite {
  id: string
  name: string
  status?: string
}

export interface CompanyFinanceWorkflowView {
  period: string | null
  dueDate: string | null
  nextStepTitle: string | null
  headline: string | null
}

export interface CompanyHrOverviewView {
  expiredContracts: number
  expiringContracts: number
  probationDue: number
  hiringGap: number
}

export interface CompanyWorkflowTodoView {
  open: number
  blocker: number
  warn: number
  info: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function rowsFrom(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (isRecord(data)) {
    if (Array.isArray(data.rows)) return data.rows
    if (Array.isArray(data.list)) return data.list
    if (Array.isArray(data.items)) return data.items
  }
  return []
}

function positiveNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

/** 从客户列表响应里选出第一个未归档客户（财务流程的主客户）。 */
export function pickPrimaryFinanceClient(data: unknown): CompanyFinanceClientLite | null {
  for (const row of rowsFrom(data)) {
    if (!isRecord(row) || typeof row.id !== 'string') continue
    const status = typeof row.status === 'string' ? row.status : undefined
    if (status === 'archived') continue
    return {
      id: row.id,
      name: typeof row.name === 'string' && row.name.trim() ? row.name : row.id,
      status,
    }
  }
  return null
}

/** 把财务 AI 流程响应收敛成页面真正需要的字段，缺字段时安全回落。 */
export function financeWorkflowView(data: unknown): CompanyFinanceWorkflowView {
  if (!isRecord(data)) {
    return { period: null, dueDate: null, nextStepTitle: null, headline: null }
  }
  const steps = Array.isArray(data.steps) ? data.steps.filter(isRecord) : []
  const nextStepKey = typeof data.nextStepKey === 'string' ? data.nextStepKey : null
  const nextStep = steps.find((step) => step.key === nextStepKey)
  const metrics = isRecord(data.metrics) ? data.metrics : {}
  const headline = typeof data.headline === 'string' ? data.headline.trim() : ''
  return {
    period: typeof data.period === 'string' && data.period ? data.period : null,
    dueDate:
      typeof metrics.currentDueDate === 'string' && metrics.currentDueDate
        ? metrics.currentDueDate
        : null,
    nextStepTitle:
      typeof nextStep?.title === 'string' && nextStep.title ? nextStep.title : null,
    headline: headline || null,
  }
}

/** 把人事总览响应收敛成四类需要提醒的数量。 */
export function hrOverviewView(data: unknown): CompanyHrOverviewView {
  if (!isRecord(data)) {
    return { expiredContracts: 0, expiringContracts: 0, probationDue: 0, hiringGap: 0 }
  }
  const contracts = isRecord(data.contracts) ? data.contracts : {}
  const probationDue = isRecord(data.probationDue) ? data.probationDue : {}
  const recruitment = isRecord(data.recruitment) ? data.recruitment : {}
  const openings = isRecord(recruitment.openings) ? recruitment.openings : {}
  return {
    expiredContracts: positiveNumber(contracts.expired),
    expiringContracts: positiveNumber(contracts.expiring),
    probationDue: positiveNumber(probationDue.count),
    hiringGap: positiveNumber(openings.openGap),
  }
}

/** 把流程待办摘要收敛成四类数量，缺字段或异常值归零。 */
export function workflowTodoSummaryView(data: unknown): CompanyWorkflowTodoView {
  if (!isRecord(data)) return { open: 0, blocker: 0, warn: 0, info: 0 }
  return {
    open: positiveNumber(data.open),
    blocker: positiveNumber(data.blocker),
    warn: positiveNumber(data.warn),
    info: positiveNumber(data.info),
  }
}