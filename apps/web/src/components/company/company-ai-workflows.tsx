// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Button, StatusPill } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { ArrowRight, ClipboardCheck, RefreshCw, UserRound, Wallet } from 'lucide-react'

import { SECTION_COUNT, SECTION_DOT, SECTION_TITLE } from '@/components/layout/workspace-tokens'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { CompanyAiButton } from './company-ai-button'
import { useCompanyAccess } from './company-access'
import { useCompanyAiFlowBrief } from './use-company-ai-flow'

interface CompanyAiWorkflowsProps {
  /** 与顶部「让 AI 接手公司」共用同一份实时上下文，避免卡片里再拼一套。 */
  takeoverPrompt: string
}

/**
 * 公司级 AI 流程总览（2026-12-26）。
 * 不复制任何部门页的逻辑，只聚合已有财务 AI 流程与人事总览的真实进度，
 * 让用户在「我的公司」首页就看到当前最需要处理的事项，并一键进入对应页面。
 */
export function CompanyAiWorkflows({ takeoverPrompt }: CompanyAiWorkflowsProps) {
  const t = useTranslations('companyPage')
  const { allow } = useAuthGate()
  const access = useCompanyAccess()
  const flow = useCompanyAiFlowBrief()
  const [refreshing, setRefreshing] = React.useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await flow.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  if (!allow) return null

  const finance = flow.finance
  const financeDue = finance?.dueDate
  const financeDesc = flow.financeDesc
  const hrDesc = flow.hrDesc
  const financePercent =
    finance && finance.totalSteps > 0
      ? Math.round((finance.doneSteps / finance.totalSteps) * 100)
      : 0
  const hasFinanceProgress = Boolean(flow.financeProgressText)

  return (
    <section
      id="ai-workflows"
      className="rounded-lg border border-line-container bg-card p-5 shadow-elevation-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={SECTION_DOT} aria-hidden />
            <h2 className={SECTION_TITLE}>{t('aiFlowTitle')}</h2>
            <span className={SECTION_COUNT}>3</span>
          </div>
          <p className="mt-1 text-label leading-relaxed text-muted-foreground">{t('aiFlowDesc')}</p>
        </div>
        <Button
          type="button"
          variant="bare"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line-divider bg-background px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
          <span>{t('aiFlowRefresh')}</span>
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/40 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <StatusPill className="shrink-0 rounded-md border border-line-divider bg-background px-2 py-0.5 text-label font-medium text-foreground">
            {t('priorityBadge')}
          </StatusPill>
          <p className="min-w-0 text-label font-medium leading-relaxed text-foreground">
            {flow.priorityText || t('aiFlowLoading')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CompanyAiButton prompt={takeoverPrompt} label={t('aiFlowTakeoverNow')} />
          {flow.priorityHref && flow.priorityActionLabel && (
            <Link
              href={flow.priorityHref}
              className="inline-flex shrink-0 items-center gap-1 px-1 text-label font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{flow.priorityActionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-3">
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
          {hasFinanceProgress && (
            <div className="mt-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label text-muted-foreground">
                {flow.financeCurrentStepText && (
                  <span className="whitespace-nowrap">{flow.financeCurrentStepText}</span>
                )}
                <span className="whitespace-nowrap">{flow.financeProgressText}</span>
                {flow.financeStatusText && (
                  <span
                    className={`whitespace-nowrap ${
                      (finance?.overdueTaskCount ?? 0) > 0 ? 'font-medium text-foreground' : ''
                    }`}
                  >
                    {flow.financeStatusText}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-md bg-muted">
                <div
                  className="h-full rounded-md bg-primary"
                  style={{ width: `${financePercent}%` }}
                />
              </div>
            </div>
          )}
          <div className="mt-3 space-y-2">
            {financeDue && (
              <p className="text-label text-muted-foreground">{flow.financeDueText}</p>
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
          <div className="mt-3 flex-1 space-y-1.5 text-label leading-relaxed text-muted-foreground">
            <p className="line-clamp-2">{t('customDesc')}</p>
            {access.isAdmin && <p className="font-medium text-foreground/80">{flow.todoStatus}</p>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link
              href="/workflows"
              className="inline-flex items-center gap-1 text-label font-medium text-foreground transition-colors hover:text-primary"
            >
              <span>{t('customAction')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {access.isAdmin && (flow.todos?.open ?? 0) > 0 && (
              <Link
                href="/admin/hr-data#todo"
                className="inline-flex items-center gap-1 text-label font-medium text-foreground transition-colors hover:text-primary"
              >
                <span>{t('customTodoAction')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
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
      <p className="mt-3 text-label text-muted-foreground">{t('aiFlowTakeoverHint')}</p>
    </section>
  )
}
