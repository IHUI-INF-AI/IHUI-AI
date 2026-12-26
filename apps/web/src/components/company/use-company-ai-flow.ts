// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  companyFlowPriority,
  financeDueStatus,
  financeWorkflowView,
  hrOverviewView,
  pickPrimaryFinanceClient,
  workflowTodoSummaryView,
  type CompanyFinanceWorkflowView,
  type CompanyFlowPriority,
  type CompanyHrOverviewView,
  type CompanyWorkflowTodoView,
} from '@ihui/shared/utils/company-ai-workflow'
import { apiOrThrow as api } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { useCompanyAccess } from './company-access'

/** 从公司首页直达财务流程的具体页签，并带上当前客户、账套与账期上下文。 */
function financeStepHref(finance: CompanyFinanceWorkflowView): string | null {
  if (!finance.nextStepTargetTab) return null
  const params = new URLSearchParams({ tab: finance.nextStepTargetTab })
  if (finance.clientId) params.set('client', finance.clientId)
  if (finance.selectedLedgerId) params.set('ledger', finance.selectedLedgerId)
  if (finance.period) params.set('period', finance.period)
  return `/finance-accounting?${params.toString()}`
}

export interface CompanyAiFlowBrief {
  finance: CompanyFinanceWorkflowView | null
  financeDesc: string
  financeProgressText: string
  financeCurrentStepText: string
  financeStatusText: string
  financeDueText: string
  financeLoading: boolean
  financeError: boolean
  hr: CompanyHrOverviewView | null
  hrDesc: string
  hrLoading: boolean
  hrError: boolean
  todos: CompanyWorkflowTodoView | null
  todoStatus: string
  todosLoading: boolean
  todosError: boolean
  priority: CompanyFlowPriority | null
  priorityText: string
  priorityHref: string | null
  priorityActionLabel: string | null
  /** 供顶部「让 AI 接手公司」带入的实时进度上下文；加载中或未登录时为空串。 */
  context: string
  refresh: () => Promise<void>
}

/**
 * 公司级 AI 流程总览的数据源（Web 端，2026-12-26）。
 * 只读取现有财务 AI 流程、人事总览与流程待办摘要接口，并统一生成页面文案与 AI 交接上下文；
 * 页面组件与顶部 AI 接手入口共用这一份 hook，避免两处各自取数或文案漂移。
 */
export function useCompanyAiFlowBrief(): CompanyAiFlowBrief {
  const t = useTranslations('companyPage')
  const { allow } = useAuthGate()
  const access = useCompanyAccess()
  const qc = useQueryClient()

  const clientsQ = useQuery({
    queryKey: ['company-ai-flow', 'finance-clients'],
    queryFn: async () => {
      const data = await api<unknown>('/api/fin-accounting/clients?limit=50')
      return pickPrimaryFinanceClient(data)
    },
    enabled: allow,
    retry: false,
    staleTime: 30_000,
  })

  const activeClient = clientsQ.data ?? null

  const financeQ = useQuery({
    queryKey: ['company-ai-flow', 'finance', activeClient?.id ?? 'none'],
    queryFn: async () =>
      financeWorkflowView(
        await api<unknown>(`/api/fin-accounting/clients/${activeClient?.id}/ai-workflow`),
      ),
    enabled: allow && Boolean(activeClient?.id),
    retry: false,
    staleTime: 30_000,
  })

  const hrQ = useQuery({
    queryKey: ['company-ai-flow', 'hr-overview'],
    queryFn: async () => hrOverviewView(await api<unknown>('/api/hr-lifecycle/overview')),
    enabled: allow && access.isAdmin,
    retry: false,
    staleTime: 60_000,
  })

  const todosQ = useQuery({
    queryKey: ['company-ai-flow', 'todo-summary'],
    queryFn: async () => workflowTodoSummaryView(await api<unknown>('/api/workflow-todos/summary')),
    enabled: allow && access.isAdmin,
    retry: false,
    staleTime: 60_000,
  })

  const finance = financeQ.data ?? null
  const financeLoading = clientsQ.isLoading || (Boolean(activeClient) && financeQ.isLoading)
  const financeError = clientsQ.isError || financeQ.isError

  let financeDesc = t('financeEmpty')
  if (financeLoading) financeDesc = t('aiFlowLoading')
  else if (financeError) financeDesc = t('aiFlowUnavailable')
  else if (activeClient) {
    financeDesc =
      finance?.headline ||
      (finance?.nextStepTitle
        ? t('financeNext', { step: finance.nextStepTitle })
        : t('financeNoPeriod'))
  }

  const hr = hrQ.data ?? null
  let hrDesc = t('hrSelfService')
  if (access.isAdmin) {
    if (hrQ.isLoading) hrDesc = t('aiFlowLoading')
    else if (hrQ.isError) hrDesc = t('aiFlowUnavailable')
    else {
      const alerts: string[] = []
      const expired = hr?.expiredContracts ?? 0
      const expiring = hr?.expiringContracts ?? 0
      const probation = hr?.probationDue ?? 0
      const gap = hr?.hiringGap ?? 0
      if (expired > 0) alerts.push(t('hrContractExpired', { count: expired }))
      if (expiring > 0) alerts.push(t('hrContractExpiring', { count: expiring }))
      if (probation > 0) alerts.push(t('hrProbation', { count: probation }))
      if (gap > 0) alerts.push(t('hrGap', { gap }))
      hrDesc = alerts.length > 0 ? alerts.join('；') : t('hrEmpty')
    }
  }

  const todos = todosQ.data ?? null
  let todoStatus = ''
  if (access.isAdmin) {
    if (todosQ.isLoading) todoStatus = t('aiFlowLoading')
    else if (todosQ.isError) todoStatus = t('aiFlowUnavailable')
    else if (todos && todos.open > 0) {
      const parts = [t('customTodoOpen', { count: todos.open })]
      if (todos.blocker > 0) parts.push(t('customTodoBlocker', { count: todos.blocker }))
      todoStatus = parts.join('；')
    } else {
      todoStatus = t('customTodoNone')
    }
  }

  const financeProgressText =
    finance && finance.totalSteps > 0
      ? t('financeProgress', { done: finance.doneSteps, total: finance.totalSteps })
      : ''
  const financeCurrentStepText = finance?.currentStepNumber
    ? t('financeCurrentStep', { step: finance.currentStepNumber })
    : ''
  let financeStatusText = ''
  if (finance?.overdueTaskCount) {
    financeStatusText = t('financeOverdue', { count: finance.overdueTaskCount })
  } else if (finance?.activeTaxCount) {
    financeStatusText = t('financeActiveTax', { count: finance.activeTaxCount })
  }
  let financeDueText = ''
  if (finance?.dueDate) {
    const due = financeDueStatus(finance.dueDate)
    if (!due) financeDueText = t('financeDue', { date: finance.dueDate })
    else if (due.days < 0) {
      financeDueText = t('financeDueOverdue', { date: finance.dueDate, days: -due.days })
    } else if (due.days === 0) {
      financeDueText = t('financeDueToday', { date: finance.dueDate })
    } else {
      financeDueText = t('financeDueCountdown', { date: finance.dueDate, days: due.days })
    }
  }

  const briefLoading = financeLoading || (access.isAdmin && (hrQ.isLoading || todosQ.isLoading))
  const priority = React.useMemo(
    () =>
      briefLoading
        ? null
        : companyFlowPriority({
            finance,
            hr,
            todos,
            isAdmin: access.isAdmin,
            // 读取失败时不能当成“还没有客户”，否则会误报成该去建档。
            hasFinanceClient: Boolean(activeClient) || financeError,
          }),
    [access.isAdmin, activeClient, briefLoading, finance, financeError, hr, todos],
  )

  const priorityText = React.useMemo(() => {
    if (!priority) return ''
    switch (priority.kind) {
      case 'todo-blocker':
        return t('priorityTodoBlocker', { count: priority.count })
      case 'finance-overdue':
        return t('priorityFinanceOverdue', { count: priority.count })
      case 'hr-alerts':
        return t('priorityHrAlerts', { count: priority.count })
      case 'finance-setup':
        return t('priorityFinanceSetup')
      case 'finance-next':
        return t('priorityFinanceNext', { step: priority.step })
      case 'todo-open':
        return t('priorityTodoOpen', { count: priority.count })
      default:
        return t('priorityNone')
    }
  }, [priority, t])

  let priorityHref: string | null = null
  let priorityActionLabel: string | null = null
  if (priority) {
    if (priority.kind === 'todo-blocker' || priority.kind === 'todo-open') {
      priorityHref = '/admin/hr-data#todo'
      priorityActionLabel = t('customTodoAction')
    } else if (priority.kind === 'finance-overdue' || priority.kind === 'finance-next') {
      priorityHref = (finance && financeStepHref(finance)) || '/finance-accounting'
      priorityActionLabel = finance?.nextStepActionLabel || t('financeAction')
    } else if (priority.kind === 'finance-setup') {
      priorityHref = '/finance-accounting'
      priorityActionLabel = t('financeSetupAction')
    } else if (priority.kind === 'hr-alerts') {
      priorityHref = '/admin/hr-lifecycle'
      priorityActionLabel = t('hrActionAdmin')
    }
  }

  const context = React.useMemo(() => {
    const adminLoading = access.isAdmin && (hrQ.isLoading || todosQ.isLoading)
    if (!allow || financeLoading || adminLoading) return ''
    const lines: string[] = [t('aiFlowPromptIntro')]
    if (priorityText) lines.push(`- ${t('priorityBadge')}：${priorityText}`)
    const financeParts: string[] = []
    if (finance?.period) financeParts.push(finance.period)
    if (financeCurrentStepText) financeParts.push(financeCurrentStepText)
    if (financeProgressText) financeParts.push(financeProgressText)
    if (financeDueText) financeParts.push(financeDueText)
    if (financeStatusText) financeParts.push(financeStatusText)
    financeParts.push(financeDesc)
    lines.push(`- ${t('financeTitle')}：${financeParts.filter(Boolean).join('；')}`)
    if (access.isAdmin) {
      lines.push(`- ${t('hrTitle')}：${hrDesc}`)
      lines.push(`- ${t('todoSummaryLabel')}：${todoStatus}`)
    }
    return lines.join('\n')
  }, [
    access.isAdmin,
    allow,
    finance,
    financeCurrentStepText,
    financeDesc,
    financeDueText,
    financeLoading,
    financeProgressText,
    financeStatusText,
    hrDesc,
    hrQ.isLoading,
    priorityText,
    t,
    todoStatus,
    todosQ.isLoading,
  ])

  const refresh = React.useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['company-ai-flow'] })
  }, [qc])

  return {
    finance,
    financeDesc,
    financeProgressText,
    financeCurrentStepText,
    financeStatusText,
    financeDueText,
    financeLoading,
    financeError,
    hr,
    hrDesc,
    hrLoading: hrQ.isLoading,
    hrError: hrQ.isError,
    todos,
    todoStatus,
    todosLoading: todosQ.isLoading,
    todosError: todosQ.isError,
    priority,
    priorityText,
    priorityHref,
    priorityActionLabel,
    context,
    refresh,
  }
}
