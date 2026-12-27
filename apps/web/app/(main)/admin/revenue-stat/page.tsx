// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Wallet, TrendingUp, ShoppingCart, RotateCcw, Coins, Receipt } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { StatCard } from '@/components/data'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import type { RevenueStatResponse } from './types'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { createNumberFormatter } from '@/lib/format'

const FALLBACK: RevenueStatResponse = {
  overview: {
    totalRevenue: 0,
    monthRevenue: 0,
    todayRevenue: 0,
    totalOrders: 0,
    paidOrders: 0,
    refundAmount: 0,
    refundCount: 0,
    netRevenue: 0,
    arpu: 0,
  },
  trend: [],
  byChannel: [],
  byProduct: [],
}

export default function RevenueStatPage() {
  const t = useTranslations('admin.revenueStatPage')
  const locale = useLocale()
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'stats', 'revenue'],
    queryFn: async () => {
      const r = await fetchApi<RevenueStatResponse>('/api/admin/stats/revenue')
      return unwrapApiResult(r)
    },
    retry: false,
  })
  const curFmt = createNumberFormatter(locale, {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 0,
  })
  const numFmt = createNumberFormatter(locale)
  const stats = data ?? FALLBACK
  const peak = Math.max(1, ...stats.trend.map((p) => p.gross))
  const totalChannel = stats.byChannel.reduce((s, c) => s + c.amount, 0) || 1

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Wallet}
        titleClassName="flex items-center gap-2"
        title={t('title')}
        subtitle={t('subtitle')}
      />

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        <StatCard
          title={t('totalRevenue')}
          value={curFmt.format(stats.overview.totalRevenue)}
          icon={Wallet}
          loading={isLoading}
        />
        <StatCard
          title={t('monthRevenue')}
          value={curFmt.format(stats.overview.monthRevenue)}
          icon={TrendingUp}
          loading={isLoading}
        />
        <StatCard
          title={t('todayRevenue')}
          value={curFmt.format(stats.overview.todayRevenue)}
          icon={Coins}
          loading={isLoading}
        />
        <StatCard
          title={t('netRevenue')}
          value={curFmt.format(stats.overview.netRevenue)}
          icon={Receipt}
          loading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        <StatCard
          title={t('totalOrders')}
          value={numFmt.format(stats.overview.totalOrders)}
          icon={ShoppingCart}
          loading={isLoading}
        />
        <StatCard
          title={t('paidOrders')}
          value={numFmt.format(stats.overview.paidOrders)}
          icon={ShoppingCart}
          loading={isLoading}
        />
        <StatCard
          title={t('refundAmount')}
          value={curFmt.format(stats.overview.refundAmount)}
          icon={RotateCcw}
          loading={isLoading}
        />
        <StatCard
          title="ARPU"
          value={curFmt.format(stats.overview.arpu)}
          icon={Coins}
          loading={isLoading}
        />
      </div>

      <section className="space-y-3 rounded-lg p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{t('trend')}</h2>
        </div>
        {isLoading ? (
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={`sk-${i}`} className="flex flex-col items-center gap-1.5">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-3 w-8" />
              </div>
            ))}
          </div>
        ) : stats.trend.length === 0 ? (
          <div className="rounded-md py-10 text-center text-body text-muted-foreground">
            {t('noData')}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {stats.trend.map((p) => (
              <div key={p.date} className="flex flex-col items-center gap-1.5">
                <div className="flex h-32 w-full items-end rounded-md bg-muted/30 px-1">
                  <Tooltip content={t('tooltip', { date: p.date, amount: p.gross })}>
                    <div
                      className={cn('w-full rounded-md bg-emerald-500/70 transition-all')}
                      style={{ height: `${(p.gross / peak) * 100}%` }}
                    />
                  </Tooltip>
                </div>
                <span className="text-label text-muted-foreground tabular-nums">
                  {p.date.slice(5)}
                </span>
                <span className="text-label font-semibold tabular-nums">
                  {curFmt.format(p.gross)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-lg p-3">
        <h2 className="text-base font-semibold">{t('channelShare')}</h2>
        {stats.byChannel.length === 0 ? (
          <div className="rounded-md py-8 text-center text-body text-muted-foreground">
            {t('noData')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {stats.byChannel.map((c) => (
              <div key={c.channel} className="space-y-1.5 rounded-md p-3">
                <div className="flex items-center justify-between text-body">
                  <span className="font-medium">{c.channel}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {t('ordersCount', { count: numFmt.format(c.orders) })}
                  </span>
                </div>
                <div className="relative h-2 overflow-hidden rounded-xs bg-muted/40">
                  <div
                    className="h-full rounded-md bg-primary/70"
                    style={{ width: `${(c.amount / totalChannel) * 100}%` }}
                  />
                </div>
                <div className="section-title-sm tabular-nums">{curFmt.format(c.amount)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠