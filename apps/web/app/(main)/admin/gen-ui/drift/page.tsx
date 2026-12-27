// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 表结构巡检页（第三十三轮）。
 *
 * 只读展示 API 进程内巡检的最近结果：已发布 spec 是否仍与来源表结构匹配。
 * 不提供“自动修复/自动下线/改表结构”的按钮；阻断项需要回到生成式 UI 管理台重新导入/发布。
 */
'use client'

import Link from 'next/link'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { Loading, Button } from '@ihui/ui-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Database,
  Play,
  RefreshCw,
  ShieldAlert,
  Table2,
} from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageShell } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'
import { DataTable, type Column } from '@/components/data/DataTable'
import {
  formatGenUiDuration as durationLabel,
  formatGenUiInterval as intervalLabel,
  formatGenUiTime as formatTime,
} from '../gen-ui-shared'

type DriftStatus = 'ok' | 'warning' | 'error' | 'unavailable'

interface DriftPatrolItem {
  specId: string
  table: string | null
  status: DriftStatus
  blocking: boolean
  issueCount: number
  errors: string[]
  warnings: string[]
  specColumns: number
  tableColumns: number
  message: string
}

interface DriftPatrolState {
  version: 1
  checkedAt: string
  durationMs: number
  trigger: 'scheduler' | 'manual'
  databasePages: number
  applicable: number
  okCount: number
  warningCount: number
  errorCount: number
  unavailableCount: number
  blockingCount: number
  issueCount: number
  items: DriftPatrolItem[]
  error: string | null
}

interface DriftPatrolStatus {
  enabled: boolean
  intervalMs: number
  last: DriftPatrolState | null
}

const STATUS_META: Record<DriftStatus, { labelKey: string; className: string; dotClassName: string }> =
  {
    ok: {
      labelKey: 'statusOk',
      className: 'bg-emerald-50 text-emerald-700',
      dotClassName: 'bg-emerald-500',
    },
    warning: {
      labelKey: 'statusWarning',
      className: 'bg-amber-50 text-amber-700',
      dotClassName: 'bg-amber-500',
    },
    error: {
      labelKey: 'statusError',
      className: 'border-line-danger bg-red-50 text-red-700',
      dotClassName: 'bg-red-500',
    },
    unavailable: {
      labelKey: 'statusUnavailable',
      className: 'bg-orange-50 text-orange-700',
      dotClassName: 'bg-orange-500',
    },
  }

export default function GenUiDriftPage() {
  const t = useTranslations('admin.genUiDrift')
  const [issuesOnly, setIssuesOnly] = useState(false)
  const patrolQuery = useQuery({
    queryKey: ['gen-ui-drift-patrol'],
    queryFn: () =>
      apiOrThrow<DriftPatrolStatus>('/api/gen-ui/drift/patrol', {
        fallbackError: t('fetchError'),
      }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })
  const runPatrol = useMutation({
    mutationFn: () =>
      apiOrThrow<DriftPatrolState>('/api/gen-ui/drift/patrol/run', {
        method: 'POST',
        fallbackError: t('runError'),
      }),
    onSuccess: () => {
      void patrolQuery.refetch()
    },
  })

  const patrol = patrolQuery.data
  const last = patrol?.last
  const items = useMemo(() => {
    const list = last?.items ?? []
    return issuesOnly ? list.filter((item) => item.status !== 'ok') : list
  }, [issuesOnly, last?.items])
  const firstBlocking = last?.items.find((item) => item.blocking)
  const firstUnavailable = last?.items.find((item) => item.status === 'unavailable')

  const columns: Column<DriftPatrolItem>[] = [
    {
      key: 'specId',
      title: 'specId',
      render: (item) => (
        <span className="block max-w-[220px] break-all font-mono text-label">{item.specId}</span>
      ),
    },
    {
      key: 'table',
      title: t('colTable'),
      render: (item) => (
        <span className="text-label text-muted-foreground">{item.table ?? '—'}</span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) => {
        const meta = STATUS_META[item.status]
        return (
          <span
            data-testid="gen-ui-drift-patrol-status"
            className={cn(
              'inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-caption',
              meta.className,
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotClassName)} />
            {t(meta.labelKey)}
          </span>
        )
      },
    },
    {
      key: 'blocking',
      title: t('colBlocking'),
      render: (item) =>
        item.blocking ? (
          <span className="text-label font-medium text-red-700">{t('blockingYes')}</span>
        ) : (
          <span className="text-label text-muted-foreground">—</span>
        ),
    },
    {
      key: 'issueCount',
      title: t('colIssueCount'),
      render: (item) => <span className="text-label text-muted-foreground">{item.issueCount}</span>,
    },
    {
      key: 'message',
      title: t('colMessage'),
      render: (item) => (
        <span className="block max-w-[420px] text-label leading-5 text-muted-foreground">
          {item.message}
          {item.issueCount > 1 && (
            <span className="ml-1 text-muted-foreground/80">{t('moreIssues', { count: item.issueCount - 1 })}</span>
          )}
        </span>
      ),
    },
  ]

  return (
    <PageShell adminSurface padded={false} back={false} className="w-full space-y-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/admin/gen-ui"
            className="font-[weight:inherit] mb-2 inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('backAdmin')}
          </Link>
          <AdminPageTitle>{t('title')}</AdminPageTitle>
          <p className="text-body text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>
        <Button
          variant="outline"
          type="button"
          onClick={() => void patrolQuery.refetch()}
          disabled={patrolQuery.isFetching}
          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-line-container px-3 py-1.5 text-body text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          {patrolQuery.isFetching ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {t('refresh')}
        </Button>
      </div>

      <section
        data-testid="gen-ui-drift-patrol"
        className={cn(
          'rounded-lg border border-line-container bg-shell-panel p-4',
          last?.blockingCount || last?.unavailableCount || last?.error
            ? 'border-line-danger'
            : last?.warningCount
              ? ''
              : 'border-line-container',
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 section-title-sm">
                <Clock className="h-4 w-4 text-muted-foreground" />
                {t('autoPatrol')}
              </h2>
              <span className="inline-flex rounded-md border border-line-container bg-muted px-2 py-0.5 text-caption text-muted-foreground">
                {patrolQuery.isLoading
                  ? t('reading')
                  : patrol?.enabled
                    ? t('everyInterval', { interval: intervalLabel(patrol.intervalMs, t) })
                    : t('disabled')}
              </span>
            </div>
            <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
              {t('autoPatrolHint')}
            </p>
          </div>
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-drift-patrol-run"
            onClick={() => runPatrol.mutate()}
            disabled={runPatrol.isPending}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-line-container px-3 py-1.5 text-body text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            {runPatrol.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {runPatrol.isPending ? t('patrolling') : t('runNow')}
          </Button>
        </div>

        {last ? (
          <div
            data-testid="gen-ui-drift-patrol-last"
            className="font-[weight:inherit] mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-label text-muted-foreground"
          >
            <span>{t('lastChecked', { time: formatTime(last.checkedAt) })}</span>
            <span>{t(last.trigger === 'manual' ? 'triggerManual' : 'triggerScheduled')}</span>
            <span>{t('duration', { duration: durationLabel(last.durationMs) })}</span>
            <span className="text-foreground">
              {t('statsLine', { pages: last.databasePages, applicable: last.applicable, ok: last.okCount, blocking: last.blockingCount, warning: last.warningCount, unavailable: last.unavailableCount })}
            </span>
          </div>
        ) : (
          <p className="font-[weight:inherit] mt-3 pt-3 text-label text-muted-foreground">
            {t('noRecord')}
          </p>
        )}

        {last?.error && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-line-danger bg-red-50 px-3 py-2 text-label text-red-700">
            {t('patrolFailed', { error: last.error })}
          </p>
        )}

        {last && !last.error && last.blockingCount > 0 && (
          <div
            data-testid="gen-ui-drift-patrol-alert"
            className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md border border-line-danger bg-red-50 px-3 py-2 text-label text-red-700"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{t('blockingAlert', { count: last.blockingCount })}</p>
              {firstBlocking && (
                <p className="mt-0.5 leading-5">
                  {firstBlocking.specId} · {firstBlocking.table ?? t('tableMissing')}：
                  {firstBlocking.message}
                </p>
              )}
            </div>
          </div>
        )}

        {last && !last.error && last.blockingCount === 0 && last.unavailableCount > 0 && (
          <div
            data-testid="gen-ui-drift-patrol-alert"
            className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md bg-orange-50 px-3 py-2 text-label text-orange-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{t('unavailableAlert', { count: last.unavailableCount })}</p>
              {firstUnavailable && (
                <p className="mt-0.5 leading-5">
                  {firstUnavailable.specId} · {firstUnavailable.message}
                </p>
              )}
            </div>
          </div>
        )}

        {last &&
          !last.error &&
          last.blockingCount === 0 &&
          last.unavailableCount === 0 &&
          last.warningCount > 0 && (
            <div
              data-testid="gen-ui-drift-patrol-warning"
              className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-label text-amber-700"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{t('warningAlert', { count: last.warningCount })}</p>
            </div>
          )}

        {runPatrol.isError && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-line-danger bg-red-50 px-3 py-2 text-label text-red-700">
            {t('manualRunFailed', { error: toFriendlyOr(runPatrol.error, t('unknownError')) })}
          </p>
        )}
      </section>

      {patrolQuery.isError && (
        <div className="font-[weight:inherit] rounded-lg border border-line-danger bg-red-50 px-4 py-6 text-body text-red-700">
          {t('loadFailed', { error: toFriendlyOr(patrolQuery.error, t('unknownError')) })}
        </div>
      )}

      {last?.items.length ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Database className="h-3.5 w-3.5" />
                {t('cardPublished')}
              </div>
              <p className="mt-2 text-display font-semibold">{last.databasePages}</p>
            </div>
            <div className="rounded-lg bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Table2 className="h-3.5 w-3.5" />
                {t('cardApplicable')}
              </div>
              <p className="mt-2 text-display font-semibold">{last.applicable}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('cardPassed')}
              </div>
              <p className="mt-2 text-display font-semibold text-emerald-700">{last.okCount}</p>
            </div>
            <div
              className={cn(
                'rounded-lg border border-line-container p-4',
                last.blockingCount || last.unavailableCount
                  ? 'border-line-danger bg-red-50'
                  : last.warningCount
                    ? 'bg-amber-50'
                    : 'border-line-container bg-shell-panel',
              )}
            >
              <div
                className={cn(
                  'font-[weight:inherit] flex items-center gap-2 text-label',
                  last.blockingCount || last.unavailableCount
                    ? 'text-red-700'
                    : last.warningCount
                      ? 'text-amber-700'
                      : 'text-muted-foreground',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {t('cardAttention')}
              </div>
              <p
                className={cn(
                  'mt-2 text-display font-semibold',
                  last.blockingCount || last.unavailableCount
                    ? 'text-red-700'
                    : last.warningCount
                      ? 'text-amber-700'
                      : 'text-foreground',
                )}
              >
                {last.issueCount}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-line-container bg-shell-panel">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <h2 className="section-title-sm">{t('detailTitle')}</h2>
                <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground">
                  {t('detailMeta', { time: formatTime(last.checkedAt), count: last.items.length })}
                </p>
              </div>
              <label className="font-[weight:inherit] inline-flex items-center gap-2 text-label text-muted-foreground">
                <input
                  type="checkbox"
                  checked={issuesOnly}
                  onChange={(event) => setIssuesOnly(event.target.checked)}
                  className="h-3.5 w-3.5"
                />
                {t('issuesOnly')}
              </label>
            </div>
            <DataTable<DriftPatrolItem>
              columns={columns}
              data={items}
              rowKey={(item) => item.specId}
              emptyState={t('emptyFiltered')}
              rowClassName="even:bg-muted/30"
            />
          </section>
        </>
      ) : (
        !patrolQuery.isLoading &&
        !patrolQuery.isError && (
          <div className="font-[weight:inherit] rounded-lg bg-shell-panel px-4 py-8 text-body text-muted-foreground">
            {t('emptyResultA')}{' '}
            <code className="font-mono">gen.&lt;table&gt;.list</code>
            {t('emptyResultB')}
          </div>
        )
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠