// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  TrendingUp,
  Users,
  UserPlus,
  MapPin,
  Eye,
  Globe,
  FileText,
  ArrowDownUp,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { StatCard } from '@/components/data'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import type { TrendGranularity, VisitTrendResponse } from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { TapTarget, Button } from '@ihui/ui-react'

const FALLBACK: VisitTrendResponse = {
  granularity: 'day',
  range: { start: '', end: '' },
  totalPv: 0,
  totalUv: 0,
  newUv: 0,
  cityCount: 0,
  trend: [],
  bySource: [],
  topPages: [],
}

const GRANULARITY_OPTS: { value: TrendGranularity; label: string }[] = [
  { value: 'day', label: '按日' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

export default function VisitTrendPage() {
  const locale = useLocale()
  const tc = useTranslations('common')
  const [granularity, setGranularity] = React.useState<TrendGranularity>('day')
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'stats', 'visit-trend', granularity],
    queryFn: async () => {
      const r = await fetchApi<VisitTrendResponse>(
        `/api/admin/stats/visit-trend?granularity=${granularity}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    retry: false,
  })
  const numFmt = new Intl.NumberFormat(locale)
  const stats = data ?? FALLBACK
  const unavailable = isLoading || isError
  const peak = Math.max(1, ...stats.trend.map((p) => p.pv))
  const totalSrc = stats.bySource.reduce((s, x) => s + x.pv, 0) || 1

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <div>
          <AdminPageTitle className="flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            访问趋势
          </AdminPageTitle>
          <p className="page-subtitle">PV / UV 趋势、来源与热门页面</p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-stroke-default bg-muted/30 p-0.5">
          <ArrowDownUp className="h-3.5 w-3.5 text-muted-foreground" />
          {GRANULARITY_OPTS.map((g) => (
            <TapTarget
              key={g.value}
              type="button"
              onClick={() => setGranularity(g.value)}
              className={cn(
                'rounded-md px-2.5 py-1 text-label font-medium transition-colors',
                granularity === g.value
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {g.label}
            </TapTarget>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        <StatCard
          title="总 PV"
          value={unavailable ? '—' : numFmt.format(stats.totalPv)}
          icon={Eye}
          loading={isLoading}
        />
        <StatCard
          title="总 UV"
          value={unavailable ? '—' : numFmt.format(stats.totalUv)}
          icon={Users}
          loading={isLoading}
        />
        <StatCard
          title="新增访客"
          value={unavailable ? '—' : numFmt.format(stats.newUv)}
          icon={UserPlus}
          loading={isLoading}
        />
        <StatCard
          title="覆盖城市"
          value={unavailable ? '—' : numFmt.format(stats.cityCount)}
          icon={MapPin}
          loading={isLoading}
        />
      </div>

      <section className="space-y-3 rounded-lg border border-stroke-default p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">PV 趋势</h2>
        </div>
        {isLoading ? (
          <div
            className="grid grid-flow-col gap-2"
            style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}
          >
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={`sk-${i}`} className="flex flex-col items-center gap-1.5">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-3 w-10" />
                <Skeleton className="h-3 w-8" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-stroke-default border-dashed py-10 text-center text-body text-muted-foreground">
            <span>{tc('loadFailed')}</span>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              {tc('retry')}
            </Button>
          </div>
        ) : stats.trend.length === 0 ? (
          <div className="rounded-md border border-stroke-default border-dashed py-10 text-center text-body text-muted-foreground">
            暂无数据
          </div>
        ) : (
          <div
            className="grid grid-flow-col gap-2"
            style={{ gridTemplateColumns: `repeat(${stats.trend.length}, minmax(0, 1fr))` }}
          >
            {stats.trend.map((p) => (
              <div key={p.date} className="flex flex-col items-center gap-1.5">
                <div className="flex h-32 w-full items-end rounded-md bg-muted/30 px-1">
                  <Tooltip content={`${p.date} PV ${p.pv} UV ${p.uv}`}>
                    <div
                      className="w-full rounded-md bg-primary/70 transition-all"
                      style={{ height: `${(p.pv / peak) * 100}%` }}
                    />
                  </Tooltip>
                </div>
                <span className="text-label text-muted-foreground tabular-nums">
                  {p.date.slice(5)}
                </span>
                <span className="text-label font-semibold tabular-nums">{numFmt.format(p.pv)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <section className="space-y-3 rounded-lg border border-stroke-default p-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Globe className="h-4 w-4 text-primary" />
            来源占比
          </h2>
          {isError ? (
            <div className="flex flex-col items-center gap-2 rounded-md border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
              <span>{tc('loadFailed')}</span>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                {tc('retry')}
              </Button>
            </div>
          ) : stats.bySource.length === 0 ? (
            <div className="rounded-md border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
              暂无数据
            </div>
          ) : (
            <div className="space-y-2">
              {stats.bySource.map((s) => (
                <div key={s.source} className="space-y-1">
                  <div className="flex items-center justify-between text-body tabular-nums">
                    <span>{s.source}</span>
                    <span className="text-muted-foreground">
                      {numFmt.format(s.pv)} PV · {numFmt.format(s.uv)} UV
                    </span>
                  </div>
                  <div className="relative h-2 overflow-hidden rounded-xs bg-muted/40">
                    <div
                      className="h-full rounded-md bg-emerald-500/70"
                      style={{ width: `${(s.pv / totalSrc) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-lg border border-stroke-default p-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <FileText className="h-4 w-4 text-primary" />
            热门页面
          </h2>
          {isError ? (
            <div className="flex flex-col items-center gap-2 rounded-md border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
              <span>{tc('loadFailed')}</span>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                {tc('retry')}
              </Button>
            </div>
          ) : stats.topPages.length === 0 ? (
            <div className="rounded-md border border-stroke-default border-dashed py-8 text-center text-body text-muted-foreground">
              暂无数据
            </div>
          ) : (
            <div className="space-y-1.5">
              {stats.topPages.slice(0, 8).map((p, i) => (
                <div
                  key={p.path}
                  className="flex items-center justify-between rounded-md border border-stroke-default bg-muted/20 px-3 py-2 text-body"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary/10 text-label font-semibold text-primary">
                      {i + 1}
                    </span>
                    <span className="truncate font-mono text-label">{p.path}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-label text-muted-foreground tabular-nums">
                    <span>{numFmt.format(p.pv)} PV</span>
                    <span>{numFmt.format(p.uv)} UV</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
