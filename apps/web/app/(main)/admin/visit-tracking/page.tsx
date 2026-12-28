// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle, Eye } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { bizDaysAgoKey as daysAgo } from '@/lib/biz-day'
import { useQuery } from '@tanstack/react-query'
import { MapPin, RefreshCw, Search, Users } from 'lucide-react'
import { eduApi, buildQs } from '@/lib/edu'
import { CHART_ORANGE } from '@ihui/design-tokens'
import { StatCard } from '@/components/data'
import { BarChart } from '@/components/charts'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable, type Column } from '@/components/data/DataTable'
import { TruncatedText, ListPager, AdminPageContainer, AdminPageTitle } from '@/components/common'
import { useDebounce } from '@/hooks/use-debounce'

interface VisitStats {
  pv?: number
  uv?: number
  ipCount?: number
  memberCount?: number
  [k: string]: unknown
}
interface TrendItem {
  visitDate?: string
  date?: string
  pv?: number
  uv?: number
  [k: string]: unknown
}
interface VisitRow {
  id?: string | number
  ip?: string
  ipCityName?: string
  city?: string
  url?: string
  referer?: string
  userAgent?: string
  visitDate?: string
  createTime?: string
  [k: string]: unknown
}
interface PageList<T> {
  list?: T[]
  total?: number
}
interface PageUsageRow {
  url: string
  scope: 'public' | 'admin' | 'auth'
  platform: 'web' | 'rn' | 'mp' | 'ex'
  pv: number
  uv: number
}

type VisitScope = 'public' | 'admin' | 'auth' | 'all'
const SCOPE_OPTIONS: Array<{ value: VisitScope; labelKey: string }> = [
  { value: 'public', labelKey: 'scopePublic' },
  { value: 'admin', labelKey: 'scopeAdmin' },
  { value: 'auth', labelKey: 'scopeAuth' },
  { value: 'all', labelKey: 'scopeAll' },
]
/** 端筛选:与 /ops-wallboard 的 platformSplit 同一分桶(web 裸路径 / rn / mp / ex 前缀)。 */
type VisitPlatform = 'all' | 'web' | 'rn' | 'mp' | 'ex'
const PLATFORM_OPTIONS: Array<{ value: VisitPlatform; labelKey: string }> = [
  { value: 'all', labelKey: 'platformAll' },
  { value: 'web', labelKey: 'platformWeb' },
  { value: 'rn', labelKey: 'platformRn' },
  { value: 'mp', labelKey: 'platformMp' },
  { value: 'ex', labelKey: 'platformEx' },
]
const SCOPE_LABEL_KEY: Record<PageUsageRow['scope'], string> = {
  public: 'scopePublic',
  admin: 'scopeAdmin',
  auth: 'badgeLogin',
}
const SCOPE_BADGE_CLASS: Record<PageUsageRow['scope'], string> = {
  public: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  admin: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  auth: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
}
/** 端徽章:与上面端筛选项同一套分桶(前缀判据在服务端 classifyVisitPlatform)。 */
const PLATFORM_LABEL_KEY: Record<PageUsageRow['platform'], string> = {
  web: 'platformWeb',
  rn: 'platformRn',
  mp: 'platformMp',
  ex: 'platformEx',
}
const PLATFORM_BADGE_CLASS: Record<PageUsageRow['platform'], string> = {
  web: 'bg-muted text-foreground',
  rn: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  mp: 'bg-green-500/10 text-green-700 dark:text-green-400',
  ex: 'bg-orange-500/10 text-orange-700 dark:text-orange-400',
}

const inputCls =
  'h-9 rounded-md border border-line-container bg-transparent px-3 text-sm shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

export default function VisitTrackingPage() {
  const translate = useTranslations('admin.visitTracking')
  const [start, setStart] = React.useState(daysAgo(7))
  const [end, setEnd] = React.useState(daysAgo(0))
  const [keyword, setKeyword] = React.useState('')
  const debouncedKeyword = useDebounce(keyword, 300)
  const [page, setPage] = React.useState(1)
  const [scope, setScope] = React.useState<VisitScope>('public')
  const [platform, setPlatform] = React.useState<VisitPlatform>('all')
  const [sort, setSort] = React.useState<'pv' | 'uv'>('pv')
  const pageSize = 15

  const qs = buildQs({ startTime: start, endTime: end, scope })
  const listQs = buildQs({
    startTime: start,
    endTime: end,
    scope,
    url: debouncedKeyword || undefined,
    page,
    pageSize,
  })

  React.useEffect(() => {
    setPage(1)
  }, [debouncedKeyword])

  const {
    data: statsResp,
    isLoading: ls,
    isError: statsError,
  } = useQuery({
    queryKey: ['visit-tracking', 'stats', start, end],
    queryFn: () => eduApi<{ summary: VisitStats }>(`/api/admin/visit-tracking/summary${qs}`),
  })
  const {
    data: pvTrend,
    isLoading: lt,
    isError: pvError,
  } = useQuery({
    queryKey: ['visit-tracking', 'pv', start, end],
    queryFn: () => eduApi<{ list: TrendItem[] }>(`/api/admin/visit-tracking/day/pv/list${qs}`),
  })
  const { data: uvTrend, isError: uvError } = useQuery({
    queryKey: ['visit-tracking', 'uv', start, end],
    queryFn: () => eduApi<{ list: TrendItem[] }>(`/api/admin/visit-tracking/day/uv/list${qs}`),
  })
  const {
    data: listData,
    isLoading: ll,
    isError: listError,
  } = useQuery({
    queryKey: ['visit-tracking', 'list', start, end, scope, debouncedKeyword, page],
    queryFn: () => eduApi<PageList<VisitRow>>(`/api/admin/visit-tracking/log/list${listQs}`),
  })
  const {
    data: pageUsage,
    isLoading: lp,
    isError: pageError,
  } = useQuery({
    queryKey: ['visit-tracking', 'pages', start, end, scope, platform, sort],
    queryFn: () =>
      eduApi<{ list: PageUsageRow[]; total: number; totalPv: number }>(
        `/api/admin/visit-tracking/stats/page${buildQs({
          startTime: start,
          endTime: end,
          scope,
          platform,
          sort,
          page: 1,
          pageSize: 10,
        })}`,
      ),
  })

  const trendArr = React.useMemo(() => {
    const pvList = pvTrend?.list ?? []
    const uvList = uvTrend?.list ?? []
    const uvMap = new Map(uvList.map((u) => [u.visitDate ?? u.date ?? '', u.uv ?? 0]))
    return pvList.map((p) => ({
      visitDate: p.visitDate ?? p.date,
      pv: p.pv ?? 0,
      uv: uvMap.get(p.visitDate ?? p.date ?? '') ?? 0,
    }))
  }, [pvTrend, uvTrend])
  const stats = statsResp?.summary
  const trendLabels = trendArr.map((t) => (t.visitDate ?? '').slice(5))
  const pvSeries = trendArr.map((t) => Number(t.pv ?? 0))
  const uvSeries = trendArr.map((t) => Number(t.uv ?? 0))

  const list = listData?.list ?? []
  const total = listData?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const cards = [
    { title: translate('totalPv'), value: stats?.pv ?? 0, icon: Eye, loading: ls },
    { title: translate('totalUv'), value: stats?.uv ?? 0, icon: Users, loading: ls },
    { title: translate('ipCount'), value: stats?.ipCount ?? 0, icon: MapPin, loading: ls },
    {
      title: translate('memberCount'),
      value: stats?.memberCount ?? 0,
      icon: RefreshCw,
      loading: ls,
    },
  ]
  const trendError = pvError || uvError
  const hasError = statsError || trendError || listError || pageError

  function setRecent(days: number) {
    setStart(daysAgo(days))
    setEnd(daysAgo(0))
    setPage(1)
  }
  function refreshAll() {
    setPage(1)
  }

  const columns: Column<PageUsageRow>[] = [
    {
      key: 'c1',
      title: translate('colPage'),
      render: (row) => (
        <>
          <TruncatedText value={row.url} className="max-w-[320px]" />
        </>
      ),
    },
    {
      key: 'c2',
      title: translate('colScope'),
      render: (row) => (
        <>
          <span
            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-label font-medium ${SCOPE_BADGE_CLASS[row.scope]}`}
          >
            {translate(SCOPE_LABEL_KEY[row.scope])}
          </span>
        </>
      ),
    },
    {
      key: 'c3',
      title: translate('colPlatform'),
      render: (row) => (
        <>
          <span
            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-label font-medium ${PLATFORM_BADGE_CLASS[row.platform]}`}
          >
            {translate(PLATFORM_LABEL_KEY[row.platform])}
          </span>
        </>
      ),
    },
    {
      key: 'c4',
      title: 'PV',
      align: 'right',
      render: (row) => <>{row.pv}</>,
    },
    {
      key: 'c5',
      title: 'UV',
      align: 'right',
      render: (row) => <>{row.uv}</>,
    },
    {
      key: 'c6',
      title: translate('colSharePv'),
      render: (row) => {
        const pct = pageUsage && pageUsage.totalPv > 0 ? (row.pv / pageUsage.totalPv) * 100 : 0
        return (
          <>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-md bg-muted">
                <div className="h-full rounded-md bg-primary/60" style={{ width: `${pct}%` }} />
              </div>
              <span className="w-12 text-right text-label tabular-nums text-muted-foreground">
                {pct.toFixed(1)}%
              </span>
            </div>
          </>
        )
      },
    },
  ]

  const columns2: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: translate('colIp'),
      render: (row) => <>{row.ip ?? '-'}</>,
    },
    {
      key: 'c2',
      title: translate('colCity'),
      render: (row) => <>{row.ipCityName ?? row.city ?? '-'}</>,
    },
    {
      key: 'c3',
      title: translate('colPath'),
      render: (row) => (
        <>
          <TruncatedText value={row.url ?? '-'} className="max-w-[220px]" />
        </>
      ),
    },
    {
      key: 'c4',
      title: translate('colReferer'),
      render: (row) => <>{row.referer ?? '-'}</>,
    },
    {
      key: 'c5',
      title: translate('colVisitDate'),
      render: (row) => <>{row.visitDate ?? row.createTime ?? '-'}</>,
    },
  ]

  return (
    <AdminPageContainer>
      <header className="space-y-1">
        <AdminPageTitle>{translate('title')}</AdminPageTitle>
        <p className="text-label text-muted-foreground">{translate('desc')}</p>
      </header>

      {hasError && (
        <p className="flex items-center gap-1.5 text-label text-amber-600 dark:text-amber-500">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {translate('partialError')}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body text-muted-foreground">{translate('dateRange')}</span>
        <Input
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className={`${inputCls} w-40`}
        />
        <span className="text-body text-muted-foreground">{translate('to')}</span>
        <Input
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className={`${inputCls} w-40`}
        />
        <Button size="sm" onClick={refreshAll}>
          {translate('query')}
        </Button>
        <Button variant="outline" size="sm" onClick={() => setRecent(7)}>
          {translate('last7')}
        </Button>
        <Button variant="outline" size="sm" onClick={() => setRecent(30)}>
          {translate('last30')}
        </Button>
        <span className="ml-2 text-body text-muted-foreground">{translate('scopeFilter')}</span>
        {SCOPE_OPTIONS.map((o) => (
          <Button
            key={o.value}
            size="sm"
            variant={scope === o.value ? 'default' : 'outline'}
            onClick={() => {
              setScope(o.value)
              setPage(1)
            }}
          >
            {translate(o.labelKey)}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {cards.map((c) => (
          <StatCard
            key={c.title}
            title={c.title}
            value={c.loading || statsError ? '—' : c.value}
            icon={c.icon}
            loading={c.loading}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        {(
          [
            { title: translate('pvTrend'), series: pvSeries, color: 'var(--primary)' },
            { title: translate('uvTrend'), series: uvSeries, color: CHART_ORANGE },
          ] as const
        ).map((c) => (
          <Card key={c.title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{c.title}</CardTitle>
            </CardHeader>
            <CardContent>
              {lt ? (
                <div className="flex items-center justify-center py-10 text-muted-foreground">
                  <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
                  {translate('loading')}
                </div>
              ) : trendError ? (
                <p className="py-10 text-center text-body text-muted-foreground">
                  {translate('trendUnavailable')}
                </p>
              ) : c.series.length ? (
                <BarChart data={c.series} xAxis={trendLabels} height={240} color={c.color} />
              ) : (
                <p className="py-10 text-center text-body text-muted-foreground">
                  {translate('noData')}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <CardTitle className="text-base">{translate('topPages')}</CardTitle>
            <div className="flex flex-wrap items-center gap-1">
              {PLATFORM_OPTIONS.map((o) => (
                <Button
                  key={o.value}
                  size="sm"
                  variant={platform === o.value ? 'default' : 'outline'}
                  onClick={() => setPlatform(o.value)}
                >
                  {translate(o.labelKey)}
                </Button>
              ))}
              <span className="mx-1 text-label text-muted-foreground">{translate('sort')}</span>
              {(
                [
                  { value: 'pv' as const, label: translate('sortPv') },
                  { value: 'uv' as const, label: translate('sortUv') },
                ] as const
              ).map((o) => (
                <Button
                  key={o.value}
                  size="sm"
                  variant={sort === o.value ? 'default' : 'outline'}
                  onClick={() => setSort(o.value)}
                >
                  {o.label}
                </Button>
              ))}
            </div>
            {pageUsage && (
              <span className="text-label text-muted-foreground">
                {translate('usageSummary', { pages: pageUsage.total, pv: pageUsage.totalPv })}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {lp ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {translate('loading')}
            </div>
          ) : pageError ? (
            <p className="py-10 text-center text-body text-muted-foreground">
              {translate('pageUsageUnavailable')}
            </p>
          ) : (pageUsage?.list.length ?? 0) === 0 ? (
            <p className="py-10 text-center text-body text-muted-foreground">
              {translate('noData')}
            </p>
          ) : (
            <DataTable<NonNullable<typeof pageUsage>['list'][number]>
              columns={columns}
              data={pageUsage?.list ?? []}
              rowKey={(row, index) => String(row.url ?? index)}
              rowClassName="hover:bg-muted/30"
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">{translate('details')}</CardTitle>
            <div className="flex items-center gap-2">
              <SearchInput
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && refreshAll()}
                placeholder={translate('searchPlaceholder')}
                className={`${inputCls} w-56`}
              />
              <Button size="sm" variant="outline" onClick={refreshAll}>
                <Search className="h-4 w-4" />
                {translate('search')}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable<(typeof list)[number]>
            columns={columns2}
            data={list}
            rowKey={(row, i) => String(row.id ?? i)}
            loading={ll}
            errorState={listError ? <>{translate('detailsUnavailable')}</> : undefined}
            emptyState={<>{translate('noData')}</>}
            rowClassName="hover:bg-muted/30"
          />
          {totalPages > 1 && (
            <div className="mt-3">
              <ListPager
                summary=""
                page={page}
                totalPages={totalPages}
                pageLabel={`${page} / ${totalPages}`}
                prevLabel={translate('prev')}
                nextLabel={translate('next')}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => p + 1)}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
