// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { formatDate } from '@/lib/date-utils'
import * as React from 'react'
import { bizDaysAgoKey as daysAgo } from '@/lib/biz-day'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { BarChart3, MousePointerClick, RefreshCw, Users2 } from 'lucide-react'
import { eduApi } from '@/lib/edu'
import { StatCard } from '@/components/data'
import { AdminPageContainer } from '@/components/common'
import { Loading, Card, CardContent, CardHeader, CardTitle, Button, Input } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { createNumberFormatter } from '@/lib/format'

interface EventRankItem {
  event: string
  count: number
  uniqueUsers: number
}
interface HotPageItem {
  path: string
  pv: number
  uniqueUsers: number
}
interface TrendItem {
  day: string
  event: string
  count: number
}
interface AnalyticsSummary {
  summary?: { totalEvents: number; eventTypes: number; uniqueUsers: number }
  todayEvents?: number
  byEvent?: Array<{ event: string; count: number }>
}
interface EventRow {
  id: number
  event: string
  userId?: string
  properties?: Record<string, unknown>
  ip?: string
  createdAt: string
}

const EVENT_COLORS: Record<string, string> = {
  page_view: 'text-blue-600 dark:text-blue-400',
  page_time: 'text-indigo-600 dark:text-indigo-400',
  route_change: 'text-cyan-600 dark:text-cyan-400',
  click: 'text-emerald-600 dark:text-emerald-400',
  search: 'text-orange-600 dark:text-orange-400',
  download: 'text-rose-600 dark:text-rose-400',
  form_submit: 'text-violet-600 dark:text-violet-400',
  link_out: 'text-amber-600 dark:text-amber-400',
  login: 'text-teal-600 dark:text-teal-400',
}

const EVENT_KEY: Record<string, string> = {
  page_view: 'evPageView',
  page_time: 'evPageTime',
  route_change: 'evRouteChange',
  click: 'evClick',
  search: 'evSearch',
  download: 'evDownload',
  form_submit: 'evFormSubmit',
  link_out: 'evLinkOut',
  login: 'evLogin',
}

function evColor(name: string): string {
  return EVENT_COLORS[name] ?? 'text-foreground'
}

const inputCls =
  'h-9 rounded-md border border-line-container bg-transparent px-3 text-sm shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

export default function BehaviorAnalyticsPage() {
  const translate = useTranslations('admin.behaviorAnalytics')
  const locale = useLocale()
  const evLabel = (name: string): string => {
    const key = EVENT_KEY[name]
    return key ? translate(key) : name
  }
  const [start, setStart] = React.useState(daysAgo(7))
  const [end, setEnd] = React.useState(daysAgo(0))
  const numFmt = createNumberFormatter(locale)
  const qs = (extra = '') => `?startTime=${start}&endTime=${end}${extra}`

  const summaryQ = useQuery({
    queryKey: ['admin', 'analytics', 'summary', start, end],
    queryFn: async () => {
      const r = await eduApi<AnalyticsSummary>(`/api/admin/analytics/summary${qs()}`)
      return r ?? {}
    },
  })
  const rankQ = useQuery({
    queryKey: ['admin', 'analytics', 'rank', start, end],
    queryFn: async () => {
      const r = await eduApi<{ list: EventRankItem[] }>(`/api/admin/analytics/events/rank${qs()}`)
      return r.list ?? []
    },
  })
  const pagesQ = useQuery({
    queryKey: ['admin', 'analytics', 'hot-pages', start, end],
    queryFn: async () => {
      const r = await eduApi<{ list: HotPageItem[] }>(`/api/admin/analytics/hot-pages${qs()}`)
      return r.list ?? []
    },
  })
  const trendQ = useQuery({
    queryKey: ['admin', 'analytics', 'trend', start, end],
    queryFn: async () => {
      const r = await eduApi<{ list: TrendItem[] }>(`/api/admin/analytics/trend${qs()}`)
      return r.list ?? []
    },
  })
  const listQ = useQuery({
    queryKey: ['admin', 'analytics', 'list', start, end],
    queryFn: async () => {
      const r = await eduApi<{ list: EventRow[]; total: number }>(
        `/api/admin/analytics/events/list${qs()}&page=1&pageSize=15`,
      )
      return r ?? { list: [], total: 0 }
    },
  })

  const loading =
    summaryQ.isLoading || rankQ.isLoading || pagesQ.isLoading || trendQ.isLoading || listQ.isLoading
  const hasError =
    summaryQ.isError || rankQ.isError || pagesQ.isError || trendQ.isError || listQ.isError
  const summary = summaryQ.data as Partial<AnalyticsSummary> | undefined
  const rank = (rankQ.data ?? []) as EventRankItem[]
  const pages = (pagesQ.data ?? []) as HotPageItem[]
  const trend = (trendQ.data ?? []) as TrendItem[]
  // trend 数据保留供后续扩展(按天事件趋势图)
  const evList = (listQ.data as { list?: EventRow[] })?.list ?? []

  const maxRank = rank.length > 0 ? Math.max(...rank.map((r) => r.count)) : 1

  const columns: Column<EventRow>[] = [
    {
      key: 'c1',
      title: translate('colEvent'),
      render: (row) => (
        <>
          <span className={evColor(row.event)}>{evLabel(row.event)}</span>
        </>
      ),
    },
    {
      key: 'c2',
      title: translate('colLabel'),
      render: (row) => (
        <>
          {typeof row.properties?.label === 'string'
            ? row.properties.label
            : String(row.properties?.category ?? '')}
        </>
      ),
    },
    {
      key: 'c3',
      title: translate('colUser'),
      render: (row) => <>{row.userId ? String(row.userId).slice(0, 8) : translate('anonymous')}</>,
    },
    {
      key: 'c4',
      title: translate('colTime'),
      render: (row) => <>{formatDate(new Date(row.createdAt))}</>,
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <AdminPageHeading
          title={<>{translate('title')}</>}
          subtitle={translate('subtitle')}
          subtitleClassName="text-body text-muted-foreground"
        />
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className={`${inputCls} w-auto`}
          />
          <span className="text-muted-foreground">{translate('dateTo')}</span>
          <Input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className={`${inputCls} w-auto`}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              summaryQ.refetch()
              rankQ.refetch()
              pagesQ.refetch()
              trendQ.refetch()
              listQ.refetch()
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {translate('refresh')}
          </Button>
        </div>
      </div>

      {hasError && (
        <p className="flex items-center gap-1.5 text-label text-amber-600 dark:text-amber-500">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {translate('partialError')}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={translate('statTotal')}
          value={summaryQ.isError ? '—' : numFmt.format(summary?.summary?.totalEvents ?? 0)}
          icon={BarChart3}
          loading={summaryQ.isLoading}
        />
        <StatCard
          title={translate('statTypes')}
          value={summaryQ.isError ? '—' : numFmt.format(summary?.summary?.eventTypes ?? 0)}
          icon={MousePointerClick}
          loading={summaryQ.isLoading}
        />
        <StatCard
          title={translate('statToday')}
          value={summaryQ.isError ? '—' : numFmt.format(summary?.todayEvents ?? 0)}
          icon={RefreshCw}
          loading={summaryQ.isLoading}
        />
        <StatCard
          title={translate('statActive')}
          value={summaryQ.isError ? '—' : numFmt.format(summary?.summary?.uniqueUsers ?? 0)}
          icon={Users2}
          loading={summaryQ.isLoading}
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loading iconOnly size="md" className="h-5 w-5" />
          {translate('loading')}
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-body font-medium">{translate('rankTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {rankQ.isError ? (
                  <p className="py-6 text-center text-body text-muted-foreground">
                    {translate('rankError')}
                  </p>
                ) : (
                  rank.length === 0 && (
                    <p className="py-6 text-center text-body text-muted-foreground">
                      {translate('rankEmpty')}
                    </p>
                  )
                )}
                {rank.slice(0, 12).map((r) => (
                  <div key={r.event} className="space-y-1">
                    <div className="flex items-center justify-between text-body">
                      <span className={`font-medium ${evColor(r.event)}`}>{evLabel(r.event)}</span>
                      <span className="text-muted-foreground">
                        {translate('countUsers', { count: numFmt.format(r.count), users: numFmt.format(r.uniqueUsers) })}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-xs bg-muted">
                      <div
                        className="h-full rounded bg-primary/70"
                        style={{ width: `${(r.count / maxRank) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-body font-medium">{translate('pagesTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {pagesQ.isError ? (
                  <p className="py-6 text-center text-body text-muted-foreground">
                    {translate('pagesError')}
                  </p>
                ) : (
                  pages.length === 0 && (
                    <p className="py-6 text-center text-body text-muted-foreground">{translate('pagesEmpty')}</p>
                  )
                )}
                {pages.slice(0, 10).map((p, i) => (
                  <div
                    key={p.path}
                    className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-body"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="text-label font-semibold text-muted-foreground">
                        {i + 1}
                      </span>
                      <span className="truncate">{p.path}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">{translate('times', { count: numFmt.format(p.pv) })}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-body font-medium">{translate('trendTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                const byDay = new Map<string, number>()
                for (const t of trend) byDay.set(t.day, (byDay.get(t.day) ?? 0) + t.count)
                const days = Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]))
                const max = Math.max(1, ...days.map(([, c]) => c))
                if (trendQ.isError)
                  return (
                    <p className="py-4 text-center text-body text-muted-foreground">
                      {translate('trendError')}
                    </p>
                  )
                if (days.length === 0)
                  return (
                    <p className="py-4 text-center text-body text-muted-foreground">{translate('trendEmpty')}</p>
                  )
                return (
                  <div className="flex items-end gap-1.5" style={{ height: 80 }}>
                    {days.map(([day, count]) => (
                      <div
                        key={day}
                        className="group relative flex flex-1 flex-col items-center justify-end gap-1"
                      >
                        <span className="text-size-badge text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                          {count}
                        </span>
                        <div
                          className="w-full rounded-t bg-primary/60 transition-colors hover:bg-primary"
                          style={{ height: `${Math.max(4, (count / max) * 100)}%` }}
                        />
                        <span className="text-size-badge text-muted-foreground">
                          {day.slice(5)}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-body font-medium">{translate('recentTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable<EventRow>
                columns={columns}
                data={evList.slice(0, 10)}
                rowKey={(row, index) => String(row.id ?? index)}
                errorState={listQ.isError ? <>{translate('recentError')}</> : undefined}
                emptyState={<>{translate('recentEmpty')}</>}
                rowClassName="hover:bg-muted/30"
              />
            </CardContent>
          </Card>
        </>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠