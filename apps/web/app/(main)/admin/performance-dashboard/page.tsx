// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Gauge, Cpu, MemoryStick, Activity, Timer, Loader2 } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/date-utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Stats {
  cpu: number
  memory: number
  qps: number
  avgResponse: number
}

interface EndpointPerf {
  id: string
  endpoint: string
  method: string
  avgLatency: number
  calls: number
  errorRate: number
}

const METHOD_COLOR: Record<string, string> = {
  GET: 'bg-primary/10 text-primary',
  POST: 'bg-emerald-500/10 text-emerald-600',
  PATCH: 'bg-amber-500/10 text-amber-600',
  DELETE: 'bg-red-500/10 text-red-600',
}

export default function PerformanceDashboardPage() {
  const t = useTranslations('adminTools')
  const tc = useTranslations('common')

  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin', 'performance-dashboard', 'stats'],
    queryFn: async () => {
      const r = await fetchApi<Stats>('/api/admin/performance-dashboard/stats')
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const { data: endpoints } = useQuery({
    queryKey: ['admin', 'performance-dashboard', 'endpoints'],
    queryFn: async () => {
      const r = await fetchApi<EndpointPerf[]>('/api/admin/performance-dashboard/endpoints')
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const endpointsList = endpoints ?? []

  const endpointColumns: Column<EndpointPerf>[] = [
    {
      key: 'endpoint',
      title: t('performance.colEndpoint'),
      render: (e) => <span className="font-mono text-label">{e.endpoint}</span>,
    },
    {
      key: 'method',
      title: t('performance.colMethod'),
      render: (e) => (
        <span
          className={cn(
            'inline-flex rounded px-2 py-0.5 text-label font-medium',
            METHOD_COLOR[e.method] ?? 'bg-muted text-muted-foreground',
          )}
        >
          {e.method}
        </span>
      ),
    },
    {
      key: 'avgLatency',
      title: t('performance.colAvgLatency'),
      render: (e) => (
        <span
          className={cn(
            'font-medium',
            e.avgLatency > 500
              ? 'text-red-600'
              : e.avgLatency > 200
                ? 'text-amber-600'
                : 'text-emerald-600',
          )}
        >
          {e.avgLatency}ms
        </span>
      ),
    },
    { key: 'calls', title: t('performance.colCalls'), render: (e) => formatNumber(e.calls) },
    {
      key: 'errorRate',
      title: t('performance.colErrorRate'),
      render: (e) => (
        <span
          className={cn(
            'font-medium',
            e.errorRate > 1
              ? 'text-red-600'
              : e.errorRate > 0.3
                ? 'text-amber-600'
                : 'text-emerald-600',
          )}
        >
          {e.errorRate.toFixed(2)}%
        </span>
      ),
    },
  ]
  const cards = stats
    ? [
        {
          label: t('performance.cpu'),
          value: `${stats.cpu}%`,
          icon: Cpu,
          color: 'text-primary',
          progress: stats.cpu,
        },
        {
          label: t('performance.memory'),
          value: `${stats.memory}%`,
          icon: MemoryStick,
          color: 'text-primary',
          progress: stats.memory,
        },
        {
          label: t('performance.qps'),
          value: stats.qps,
          icon: Activity,
          color: 'text-emerald-600',
          progress: Math.min(100, (stats.qps / 2000) * 100),
        },
        {
          label: t('performance.avgResponse'),
          value: `${stats.avgResponse}ms`,
          icon: Timer,
          color: 'text-purple-600',
          progress: Math.min(100, (stats.avgResponse / 500) * 100),
        },
      ]
    : []

  return (
    <AdminPageContainer>
      <div>
        <AdminPageTitle className="flex items-center gap-2">
          <Gauge className="h-6 w-6 text-primary" />
          {t('performance.title')}
        </AdminPageTitle>
        <p className="page-subtitle">{t('performance.subtitle')}</p>
      </div>

      {/* 统计卡片 */}
      <section>
        {isLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {tc('search')}
          </div>
        ) : !stats ? (
          <div className="rounded-lg border border-stroke-default border-dashed py-8 text-center text-muted-foreground">
            {t('performance.noData')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium text-muted-foreground">
                    {c.label}
                  </CardTitle>
                  <c.icon className={cn('h-4 w-4', c.color)} />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{c.value}</div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-xs bg-muted">
                    <div
                      className="h-full rounded-md bg-primary"
                      style={{ width: `${c.progress}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* 接口性能列表 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('performance.endpointPerf')}</h2>
        {endpointsList.length === 0 ? (
          <div className="rounded-lg border border-stroke-default border-dashed py-8 text-center text-muted-foreground">
            {t('performance.noData')}
          </div>
        ) : (
          <DataTable
            columns={endpointColumns}
            data={endpointsList}
            rowKey={(e) => e.id}
            emptyState={<span className="text-muted-foreground">{t('performance.noData')}</span>}
          />
        )}
      </section>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
