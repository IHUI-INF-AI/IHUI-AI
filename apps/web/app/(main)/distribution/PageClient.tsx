// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Users,
  TrendingUp,
  Wallet,
  Gift,
  ArrowRight,
  DollarSign,
  CheckCircle2,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { StatCard } from '@/components/data'
import {
  formatYuanMoneyNumber,
  formatYuanMoneyNumberCount,
} from '@/lib/display-currency'

interface TeamCenterData {
  totalInvitees: number
  vipInvitees: number
  monthNew: number
  commissionTotal: number
  withdrawalTotal: number
}

interface CommissionSummaryData {
  totalAmount: number
  totalToken: number
  commissionDay: number
}

interface AvailableData {
  available: number
}

interface InviteeStatsData {
  totalInvitees: number
  vipInvitees: number
}

export default function DistributionHomePage() {
  const t = useTranslations('distribution')
  const tc = useTranslations('common')

  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()
  const teamQ = useQuery({
    queryKey: ['distribution', 'team-center'],
    queryFn: () => apiOrThrow<TeamCenterData>('/api/finance/distribution/team/center'),
    enabled: allow,
  })
  const summaryQ = useQuery({
    queryKey: ['distribution', 'commission-summary'],
    queryFn: () => apiOrThrow<CommissionSummaryData>('/api/finance/commission/summary'),
    enabled: allow,
  })
  const availableQ = useQuery({
    queryKey: ['distribution', 'withdrawal-available'],
    queryFn: () => apiOrThrow<AvailableData>('/api/finance/withdrawal/available'),
    enabled: allow,
  })
  const inviteeQ = useQuery({
    queryKey: ['distribution', 'invitee-stats'],
    queryFn: () => apiOrThrow<InviteeStatsData>('/api/finance/distribution/invitee-stats'),
    enabled: allow,
  })

  const loadError = teamQ.error ?? summaryQ.error ?? availableQ.error ?? inviteeQ.error
  const retryAll = () => {
    void teamQ.refetch()
    void summaryQ.refetch()
    void availableQ.refetch()
    void inviteeQ.refetch()
  }

  const stats: Array<{
    label: string
    value?: string | number
    valueCents?: number
    icon: typeof Users
    tone: string
  }> = [
    {
      label: t('teamSize'),
      value: teamQ.error ? '—' : (teamQ.data?.totalInvitees ?? 0),
      icon: Users,
      tone: 'text-primary',
    },
    {
      label: t('totalCommission'),
      value:
        summaryQ.error &&
        (teamQ.data?.commissionTotal === null || teamQ.data?.commissionTotal === undefined)
          ? '—'
          : undefined,
      valueCents: summaryQ.error
        ? (teamQ.data?.commissionTotal ?? undefined)
        : (summaryQ.data?.totalAmount ?? teamQ.data?.commissionTotal ?? 0),
      icon: TrendingUp,
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: t('availableCommission'),
      value: availableQ.error ? '—' : undefined,
      valueCents: availableQ.error ? undefined : (availableQ.data?.available ?? 0),
      icon: Wallet,
      tone: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: t('withdrawnCommission'),
      value: teamQ.error ? '—' : undefined,
      valueCents: teamQ.error ? undefined : (teamQ.data?.withdrawalTotal ?? 0),
      icon: CheckCircle2,
      tone: 'text-purple-600 dark:text-purple-400',
    },
  ]

  const entries = [
    { href: '/distribution/commission', label: t('myCommission'), icon: DollarSign },
    { href: '/distribution/orders', label: t('commissionOrders'), icon: TrendingUp },
    { href: '/distribution/team', label: t('distributionTeam'), icon: Users },
    { href: '/assets?tab=fiat', label: t('withdrawRecords'), icon: Gift },
  ]

  const loading = teamQ.isLoading || summaryQ.isLoading || availableQ.isLoading

  return (
    <PageShell className="mx-auto w-full max-w-5xl space-y-4">
      <Card className="overflow-hidden">
        <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3">
          <Image
            src="/images/logo.png?v=20261213c"
            alt=""
            aria-hidden
            width={64}
            height={64}
            className="h-16 w-16 shrink-0"
            loading="eager"
            unoptimized
          />
          <div className="min-w-0 space-y-1">
            <h1 className="flex items-center gap-2 page-heading">
              <Gift className="h-7 w-7 text-primary" />
              {t('title')}
            </h1>
            <p className="text-body text-muted-foreground">{t('subtitle')}</p>
          </div>
        </CardContent>
      </Card>

      {/* 2026-09-30 登录态门 */}
      {!ready ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {tc('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      ) : (
        <>
          {loadError ? (
            <ErrorState
              message={t('loadError')}
              hint={toUserFriendlyMessage(loadError)}
              onRetry={retryAll}
              retryLabel={tc('retry')}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
            {stats.map((s) => (
              <StatCard
                key={s.label}
                title={s.label}
                value={
                  s.valueCents !== undefined ? (
                    <MoneyNumberText
                      value={s.valueCents}
                      format={formatYuanMoneyNumber}
                      formatCount={formatYuanMoneyNumberCount}
                      tone="money"
                    />
                  ) : (
                    (s.value ?? '—')
                  )
                }
                icon={s.icon}
                loading={loading}
              />
            ))}
          </div>

          <div className="space-y-3">
            <h2 className="section-title">{t('quickEntry')}</h2>
            <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-5">
              {entries.map((e) => {
                const Icon = e.icon
                return (
                  <Link key={e.href} href={e.href}>
                    <Card className="transition-colors hover:bg-accent">
                      <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-2 p-3 text-center">
                        <Icon className="h-6 w-6 text-primary" />
                        <span className="text-body font-medium">{e.label}</span>
                      </CardContent>
                    </Card>
                  </Link>
                )
              })}
            </div>
          </div>

          <Card>
            <CardContent className="min-[640px]:p-3 space-y-4 p-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">{t('inviteStats')}</h2>
                <Link
                  href="/distribution/team"
                  className="inline-flex items-center gap-1 text-body text-primary hover:underline"
                >
                  {t('distributionTeam')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2">
                <div className="rounded-lg bg-muted-soft px-4 py-3">
                  <div className="text-label text-muted-foreground">{t('totalInvitees')}</div>
                  {inviteeQ.isLoading ? (
                    <Loading iconOnly size="md" className="mt-1 h-5 w-5 text-muted-foreground" />
                  ) : (
                    <div className="mt-1 text-display font-bold">
                      {inviteeQ.error ? '—' : (inviteeQ.data?.totalInvitees ?? 0)}
                    </div>
                  )}
                </div>
                <div className="rounded-lg bg-muted-soft px-4 py-3">
                  <div className="text-label text-muted-foreground">{t('vipInvitees')}</div>
                  {inviteeQ.isLoading ? (
                    <Loading iconOnly size="md" className="mt-1 h-5 w-5 text-muted-foreground" />
                  ) : (
                    <div className="mt-1 text-display font-bold">
                      {inviteeQ.error ? '—' : (inviteeQ.data?.vipInvitees ?? 0)}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
