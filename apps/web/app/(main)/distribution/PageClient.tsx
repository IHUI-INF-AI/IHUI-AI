// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Users,
  TrendingUp,
  Wallet,
  Gift,
  Loader2,
  ArrowRight,
  DollarSign,
  CheckCircle2,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Card, CardContent } from '@ihui/ui-react'
import { StatCard } from '@/components/data'
import { formatCnyCents } from '@/lib/display-currency'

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

const fmtYuan = (cents: number) => formatCnyCents(cents, { digits: 2 })

export default function DistributionHomePage() {
  const t = useTranslations('distribution')

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()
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

  const stats = [
    {
      label: t('teamSize'),
      value: teamQ.error ? '—' : (teamQ.data?.totalInvitees ?? 0),
      icon: Users,
      tone: 'text-primary',
    },
    {
      label: t('totalCommission'),
      value:
        summaryQ.error && teamQ.error
          ? '—'
          : fmtYuan(summaryQ.data?.totalAmount ?? teamQ.data?.commissionTotal ?? 0),
      icon: TrendingUp,
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: t('availableCommission'),
      value: availableQ.error ? '—' : fmtYuan(availableQ.data?.available ?? 0),
      icon: Wallet,
      tone: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: t('withdrawnCommission'),
      value: teamQ.error ? '—' : fmtYuan(teamQ.data?.withdrawalTotal ?? 0),
      icon: CheckCircle2,
      tone: 'text-purple-600 dark:text-purple-400',
    },
  ]

  const entries = [
    { href: '/distribution/commission', label: t('myCommission'), icon: DollarSign },
    { href: '/distribution/orders', label: t('commissionOrders'), icon: TrendingUp },
    { href: '/distribution/team', label: t('distributionTeam'), icon: Users },
    { href: '/wallet/withdraw/records', label: t('withdrawRecords'), icon: Gift },
    { href: '/distribution/token', label: t('tokenWallet'), icon: Wallet },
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
      {!allow ? (
        <AuthGatePrompt message="请先登录后查看分销中心" />
      ) : (
        <>
          {loadError ? (
            <ErrorState
              message="分销数据加载失败"
              hint={(loadError as Error).message}
              onRetry={retryAll}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
            {stats.map((s) => (
              <StatCard
                key={s.label}
                title={s.label}
                value={s.value}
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
                <div className="rounded-lg bg-muted/40 px-4 py-3">
                  <div className="text-label text-muted-foreground">{t('totalInvitees')}</div>
                  {inviteeQ.isLoading ? (
                    <Loader2 className="mt-1 h-5 w-5 animate-spin text-muted-foreground" />
                  ) : (
                    <div className="mt-1 text-display font-bold">
                      {inviteeQ.error ? '—' : (inviteeQ.data?.totalInvitees ?? 0)}
                    </div>
                  )}
                </div>
                <div className="rounded-lg bg-muted/40 px-4 py-3">
                  <div className="text-label text-muted-foreground">{t('vipInvitees')}</div>
                  {inviteeQ.isLoading ? (
                    <Loader2 className="mt-1 h-5 w-5 animate-spin text-muted-foreground" />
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
