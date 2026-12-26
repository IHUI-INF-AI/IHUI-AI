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
  financeWorkflowView,
  hrOverviewView,
  pickPrimaryFinanceClient,
  workflowTodoSummaryView,
  type CompanyFinanceWorkflowView,
  type CompanyHrOverviewView,
  type CompanyWorkflowTodoView,
} from '@ihui/shared/utils/company-ai-workflow'
import { apiOrThrow as api } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { useCompanyAccess } from './company-access'

export interface CompanyAiFlowBrief {
  finance: CompanyFinanceWorkflowView | null
  financeDesc: string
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
    queryFn: async () =>
      hrOverviewView(await api<unknown>('/api/hr-lifecycle/overview')),
    enabled: allow && access.isAdmin,
    retry: false,
    staleTime: 60_000,
  })

  const todosQ = useQuery({
    queryKey: ['company-ai-flow', 'todo-summary'],
    queryFn: async () =>
      workflowTodoSummaryView(await api<unknown>('/api/workflow-todos/summary')),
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

  const context = React.useMemo(() => {
    const adminLoading = access.isAdmin && (hrQ.isLoading || todosQ.isLoading)
    if (!allow || financeLoading || adminLoading) return ''
    const lines: string[] = [t('aiFlowPromptIntro')]
    const financeParts: string[] = []
    if (finance?.period) financeParts.push(finance.period)
    if (finance?.dueDate) financeParts.push(t('financeDue', { date: finance.dueDate }))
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
    financeDesc,
    financeLoading,
    hrDesc,
    hrQ.isLoading,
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
    context,
    refresh,
  }
}
