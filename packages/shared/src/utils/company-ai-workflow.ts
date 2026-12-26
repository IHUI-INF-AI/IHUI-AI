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

export const FINANCE_WORKFLOW_TARGET_TABS = [
  'clients',
  'ledger',
  'vouchers',
  'docs',
  'reports',
  'taxprofile',
  'tax',
  'gap',
] as const

export type FinanceWorkflowTargetTab = (typeof FINANCE_WORKFLOW_TARGET_TABS)[number]

/** 只接收白名单里的财务页签，未知值一律当作没有目标页签，避免把脏参数带进地址。 */
export function financeWorkflowTargetTab(value: unknown): FinanceWorkflowTargetTab | null {
  if (typeof value !== 'string') return null
  return (FINANCE_WORKFLOW_TARGET_TABS as readonly string[]).includes(value)
    ? (value as FinanceWorkflowTargetTab)
    : null
}

export interface CompanyFinanceWorkflowView {
  clientId: string | null
  selectedLedgerId: string | null
  period: string | null
  dueDate: string | null
  nextStepKey: string | null
  nextStepTitle: string | null
  nextStepActionLabel: string | null
  nextStepTargetTab: FinanceWorkflowTargetTab | null
  headline: string | null
  currentStepNumber: number | null
  doneSteps: number
  totalSteps: number
  activeTaxCount: number
  overdueTaskCount: number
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
    return {
      clientId: null,
      selectedLedgerId: null,
      period: null,
      dueDate: null,
      nextStepKey: null,
      nextStepTitle: null,
      nextStepActionLabel: null,
      nextStepTargetTab: null,
      headline: null,
      currentStepNumber: null,
      doneSteps: 0,
      totalSteps: 0,
      activeTaxCount: 0,
      overdueTaskCount: 0,
    }
  }
  const steps = Array.isArray(data.steps) ? data.steps.filter(isRecord) : []
  const nextStepKey =
    typeof data.nextStepKey === 'string' && data.nextStepKey.trim() ? data.nextStepKey.trim() : null
  const nextStepIndex = nextStepKey ? steps.findIndex((step) => step.key === nextStepKey) : -1
  const nextStep = nextStepIndex >= 0 ? steps[nextStepIndex] : undefined
  const metrics = isRecord(data.metrics) ? data.metrics : {}
  const headline = typeof data.headline === 'string' ? data.headline.trim() : ''
  const nextStepActionLabel =
    typeof nextStep?.actionLabel === 'string' && nextStep.actionLabel.trim()
      ? nextStep.actionLabel.trim()
      : null
  return {
    clientId: typeof data.clientId === 'string' && data.clientId ? data.clientId : null,
    selectedLedgerId:
      typeof data.selectedLedgerId === 'string' && data.selectedLedgerId
        ? data.selectedLedgerId
        : null,
    period: typeof data.period === 'string' && data.period ? data.period : null,
    dueDate:
      typeof metrics.currentDueDate === 'string' && metrics.currentDueDate
        ? metrics.currentDueDate
        : null,
    nextStepKey,
    nextStepTitle: typeof nextStep?.title === 'string' && nextStep.title ? nextStep.title : null,
    nextStepActionLabel,
    nextStepTargetTab: financeWorkflowTargetTab(nextStep?.targetTab),
    headline: headline || null,
    currentStepNumber: nextStepIndex >= 0 ? nextStepIndex + 1 : null,
    doneSteps: steps.filter((step) => step.status === 'done').length,
    totalSteps: steps.length,
    activeTaxCount: positiveNumber(metrics.activeTaxCount),
    overdueTaskCount: positiveNumber(metrics.overdueTaskCount),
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

export type CompanyFlowPriority =
  | { kind: 'todo-blocker'; count: number }
  | { kind: 'finance-overdue'; count: number }
  | { kind: 'hr-alerts'; count: number }
  | { kind: 'finance-setup' }
  | { kind: 'finance-next'; step: string }
  | { kind: 'todo-open'; count: number }
  | { kind: 'none' }

export interface CompanyFinanceDueStatus {
  days: number
  overdue: boolean
}

/**
 * 计算财务截止日与今天相差的天数（按本地日历日，不受具体时分秒影响）。
 * 日期格式不是 YYYY-MM-DD 时返回 null，由调用方回退成只显示日期。
 */
export function financeDueStatus(
  dueDate: string | null | undefined,
  now: Date = new Date(),
): CompanyFinanceDueStatus | null {
  if (!dueDate) return null
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate)
  if (!matched) return null
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const dueUtc = Date.UTC(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3]))
  const days = Math.round((dueUtc - todayUtc) / 86400000)
  return { days, overdue: days < 0 }
}

function hrAlertsOf(hr: CompanyHrOverviewView | null): number {
  if (!hr) return 0
  return hr.expiredContracts + hr.expiringContracts + hr.probationDue + hr.hiringGap
}

/**
 * 按紧要程度选出首页「今天先办」的唯一建议，Web 与 RN 共用同一优先级。
 * 阻断待办 > 逾期申报 > 人事提醒 > 先建公司财务档案 > 财务当前步骤 > 普通流程待办 > 无紧急事项。
 * 新用户还没有财务客户时不能报“没有紧急事项”，必须先把建档设为今天先办。
 */
export function companyFlowPriority(input: {
  finance: CompanyFinanceWorkflowView | null
  hr: CompanyHrOverviewView | null
  todos: CompanyWorkflowTodoView | null
  isAdmin: boolean
  hasFinanceClient: boolean
}): CompanyFlowPriority {
  const { finance, hr, todos, isAdmin, hasFinanceClient } = input
  if (isAdmin && todos && todos.blocker > 0) {
    return { kind: 'todo-blocker', count: todos.blocker }
  }
  if (finance && finance.overdueTaskCount > 0) {
    return { kind: 'finance-overdue', count: finance.overdueTaskCount }
  }
  if (isAdmin) {
    const hrAlerts = hrAlertsOf(hr)
    if (hrAlerts > 0) return { kind: 'hr-alerts', count: hrAlerts }
  }
  if (!hasFinanceClient) return { kind: 'finance-setup' }
  if (finance?.nextStepTitle) {
    return { kind: 'finance-next', step: finance.nextStepTitle }
  }
  if (isAdmin && todos && todos.open > 0) {
    return { kind: 'todo-open', count: todos.open }
  }
  return { kind: 'none' }
}

/** 从公司首页直达财务流程的具体页签，并带上当前客户、账套与账期上下文。 */
export function companyFinanceStepHref(finance: CompanyFinanceWorkflowView): string | null {
  if (!finance.nextStepTargetTab) return null
  const params = new URLSearchParams({ tab: finance.nextStepTargetTab })
  if (finance.clientId) params.set('client', finance.clientId)
  if (finance.selectedLedgerId) params.set('ledger', finance.selectedLedgerId)
  if (finance.period) params.set('period', finance.period)
  return `/finance-accounting?${params.toString()}`
}

export interface CompanyFlowNextAction {
  label: string
  href: string
}

/**
 * 把「今天先办」翻成总管可直接转述的动作与站内落点。
 * 顺序与 companyFlowPriority 同源，不新增第二套优先级。
 */
export function companyFlowNextAction(
  priority: CompanyFlowPriority,
  finance: CompanyFinanceWorkflowView | null,
): CompanyFlowNextAction | null {
  if (priority.kind === 'todo-blocker' || priority.kind === 'todo-open') {
    return { label: '去处理流程待办', href: '/admin/hr-data#todo' }
  }
  if (priority.kind === 'finance-overdue' || priority.kind === 'finance-next') {
    return {
      label: finance?.nextStepActionLabel || '继续办理财务报税',
      href: (finance && companyFinanceStepHref(finance)) || '/finance-accounting',
    }
  }
  if (priority.kind === 'finance-setup') {
    return { label: '去建立公司档案', href: '/finance-accounting' }
  }
  if (priority.kind === 'hr-alerts') {
    return { label: '处理人事提醒', href: '/admin/hr-lifecycle' }
  }
  return null
}
