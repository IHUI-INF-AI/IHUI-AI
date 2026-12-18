// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, TrendingUp, Zap, Clock } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/date-utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface UsageRow {
  id: string
  appName: string
  callCount: number
  successCount: number
  failCount: number
  avgLatency: number
  quotaUsed: number
  quotaTotal: number
}

interface UsageSummary {
  totalCalls: number
  totalSuccess: number
  totalFail: number
  avgLatency: number
}

const selectClass =
  'h-8 rounded-md border border-stroke-default bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

export default function AdminApiPlatformUsagePage() {
  const t = useTranslations('adminApiUsage')
  const [range, setRange] = React.useState('7d')

  const { data: summary, error: summaryError, refetch: refetchSummary } = useQuery({
    queryKey: ['admin', 'api-platform', 'usage', 'summary', range],
    queryFn: () => apiOrThrow<UsageSummary>(`/api/admin/api-platform/usage/summary?range=${range}`),
  })

  const { data: rows = [], isLoading, error: rowsError, refetch: refetchRows } = useQuery({
    queryKey: ['admin', 'api-platform', 'usage', range],
    queryFn: () =>
      apiOrThrow<{ list: UsageRow[] }>(`/api/admin/api-platform/usage?range=${range}`).then(
        (d) => d.list ?? [],
      ),
  })

  const successRate =
    summary && summary.totalCalls > 0 ? (summary.totalSuccess / summary.totalCalls) * 100 : 0
  const loadError = summaryError ?? rowsError
  const cards = [
    {
      key: 'totalCalls',
      label: t('totalCalls'),
      value: summary?.totalCalls ?? 0,
      icon: BarChart3,
      cls: 'text-primary',
    },
    {
      key: 'success',
      label: t('success'),
      value: summary?.totalSuccess ?? 0,
      icon: TrendingUp,
      cls: 'text-emerald-600',
    },
    {
      key: 'fail',
      label: t('fail'),
      value: summary?.totalFail ?? 0,
      icon: Zap,
      cls: 'text-red-600',
    },
    {
      key: 'avgLatency',
      label: t('avgLatency'),
      value: `${summary?.avgLatency ?? 0}ms`,
      icon: Clock,
      cls: 'text-primary',
    },
  ]

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colApp'),
      render: (r) => <>{r.appName}</>,
    },
    {
      key: 'c2',
      title: t('colCallCount'),
      render: (r) => <>{formatNumber(r.callCount)}</>,
    },
    {
      key: 'c3',
      title: t('colSuccess'),
      render: (r) => <>{formatNumber(r.successCount)}</>,
    },
    {
      key: 'c4',
      title: t('colFail'),
      render: (r) => <>{formatNumber(r.failCount)}</>,
    },
    {
      key: 'c5',
      title: t('colAvgLatency'),
      render: (r) => <>{r.avgLatency}ms</>,
    },
    {
      key: 'c6',
      title: t('colQuotaUsage'),
      render: (r) => {
        const rate = r.quotaTotal > 0 ? (r.quotaUsed / r.quotaTotal) * 100 : 0
        const rowSuccessRate = r.callCount > 0 ? (r.successCount / r.callCount) * 100 : 0
        return (
          <>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-20 overflow-hidden rounded-xs bg-muted">
                <div
                  className={cn(
                    'h-full rounded-md',
                    rate > 90 ? 'bg-red-500' : rate > 70 ? 'bg-amber-500' : 'bg-emerald-500',
                  )}
                  style={{ width: `${Math.min(rate, 100)}%` }}
                />
              </div>
              <span className="text-label text-muted-foreground">
                {r.quotaUsed}/{r.quotaTotal} ({rate.toFixed(0)}%)
              </span>
            </div>
            <div className="mt-0.5 text-label text-muted-foreground">
              {t('successRate')} {rowSuccessRate.toFixed(1)}%
            </div>
          </>
        )
      },
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <div>
          <AdminPageTitle className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            {t('title')}
          </AdminPageTitle>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className={selectClass} aria-label={t('rangeAriaLabel')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">{t('range24h')}</SelectItem>
            <SelectItem value="7d">{t('range7d')}</SelectItem>
            <SelectItem value="30d">{t('range30d')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loadError ? (
        <ErrorState
          message="接口用量数据加载失败"
          hint={(loadError as Error).message}
          onRetry={() => {
            void refetchSummary()
            void refetchRows()
          }}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {cards.map((c) => {
              const Icon = c.icon
              return (
                <Card key={c.key}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-label font-medium text-muted-foreground">
                      <Icon className="h-3.5 w-3.5" />
                      {c.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={cn('text-display font-bold', c.cls)}>
                      {typeof c.value === 'number' ? formatNumber(c.value) : c.value}
                    </div>
                    {c.key === 'success' && (
                      <div className="mt-1 text-label text-muted-foreground">
                        {t('successRate')} {successRate.toFixed(1)}%
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <DataTable<(typeof rows)[number]>
            columns={columns}
            data={rows}
            rowKey={(r, index) => String(r.id ?? index)}
            loading={isLoading}
            emptyState={<>{t('noData')}</>}
            rowClassName="hover:bg-muted/30"
          />
        </>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
