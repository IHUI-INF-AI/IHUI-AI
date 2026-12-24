// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 容量与趋势看板(2026-09-16 立,补强 X,对齐竞品 /capacity-summary + /api-keys-trend)。
 * 数据源 /api/admin/relay/capacity/*(实测聚合,无新表)。
 * 交互:7/14/30 天切换、刷新、柱状趋势(div 高度映射,无图表库依赖)。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, RefreshCw } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { formatCompactCount as formatTokens } from '@/lib/number-format'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'

interface CapacitySummary {
  keys: {
    total: number
    active: number
    revoked: number
    infiniteBalance: number
    lowBalance: number
  }
  pool: {
    totalTokenBalance: number
    avgLatency7d: number
    errorRate7d: number
    calls7d: number
  }
  generatedAt: string
}

interface TrendPoint {
  date: string
  calls?: number
  failed?: number
  created?: number
  active?: number
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg bg-card p-4">
      <p className="text-label text-muted-foreground">{label}</p>
      <p className="mt-1 text-display font-medium tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-size-caption text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** 柱状趋势(div 高度映射,最大值归一;空数据显示占位线)。 */
function BarChart({ points, valueKey }: { points: TrendPoint[]; valueKey: 'calls' | 'created' }) {
  const t = useTranslations('admin.capacityPage')
  const max = Math.max(1, ...points.map((p) => Number(p[valueKey] ?? 0)))
  return (
    <div className="flex h-28 items-end gap-1">
      {points.length === 0 ? (
        <p className="w-full text-center text-label text-muted-foreground">{t('noData')}</p>
      ) : (
        points.map((p) => (
          <Tooltip key={p.date} content={`${p.date}: ${p[valueKey] ?? 0}`}>
            <div
              className="flex-1 rounded-md bg-primary/70"
              style={{ height: `${(Number(p[valueKey] ?? 0) / max) * 100}%` }}
            />
          </Tooltip>
        ))
      )}
    </div>
  )
}

export default function CapacityPage() {
  const t = useTranslations('admin.capacityPage')
  const [days, setDays] = React.useState(30)

  const summaryQ = useQuery({
    queryKey: ['admin', 'relay', 'capacity', 'summary'],
    queryFn: async () => {
      const r = await fetchApi<CapacitySummary>('/api/admin/relay/capacity/summary')
      return unwrapApiResult(r)
    },
  })
  const keyTrendQ = useQuery({
    queryKey: ['admin', 'relay', 'capacity', 'key-trend', days],
    queryFn: async () => {
      const r = await fetchApi<{ points: TrendPoint[] }>(
        `/api/admin/relay/capacity/key-trend?days=${days}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data.points
    },
  })
  const callTrendQ = useQuery({
    queryKey: ['admin', 'relay', 'capacity', 'call-trend', days],
    queryFn: async () => {
      const r = await fetchApi<{ points: TrendPoint[] }>(
        `/api/admin/relay/capacity/call-trend?days=${days}`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data.points
    },
  })

  const s = summaryQ.data
  const busy = summaryQ.isFetching
  const err = summaryQ.error ?? keyTrendQ.error ?? callTrendQ.error

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          title={t('title')}
          subtitle={t('subtitle')}
        />
        <div className="flex items-center gap-2">
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v) || 30)}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">{t('last7')}</SelectItem>
              <SelectItem value="14">{t('last14')}</SelectItem>
              <SelectItem value="30">{t('last30')}</SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void summaryQ.refetch()
              void keyTrendQ.refetch()
              void callTrendQ.refetch()
            }}
            disabled={busy}
          >
            <RefreshCw className={cn('h-4 w-4', busy && 'animate-spin')} aria-hidden />
            <span>{t('refresh')}</span>
          </Button>
        </div>
      </div>

      {err && (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {toUserFriendlyMessage(err)}
        </p>
      )}

      {summaryQ.isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </div>
      ) : s ? (
        <>
          <div className="grid grid-cols-2 gap-3 min-[1024px]:grid-cols-5">
            <StatCard label={t('keyTotal')} value={String(s.keys.total)} />
            <StatCard label={t('active')} value={String(s.keys.active)} />
            <StatCard label={t('infinite')} value={String(s.keys.infiniteBalance)} />
            <StatCard label={t('lowBalance')} value={String(s.keys.lowBalance)} hint={t('lowBalanceHint')} />
            <StatCard
              label={t('poolBalance')}
              value={formatTokens(s.pool.totalTokenBalance)}
              hint={t('activeSumHint')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3">
            <StatCard label={t('calls7d')} value={String(s.pool.calls7d)} />
            <StatCard label={t('avgLatency7d')} value={`${s.pool.avgLatency7d}ms`} />
            <StatCard label={t('errorRate7d')} value={`${(s.pool.errorRate7d * 100).toFixed(2)}%`} />
          </div>

          <div className="grid grid-cols-1 gap-3 min-[1024px]:grid-cols-2">
            <Card>
              <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                <p className="text-body font-medium">{t('keyGrowth')}</p>
                <BarChart points={keyTrendQ.data ?? []} valueKey="created" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                <p className="text-body font-medium">{t('callTrend')}</p>
                <BarChart points={callTrendQ.data ?? []} valueKey="calls" />
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠