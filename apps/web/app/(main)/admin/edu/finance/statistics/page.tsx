// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, ChevronLeft, BarChart3, TrendingUp, DollarSign, ShoppingCart } from 'lucide-react'
import { eduApi, buildQs, selectClass } from '@/lib/edu'
import { isNotFound } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import {
  Card,
  CardContent,
  Button,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Stats {
  totalRevenue: number
  totalOrders: number
  paidOrders: number
  refundedAmount: number
  avgOrderAmount: number
  byType: { type: string; count: number; amount: number }[]
  byMonth: { month: string; revenue: number; orders: number }[]
}

export default function EduFinanceStatisticsPage() {
  const tc = useTranslations('admin.edu.finance.statistics')
  const [period, setPeriod] = React.useState('month')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'finance', 'statistics', period],
    queryFn: () => eduApi<Stats>(`/api/admin/finance/statistics${buildQs({ period })}`),
    retry: false,
  })

  const noEndpoint = isNotFound(error)
  const stats = data

  const columns: Column<Stats['byType'][number]>[] = [
    {
      key: 'c1',
      title: tc('colType'),
      render: (t) => <>{t.type}</>,
    },
    {
      key: 'c2',
      title: tc('colOrders'),
      render: (t) => <>{t.count}</>,
    },
    {
      key: 'c3',
      title: tc('colAmount'),
      render: (t) => <>¥{t.amount.toFixed(2)}</>,
    },
  ]

  const columns2: Column<Stats['byMonth'][number]>[] = [
    {
      key: 'c1',
      title: tc('colMonth'),
      render: (m) => <>{m.month}</>,
    },
    {
      key: 'c2',
      title: tc('colOrders'),
      render: (m) => <>{m.orders}</>,
    },
    {
      key: 'c3',
      title: tc('colRevenue'),
      render: (m) => <>¥{m.revenue.toFixed(2)}</>,
    },
  ]

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle>{tc('title')}</AdminPageTitle>
        <p className="page-subtitle">{tc('subtitle')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/finance">
            <ChevronLeft className="h-4 w-4" />
            {tc('backToFinance')}
          </Link>
        </Button>
        <div className="w-full max-w-[140px]">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className={selectClass} aria-label={tc('periodAriaLabel')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">{tc('week')}</SelectItem>
              <SelectItem value="month">{tc('month')}</SelectItem>
              <SelectItem value="year">{tc('year')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {tc('loading')}
        </div>
      ) : noEndpoint ? (
        <div className="rounded-lg border border-line-container empty-state">
          <BarChart3 className="empty-state-icon" />
          {tc('endpointNotConfigured')}
        </div>
      ) : !stats ? (
        <ErrorState
          message={tc('loadFailed')}
          hint={error instanceof Error ? error.message : undefined}
          onRetry={() => void refetch()}
          retryLabel="重试"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-4">
            <Card>
              <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-green-400 text-white">
                  <DollarSign className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-body text-muted-foreground">{tc('totalRevenue')}</div>
                  <div className="mt-1 text-display font-semibold">
                    ¥{stats.totalRevenue.toFixed(2)}
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white">
                  <ShoppingCart className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-body text-muted-foreground">{tc('totalOrders')}</div>
                  <div className="mt-1 text-display font-semibold">{stats.totalOrders}</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-body text-muted-foreground">{tc('paidOrders')}</div>
                  <div className="mt-1 text-display font-semibold">{stats.paidOrders}</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white">
                  <DollarSign className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-body text-muted-foreground">{tc('refundedAmount')}</div>
                  <div className="mt-1 text-display font-semibold">
                    ¥{stats.refundedAmount.toFixed(2)}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
            <div>
              <h2 className="mb-3 section-title">{tc('byType')}</h2>
              <DataTable<(typeof stats)['byType'][number]>
                columns={columns}
                data={stats.byType}
                rowKey={(t, index) => String(t.type ?? index)}
                rowClassName="hover:bg-muted/30"
              />
            </div>
            <div>
              <h2 className="mb-3 section-title">{tc('monthlyTrend')}</h2>
              <DataTable<(typeof stats)['byMonth'][number]>
                columns={columns2}
                data={stats.byMonth}
                rowKey={(m, index) => String(m.month ?? index)}
                rowClassName="hover:bg-muted/30"
              />
            </div>
          </div>

          <Card>
            <CardContent className="min-[640px]:p-3 p-3">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-body font-medium">{tc('avgOrderAmount')}</span>
                <span className="section-title text-primary">
                  ¥{stats.avgOrderAmount.toFixed(2)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-xs bg-muted">
                <div
                  className={cn('h-full rounded-md bg-gradient-to-r from-emerald-500 to-sky-500')}
                  style={{ width: `${Math.min(100, stats.avgOrderAmount / 10)}%` }}
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
