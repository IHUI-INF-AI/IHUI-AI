// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowRight, ClipboardCheck, RefreshCw, UserRound, Wallet } from 'lucide-react'

import {
  financeWorkflowView,
  hrOverviewView,
  pickPrimaryFinanceClient,
} from '@ihui/shared/utils/company-ai-workflow'
import { apiOrThrow as api } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  SECTION_COUNT,
  SECTION_DOT,
  SECTION_TITLE,
} from '@/components/layout/workspace-tokens'

import { useCompanyAccess } from './company-access'

/**
 * 公司级 AI 流程总览（2026-12-26）。
 * 不复制任何部门页的逻辑，只聚合已有财务 AI 流程与人事总览的真实进度，
 * 让用户在「我的公司」首页就看到当前最需要处理的事项，并一键进入对应页面。
 */
export function CompanyAiWorkflows() {
  const t = useTranslations('companyPage')
  const { allow } = useAuthGate()
  const access = useCompanyAccess()
  const qc = useQueryClient()
  const [refreshing, setRefreshing] = React.useState(false)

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

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await qc.invalidateQueries({ queryKey: ['company-ai-flow'] })
    } finally {
      setRefreshing(false)
    }
  }

  if (!allow) return null

  const finance = financeQ.data
  const financeLoading = clientsQ.isLoading || (Boolean(activeClient) && financeQ.isLoading)
  const financeError = clientsQ.isError || financeQ.isError
  const financeDue = finance?.dueDate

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

  const hr = hrQ.data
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

  return (
    <section
      id="ai-workflows"
      className="rounded-2xl border border-line-container bg-card p-5 shadow-elevation-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={SECTION_DOT} aria-hidden />
            <h2 className={SECTION_TITLE}>{t('aiFlowTitle')}</h2>
            <span className={SECTION_COUNT}>3</span>
          </div>
          <p className="mt-1 text-label leading-relaxed text-muted-foreground">
            {t('aiFlowDesc')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line-divider bg-background px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
          <span>{t('aiFlowRefresh')}</span>
        </button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="flex h-full flex-col rounded-xl border border-line-divider bg-background/60 p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Wallet className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="text-label font-semibold text-foreground">{t('financeTitle')}</h3>
              {finance?.period && (
                <p className="text-label text-muted-foreground">{finance.period}</p>
              )}
            </div>
          </div>
          <p className="mt-3 line-clamp-3 flex-1 text-label leading-relaxed text-muted-foreground">
            {financeDesc}
          </p>
          <div className="mt-3 space-y-2">
            {financeDue && (
              <p className="text-label text-muted-foreground">
                {t('financeDue', { date: financeDue })}
              </p>
            )}
            <Link
              href="/finance-accounting"
              className="inline-flex items-center gap-1 text-label font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{t('financeAction')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>

        <div className="flex h-full flex-col rounded-xl border border-line-divider bg-background/60 p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserRound className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="text-label font-semibold text-foreground">{t('hrTitle')}</h3>
              <p className="text-label text-muted-foreground">{t('hrScope')}</p>
            </div>
          </div>
          <p className="mt-3 line-clamp-3 flex-1 text-label leading-relaxed text-muted-foreground">
            {hrDesc}
          </p>
          <div className="mt-3">
            <Link
              href={access.isAdmin ? '/admin/hr-lifecycle' : '/hr'}
              className="inline-flex items-center gap-1 text-label font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{access.isAdmin ? t('hrActionAdmin') : t('hrActionSelf')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>

        <div className="flex h-full flex-col rounded-xl border border-line-divider bg-background/60 p-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClipboardCheck className="h-4 w-4" aria-hidden />
            </span>
            <h3 className="text-label font-semibold text-foreground">{t('customTitle')}</h3>
          </div>
          <p className="mt-3 line-clamp-3 flex-1 text-label leading-relaxed text-muted-foreground">
            {t('customDesc')}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link
              href="/workflows"
              className="inline-flex items-center gap-1 text-label font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{t('customAction')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            <Link
              href="#departments"
              className="inline-flex items-center gap-1 text-label text-muted-foreground transition-colors hover:text-foreground"
            >
              <span>{t('moreDepartments')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}