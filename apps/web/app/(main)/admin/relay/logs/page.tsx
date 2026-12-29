// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClassCompactAuto } from '@/lib/form-styles'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Clock, Coins, Download, FileText } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ObservabilityPanel } from '../insights/components/observability-panel'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { LogDetailDialog } from './LogDetailDialog'
import { createDateFormatter } from '@/lib/date-format'
import { createNumberFormatter } from '@/lib/format'

const PAGE_SIZE = 20

type LogScope = 'all' | 'external' | 'internal'

interface LogRow {
  /** llm_call_logs.id 是 uuid 主键(旧标注 number 是笔误:详情面要拿它拼 URL) */
  id: string
  userId: string
  model: string
  promptTokens: number
  completionTokens: number
  totalTokens: number
  latencyMs: number
  status: 'success' | 'error'
  errorMessage: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
  username: string | null
  email: string | null
}
interface ListData {
  list: LogRow[]
  total: number
  page: number
  pageSize: number
}
interface StatsRow {
  groupKey: string
  callCount: number
  totalTokens: number
  promptTokens: number
  completionTokens: number
  successCount: number
  errorCount: number
  avgLatencyMs: number
  totalCostCents: number
}
interface StatsData {
  groupBy: 'model' | 'day' | 'user'
  rows: StatsRow[]
}

export default function AdminRelayLogsPage() {
  const locale = useLocale()
  const t = useTranslations('relayLogs')
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [model, setModel] = React.useState('')
  const [status, setStatus] = React.useState<'all' | 'success' | 'error'>('all')
  const [scope, setScope] = React.useState<LogScope>('all')
  const [startDate, setStartDate] = React.useState('')
  const [endDate, setEndDate] = React.useState('')
  const [groupBy, setGroupBy] = React.useState<'model' | 'day' | 'user'>('model')
  /** 打开详情抽屉的行 id(null = 关闭) */
  const [detailId, setDetailId] = React.useState<string | null>(null)

  const filterQs = React.useMemo(() => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (model) p.set('model', model)
    if (status !== 'all') p.set('status', status)
    if (scope !== 'all') p.set('scope', scope)
    if (startDate) p.set('startDate', startDate)
    if (endDate) p.set('endDate', endDate)
    return p.toString()
  }, [search, model, status, scope, startDate, endDate])

  const qs = React.useMemo(() => {
    const p = new URLSearchParams(filterQs)
    p.set('page', String(page))
    p.set('pageSize', String(PAGE_SIZE))
    return p.toString()
  }, [page, filterQs])

  const exportHref = `/api/admin/export/relay-logs.csv${filterQs ? `?${filterQs}` : ''}`

  const statsQs = React.useMemo(() => {
    const p = new URLSearchParams({ groupBy })
    if (startDate) p.set('startDate', startDate)
    if (endDate) p.set('endDate', endDate)
    return p.toString()
  }, [groupBy, startDate, endDate])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'relay', 'logs', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/logs?${qs}`)
      return unwrapApiResult(r)
    },
  })

  const {
    data: statsData,
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ['admin', 'relay', 'logs', 'stats', statsQs],
    queryFn: async () => {
      const r = await fetchApi<StatsData>(`/api/admin/relay/logs/stats?${statsQs}`)
      return unwrapApiResult(r)
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const fmt = createDateFormatter(locale, 'shortDateTime')
  const numFmt = createNumberFormatter(locale)
  const statsRows = statsData?.rows ?? []
  const totalCalls = statsRows.reduce((s, r) => s + r.callCount, 0)
  const totalTokens = statsRows.reduce((s, r) => s + r.totalTokens, 0)
  const totalCostCents = statsRows.reduce((s, r) => s + r.totalCostCents, 0)

  const statsColumns: Column<StatsRow>[] = [
    {
      key: 'groupKey',
      title: t('colGroup'),
      render: (r) => <span className="font-medium">{r.groupKey}</span>,
    },
    {
      key: 'callCount',
      title: t('colCalls'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{numFmt.format(r.callCount)}</span>,
    },
    {
      key: 'totalTokens',
      title: 'Tokens',
      align: 'right',
      render: (r) => <span className="tabular-nums">{numFmt.format(r.totalTokens)}</span>,
    },
    {
      key: 'successCount',
      title: t('colSuccess'),
      align: 'right',
      render: (r) => (
        <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
          {numFmt.format(r.successCount)}
        </span>
      ),
    },
    {
      key: 'errorCount',
      title: t('colFailed'),
      align: 'right',
      render: (r) => (
        <span className="tabular-nums text-red-600 dark:text-red-400">
          {numFmt.format(r.errorCount)}
        </span>
      ),
    },
    {
      key: 'avgLatencyMs',
      title: t('colAvgLatency'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{numFmt.format(r.avgLatencyMs)}</span>,
    },
    {
      key: 'totalCostCents',
      title: t('colCost'),
      align: 'right',
      render: (r) => <span className="tabular-nums">{(r.totalCostCents / 100).toFixed(4)}</span>,
    },
  ]

  const columns: Column<LogRow>[] = [
    {
      key: 'createdAt',
      title: t('colTime'),
      render: (l) => (
        <span className="text-label text-muted-foreground">
          {fmt.format(new Date(l.createdAt))}
        </span>
      ),
    },
    {
      key: 'user',
      title: t('colUser'),
      render: (l) => (
        <div>
          <div className="text-label">{l.username ?? l.userId.slice(0, 8)}</div>
          {l.email && <div className="text-size-badge text-muted-foreground">{l.email}</div>}
        </div>
      ),
    },
    {
      key: 'model',
      title: t('colModel'),
      render: (l) => <span className="text-label">{l.model}</span>,
    },
    {
      key: 'tokens',
      title: 'Tokens',
      align: 'right',
      render: (l) => (
        <div className="text-label tabular-nums">
          {numFmt.format(l.totalTokens)}
          <div className="text-size-badge text-muted-foreground">
            {l.promptTokens}/{l.completionTokens}
          </div>
        </div>
      ),
    },
    {
      key: 'latencyMs',
      title: t('colLatency'),
      align: 'right',
      render: (l) => <span className="text-label tabular-nums">{l.latencyMs}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (l) => (
        <StatusPill
          className={`    ${
            l.status === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-red-500/10 text-red-600 dark:text-red-400'
          }`}
        >
          {l.status === 'success' ? t('statusSuccess') : t('statusError')}
        </StatusPill>
      ),
    },
    {
      key: 'errorMessage',
      title: t('colError'),
      render: (l) => (
        <span className="text-label text-red-600 dark:text-red-400">{l.errorMessage ?? '-'}</span>
      ),
    },
    {
      key: 'action',
      title: t('colAction'),
      align: 'right',
      render: (l) => (
        <div className="flex items-center justify-end">
          <Tooltip content={t('viewDetailTooltip')}>
            <span className="inline-flex">
              <Button size="icon-2xs" variant="ghost" onClick={() => setDetailId(l.id)}>
                <Eye className="h-4 w-4" />
                <span className="sr-only">{t('viewDetailAria')}</span>
              </Button>
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading icon={FileText} title={t('title')} subtitle={t('subtitle')} />

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
              <span className="min-w-0 truncate">{t('rangeCalls')}</span>
              <Clock className="h-4 w-4 shrink-0 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : statsError ? (
              <div className="text-display font-bold text-muted-foreground">—</div>
            ) : (
              <div className="text-display font-bold tabular-nums">{numFmt.format(totalCalls)}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
              <span className="min-w-0 truncate">{t('rangeTokens')}</span>
              <Coins className="h-4 w-4 shrink-0 text-amber-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : statsError ? (
              <div className="text-display font-bold text-muted-foreground">—</div>
            ) : (
              <div className="text-display font-bold tabular-nums">
                {numFmt.format(totalTokens)}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
              <span className="min-w-0 truncate">{t('rangeCost')}</span>
              <Coins className="h-4 w-4 shrink-0 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : statsError ? (
              <div className="text-display font-bold text-muted-foreground">—</div>
            ) : (
              <div className="text-display font-bold tabular-nums">
                {(totalCostCents / 100).toFixed(2)}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="max-w-xs flex-1"
        />
        <Input
          value={model}
          onChange={(e) => {
            setPage(1)
            setModel(e.target.value)
          }}
          placeholder={t('modelPlaceholder')}
          className="h-8 w-40 text-label"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | 'success' | 'error')
          }}
        >
          <SelectTrigger className={selectClassCompactAuto} aria-label={t('colStatus')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatus')}</SelectItem>
            <SelectItem value="success">{t('statusSuccess')}</SelectItem>
            <SelectItem value="error">{t('statusError')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={scope}
          onValueChange={(v) => {
            setPage(1)
            setScope(v as LogScope)
          }}
        >
          <SelectTrigger className={selectClassCompactAuto} aria-label={t('colScope')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('scopeAll')}</SelectItem>
            <SelectItem value="external">{t('scopeExternal')}</SelectItem>
            <SelectItem value="internal">{t('scopeInternal')}</SelectItem>
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="h-8 w-36 text-label"
          aria-label={t('startDate')}
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="h-8 w-36 text-label"
          aria-label={t('endDate')}
        />
        <Button variant="outline" size="sm" asChild>
          <a href={exportHref} download>
            <Download className="h-4 w-4" />
            {t('exportCsv')}
          </a>
        </Button>
      </div>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-label font-medium uppercase text-muted-foreground">
            {t('aggregateStats')}
          </h3>
          <Select value={groupBy} onValueChange={(v) => setGroupBy(v as 'model' | 'day' | 'user')}>
            <SelectTrigger className={selectClassCompactAuto} aria-label={t('colGroup')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="model">{t('groupModel')}</SelectItem>
              <SelectItem value="day">{t('groupDay')}</SelectItem>
              <SelectItem value="user">{t('groupUser')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {statsError ? (
          <ErrorState
            message={t('statsFailed')}
            hint={toUserFriendlyMessage(statsError)}
            onRetry={() => void refetchStats()}
            retryLabel={t('retry')}
            dense
          />
        ) : (
          <DataTable
            columns={statsColumns}
            data={statsRows}
            rowKey={(r) => r.groupKey}
            loading={statsLoading}
            loadingRows={3}
            emptyState={<span className="text-muted-foreground">{t('noData')}</span>}
            maxHeight={360}
          />
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-label font-medium uppercase text-muted-foreground">
          {t('callDetails')}
        </h3>
        {error ? (
          <ErrorState
            message={t('listFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : (
          <DataTable
            columns={columns}
            data={list}
            rowKey={(l) => l.id}
            loading={isLoading}
            loadingRows={8}
            emptyState={<span className="text-muted-foreground">{t('noData')}</span>}
            pagination={{ page, pageSize: PAGE_SIZE, total }}
            onPageChange={setPage}
          />
        )}
      </section>

      <LogDetailDialog logId={detailId} onOpenChange={(open) => !open && setDetailId(null)} />
  <ObservabilityPanel />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
