// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations, useLocale } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Users, AlertTriangle, Crown } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatNumber as fmtNum } from '@/lib/date-utils'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { createCurrencyFormatter } from '@/lib/format'

// ---- 类型 ----
interface TopUser {
  userId: string
  nickname: string | null
  email: string | null
  username: string | null
  totalCost: string | number
  totalTokens: number
  totalCalls: number
}
interface BudgetAlert {
  userId: string
  scopeKey: string
  dailyTokenLimit: number
  dailyTokenUsed: number
  dailyTokenPercent: number
  monthlyCostLimit: number
  monthlyCostUsed: number
  monthlyCostPercent: number
  severity: 'warning' | 'critical'
}
interface VipQuota {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  aiBudgetDefaults: {
    dailyTokenLimit: number
    monthlyTokenLimit: number
    dailyCostLimit: string
    monthlyCostLimit: string
  }
  apiQps: number
  maxConcurrency: number
  modelWhitelist: string[] | null
  activeUsers: number
}

// ---- 通用 fetch ----

// ---- 显示名 ----
function displayName(u: {
  nickname: string | null
  email: string | null
  username: string | null
  userId?: string
}): string {
  return u.nickname ?? u.email ?? u.username ?? (u.userId ? u.userId.slice(0, 8) : '—')
}

// ---- 进度条 ----
function Bar({
  percent,
  severity,
}: {
  percent: number
  severity: 'warning' | 'critical' | 'normal'
}) {
  const cls =
    severity === 'critical'
      ? 'bg-red-500 dark:bg-red-400'
      : severity === 'warning'
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-primary/60'
  return (
    <div className="h-1.5 overflow-hidden rounded-xs bg-muted">
      <div
        className={cn('h-full rounded-md', cls)}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </div>
  )
}

// =============================================================================
// 1. 用户成本排行
// =============================================================================
export function TopUsersSection({ startDate, endDate }: { startDate: string; endDate: string }) {
  const t = useTranslations('aiCost')
  const locale = useLocale()
  const curFmt = createCurrencyFormatter(locale)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'ai-cost', 'top-users', startDate, endDate],
    queryFn: () =>
      apiOrThrow<TopUser[]>(
        `/api/admin/ai/cost/top-users?startDate=${startDate}&endDate=${endDate}&limit=10`,
      ),
    retry: false,
  })

  const topUserColumns: Column<TopUser>[] = [
    {
      key: 'rank',
      title: '#',
      render: (_u, i) => <span className="text-label text-muted-foreground">{i + 1}</span>,
    },
    {
      key: 'user',
      title: t('userLabel'),
      render: (u) => <span className="truncate">{displayName(u)}</span>,
    },
    {
      key: 'totalTokens',
      title: t('totalTokens'),
      align: 'right',
      render: (u) => <span className="tabular-nums">{fmtNum(u.totalTokens)}</span>,
    },
    {
      key: 'totalCalls',
      title: t('totalCalls'),
      align: 'right',
      render: (u) => <span className="tabular-nums">{fmtNum(u.totalCalls)}</span>,
    },
    {
      key: 'totalCost',
      title: t('totalCost'),
      align: 'right',
      render: (u) => (
        <span className="tabular-nums font-medium">{curFmt.format(Number(u.totalCost) / 100)}</span>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-4 w-4" />
          {t('topUsers')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState
            message={t('topUsersLoadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : (
          <DataTable<TopUser>
            className="text-body"
            columns={topUserColumns}
            data={data ?? []}
            rowKey={(u, i) => u.userId ?? i}
            loading={isLoading}
            emptyState={t('noUserData')}
          />
        )}
      </CardContent>
    </Card>
  )
}

// =============================================================================
// 2. 预算告警
// =============================================================================
export function BudgetAlertsSection() {
  const t = useTranslations('aiCost')
  const locale = useLocale()
  const curFmt = createCurrencyFormatter(locale)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'ai-cost', 'budget-alerts'],
    queryFn: () => apiOrThrow<BudgetAlert[]>('/api/admin/ai/cost/budget-alerts'),
    retry: false,
  })

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-4 w-4" />
          {t('budgetAlerts')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : error ? (
          <ErrorState
            message={t('budgetAlertsLoadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : !data || data.length === 0 ? (
          <Empty title={t('noAlerts')} variant="dense" />
        ) : (
          <div className="space-y-3">
            {data.map((a) => (
              <div key={a.userId} className="space-y-1.5 rounded-md p-3">
                <div className="flex items-center justify-between text-body">
                  <span className="min-w-0 flex-1 truncate font-mono text-label">
                    {displayName({ nickname: null, email: null, username: a.scopeKey })}
                  </span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-label font-medium',
                      a.severity === 'critical'
                        ? 'bg-danger-tint text-red-600 dark:text-red-400'
                        : 'bg-warning-tint text-amber-600 dark:text-amber-400',
                    )}
                  >
                    {a.severity === 'critical' ? t('critical') : t('warning')}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-label text-muted-foreground">
                    <span>{t('dailyToken')}</span>
                    <span className="tabular-nums">
                      {fmtNum(a.dailyTokenUsed)} / {fmtNum(a.dailyTokenLimit)} (
                      {a.dailyTokenPercent}%)
                    </span>
                  </div>
                  <Bar
                    percent={a.dailyTokenPercent}
                    severity={a.dailyTokenPercent >= 100 ? 'critical' : 'warning'}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-label text-muted-foreground">
                    <span>{t('monthlyCost')}</span>
                    <span className="tabular-nums">
                      {curFmt.format(a.monthlyCostUsed / 100)} /{' '}
                      {curFmt.format(a.monthlyCostLimit / 100)} ({a.monthlyCostPercent}%)
                    </span>
                  </div>
                  <Bar
                    percent={a.monthlyCostPercent}
                    severity={a.monthlyCostPercent >= 100 ? 'critical' : 'warning'}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// =============================================================================
// 3. VIP 档位配额视图
// =============================================================================
export function VipQuotasSection() {
  const t = useTranslations('aiCost')
  const locale = useLocale()
  const curFmt = createCurrencyFormatter(locale)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'ai-cost', 'vip-quotas'],
    queryFn: () => apiOrThrow<VipQuota[]>('/api/admin/ai/cost/vip-quotas'),
    retry: false,
  })

  const vipColumns: Column<VipQuota>[] = [
    {
      key: 'vipLevel',
      title: t('vipLevel'),
      render: (v) => (
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-muted px-1.5 py-0.5 text-label">L{v.levelValue}</span>
          <span className="text-label">{v.levelName}</span>
        </div>
      ),
    },
    {
      key: 'activeUsers',
      title: t('vipActiveUsers'),
      align: 'right',
      render: (v) => <span className="tabular-nums">{fmtNum(v.activeUsers)}</span>,
    },
    {
      key: 'dailyToken',
      title: t('vipDailyToken'),
      align: 'right',
      render: (v) => (
        <span className="tabular-nums">{fmtNum(v.aiBudgetDefaults?.dailyTokenLimit ?? 0)}</span>
      ),
    },
    {
      key: 'monthlyCost',
      title: t('vipMonthlyCost'),
      align: 'right',
      render: (v) => (
        <span className="tabular-nums">
          {curFmt.format(Number(v.aiBudgetDefaults?.monthlyCostLimit ?? 0) / 100)}
        </span>
      ),
    },
    {
      key: 'apiQps',
      title: t('vipApiQps'),
      align: 'right',
      render: (v) => <span className="tabular-nums">{v.apiQps}</span>,
    },
    {
      key: 'maxConcurrency',
      title: t('vipConcurrency'),
      align: 'right',
      render: (v) => <span className="tabular-nums">{v.maxConcurrency}</span>,
    },
  ]

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Crown className="h-4 w-4" />
          {t('vipQuotas')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState
            message={t('vipQuotasLoadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : (
          <DataTable<VipQuota>
            className="text-body"
            columns={vipColumns}
            data={data ?? []}
            rowKey={(v) => v.id}
            loading={isLoading}
            emptyState={t('noVipData')}
          />
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠