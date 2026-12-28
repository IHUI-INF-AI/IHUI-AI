// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  Building2,
  ArrowLeft,
  ArrowDownToLine,
  Users,
  TrendingUp,
  Wallet,
  Crown,
} from 'lucide-react'

import { fetchApi, unwrapApiResult } from '@/lib/api'
import {
  getOverview,
  getInviteInfo,
  getDayMonthSummary,
  type DayMonthSummary,
} from '@ihui/api-client'
import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { Avatar } from '@/components/data'
import { useAuthStore } from '@/stores/auth'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { formatYuanMoneyNumber, formatYuanMoneyNumberCount } from '@/lib/display-currency'

async function apiDayMonth(): Promise<DayMonthSummary> {
  const r = await getDayMonthSummary()
  if (r.success) return r.data
  // 后端 day-month-summary 端点暂不可用时，降级取 commission/summary 的 day，month 暂无数据
  const fallback = await fetchApi<{ commissionDay: number }>('/api/finance/commission/summary')
  return {
    daySummary: [],
    monthSummary: [],
    total: { totalAmount: 0, totalCount: 0 },
    day: fallback.success ? (fallback.data.commissionDay ?? 0) : 0,
    month: null,
  }
}

export default function DistributionCompanyPage() {
  const t = useTranslations('distributionCompany')
  const tc = useTranslations('common')
  const user = useAuthStore((s) => s.user)

  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()
  const overviewQ = useQuery({
    queryKey: ['distribution', 'company', 'overview'],
    queryFn: () => unwrapApiResult(getOverview()),
    enabled: allow,
  })
  const inviteQ = useQuery({
    queryKey: ['distribution', 'company', 'invite-info'],
    queryFn: () => unwrapApiResult(getInviteInfo()),
    enabled: allow,
  })
  const dayMonthQ = useQuery({
    queryKey: ['distribution', 'company', 'day-month'],
    queryFn: apiDayMonth,
    enabled: allow,
  })
  // /distribution/overview 不回 rank；名次从排行接口按当前用户匹配，未进前 100 显示「—」。
  const rankingQ = useQuery({
    queryKey: ['distribution', 'company', 'ranking'],
    queryFn: async () => {
      const r = await fetchApi<Array<{ rank: number; userId: string }>>(
        '/api/distribution/ranking?limit=100',
      )
      if (!r.success) throw new Error(r.error)
      return r.data ?? []
    },
    enabled: allow,
  })

  const loading = overviewQ.isLoading || inviteQ.isLoading
  const teamLoading = loading || rankingQ.isLoading
  const level = inviteQ.data?.level ?? 'L1'
  const myRank = rankingQ.data?.find((row) => row.userId === user?.id)?.rank
  const initials = (user?.nickname ?? 'U').slice(0, 2)

  const stats = [
    {
      label: t('dayEarnings'),
      value: dayMonthQ.error ? '—' : undefined,
      valueCents: dayMonthQ.error ? undefined : (dayMonthQ.data?.day ?? 0),
      icon: TrendingUp,
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: t('monthEarnings'),
      value:
        dayMonthQ.error || dayMonthQ.data?.month === null || dayMonthQ.data?.month === undefined
          ? '—'
          : undefined,
      valueCents:
        dayMonthQ.error || dayMonthQ.data?.month === null || dayMonthQ.data?.month === undefined
          ? undefined
          : dayMonthQ.data.month,
      icon: TrendingUp,
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: t('totalEarnings'),
      value: overviewQ.error ? '—' : undefined,
      valueCents: overviewQ.error ? undefined : (overviewQ.data?.totalCommission ?? 0),
      icon: Wallet,
      tone: 'text-primary',
    },
    {
      label: t('pendingEarnings'),
      value: overviewQ.error ? '—' : undefined,
      valueCents: overviewQ.error ? undefined : (overviewQ.data?.pendingCommission ?? 0),
      icon: Crown,
      tone: 'text-amber-600 dark:text-amber-400',
    },
  ]

  const teamStats = [
    {
      label: t('teamSize'),
      value: overviewQ.error ? '—' : (overviewQ.data?.invitedCount ?? 0),
    },
    {
      label: t('activeMembers'),
      value: overviewQ.error ? '—' : (overviewQ.data?.activeCount ?? 0),
    },
    { label: t('myRank'), value: rankingQ.error || !myRank ? '—' : `#${myRank}` },
  ]

  const anyError = overviewQ.error ?? inviteQ.error ?? dayMonthQ.error ?? rankingQ.error
  const retryFailed = () => {
    if (overviewQ.error) void overviewQ.refetch()
    if (inviteQ.error) void inviteQ.refetch()
    if (dayMonthQ.error) void dayMonthQ.refetch()
    if (rankingQ.error) void rankingQ.refetch()
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
      <Link
        href="/distribution"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Link>

      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <Building2 className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {/* 2026-09-30 登录态门 */}
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      ) : (
        <>
          {anyError ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(anyError)}
              onRetry={retryFailed}
              retryLabel={tc('retry')}
            />
          ) : null}
          <Card>
            <CardContent className="min-[640px]:p-3 flex flex-wrap items-center justify-between gap-4 p-3">
              <div className="flex items-center gap-3">
                {loading ? (
                  <Loading iconOnly size="md" className="h-12 w-12 text-muted-foreground" />
                ) : (
                  <Avatar src={user?.avatar} fallback={initials} name={user?.nickname} size="lg" />
                )}
                <div className="space-y-1">
                  <div className="section-title">{user?.nickname ?? '-'}</div>
                  <Badge
                    variant="outline"
                    className={cn(
                      'h-auto border-transparent hover:bg-transparent',
                      cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                        'bg-primary/10 text-primary',
                      ),
                    )}
                  >
                    <Crown className="h-3 w-3" />
                    {t('levelLabel')}: {level}
                  </Badge>
                </div>
              </div>
              <Link href="/assets?tab=fiat">
                <Button>
                  <ArrowDownToLine className="h-4 w-4" />
                  {t('withdraw')}
                </Button>
              </Link>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon
              return (
                <Card key={s.label}>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-label text-muted-foreground">{s.label}</span>
                      <Icon className={cn('h-4 w-4', s.tone)} />
                    </div>
                    {loading ? (
                      <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <div className={cn('page-heading', s.tone)}>
                        {s.valueCents !== undefined ? (
                          <MoneyNumberText
                            value={s.valueCents}
                            format={formatYuanMoneyNumber}
                            formatCount={formatYuanMoneyNumberCount}
                            tone="money"
                          />
                        ) : (
                          (s.value ?? '—')
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <Card>
            <CardContent className="min-[640px]:p-3 space-y-4 p-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Users className="h-4 w-4 text-primary" />
                  {t('teamOverview')}
                </h2>
                <Link href="/distribution/team" className="text-body text-primary hover:underline">
                  {t('viewDetail')}
                </Link>
              </div>
              <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-3">
                {teamStats.map((s) => (
                  <div key={s.label} className="rounded-lg bg-muted/40 px-4 py-3 text-center">
                    <div className="text-label text-muted-foreground">{s.label}</div>
                    {teamLoading ? (
                      <Loading iconOnly size="md" className="mx-auto mt-1 h-5 w-5 text-muted-foreground" />
                    ) : (
                      <div className="mt-1 text-display font-bold">{s.value}</div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
