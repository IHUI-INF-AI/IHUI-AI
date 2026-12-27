// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
  BookOpen,
  Clock,
  Database,
  Play,
  RefreshCw,
  ShieldCheck,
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

type LedgerStatus = 'ok' | 'missing' | 'corrupt' | 'ahead' | 'behind' | 'mismatch'

interface LedgerOverviewItem {
  specId: string | null
  eventCount: number
  ledgerEntries: number
  latestEventVersion: number | null
  latestLedgerVersion: number | null
  latestLedgerAt: string | null
  status: LedgerStatus
  message: string
  corruptFile: boolean
}

interface LedgerOverview {
  generatedAt: string
  ledgerFiles: number
  databasePages: number
  total: number
  okCount: number
  issueCount: number
  items: LedgerOverviewItem[]
}

interface PatrolIssue {
  specId: string | null
  status: LedgerStatus
  message: string
}

interface PatrolState {
  version: 1
  checkedAt: string
  durationMs: number
  trigger: 'scheduler' | 'manual'
  databasePages: number
  ledgerFiles: number
  total: number
  okCount: number
  issueCount: number
  issues: PatrolIssue[]
  error: string | null
}

interface PatrolStatus {
  enabled: boolean
  intervalMs: number
  last: PatrolState | null
}

const STATUS_META: Record<LedgerStatus, { labelKey: string; className: string }> = {
  ok: { labelKey: 'statusOk', className: 'bg-emerald-50 text-emerald-700' },
  missing: { labelKey: 'statusMissing', className: 'bg-amber-50 text-amber-700' },
  corrupt: { labelKey: 'statusCorrupt', className: 'border-line-danger bg-red-50 text-red-700' },
  ahead: { labelKey: 'statusAhead', className: 'bg-orange-50 text-orange-700' },
  behind: { labelKey: 'statusBehind', className: 'bg-amber-50 text-amber-700' },
  mismatch: { labelKey: 'statusMismatch', className: 'border-line-danger bg-red-50 text-red-700' },
}

export default function GenUiAuditLedgerPage() {
  const t = useTranslations('admin.genUiAuditLedger')
  const [issuesOnly, setIssuesOnly] = useState(false)
  const query = useQuery({
    queryKey: ['gen-ui-ledger-overview'],
    queryFn: () =>
      apiOrThrow<LedgerOverview>('/api/gen-ui/spec-events/ledger/overview', {
        fallbackError: t('fetchOverviewError'),
      }),
    refetchOnWindowFocus: true,
  })
  const patrolQuery = useQuery({
    queryKey: ['gen-ui-ledger-patrol'],
    queryFn: () =>
      apiOrThrow<PatrolStatus>('/api/gen-ui/spec-events/ledger/patrol', {
        fallbackError: t('fetchPatrolError'),
      }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })
  const runPatrol = useMutation({
    mutationFn: () =>
      apiOrThrow<PatrolState>('/api/gen-ui/spec-events/ledger/patrol/run', {
        method: 'POST',
        fallbackError: t('runError'),
      }),
    onSuccess: () => {
      void Promise.all([query.refetch(), patrolQuery.refetch()])
    },
  })

  const items = useMemo(() => {
    const list = query.data?.items ?? []
    return issuesOnly ? list.filter((item) => item.status !== 'ok') : list
  }, [issuesOnly, query.data?.items])

  const patrol = patrolQuery.data
  const lastPatrol = patrol?.last
  const firstIssue = lastPatrol?.issues[0]

  const columns: Column<LedgerOverviewItem>[] = [
    {
      key: 'specId',
      title: 'specId',
      render: (item) => (
        <span className="font-mono text-caption">{item.specId ?? t('unknownSpec')}</span>
      ),
    },
    {
      key: 'eventCount',
      title: t('colEventCount'),
      render: (item) => <span className="tabular-nums">{item.eventCount}</span>,
    },
    {
      key: 'ledgerEntries',
      title: t('colLedgerEntries'),
      render: (item) => <span className="tabular-nums">{item.ledgerEntries}</span>,
    },
    {
      key: 'latestLedgerVersion',
      title: t('colLatestVersion'),
      render: (item) => <span className="tabular-nums">{item.latestLedgerVersion ?? '—'}</span>,
    },
    {
      key: 'latestLedgerAt',
      title: t('colLatestAt'),
      render: (item) => (
        <span className="text-caption text-muted-foreground">
          {formatTime(item.latestLedgerAt)}
        </span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) => {
        const meta = STATUS_META[item.status] ?? STATUS_META.corrupt
        return (
          <span
            className={cn(
              'inline-flex whitespace-nowrap rounded-md border border-line-container px-2 py-0.5 text-caption',
              meta.className,
            )}
            data-testid="gen-ui-ledger-overview-status"
          >
            {t(meta.labelKey)}
          </span>
        )
      },
    },
    {
      key: 'message',
      title: t('colMessage'),
      render: (item) => (
        <span className="text-caption leading-5 text-muted-foreground">{item.message}</span>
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
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border border-line-container px-3 py-1.5 text-body text-muted-foreground hover:bg-muted disabled:opacity-50"
        >
          {query.isFetching ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {t('refresh')}
        </Button>
      </div>

      <section
        data-testid="gen-ui-ledger-patrol"
        className={cn(
          'rounded-lg border border-line-container bg-shell-panel p-4',
          lastPatrol?.issueCount && !lastPatrol.error
            ? 'border-line-danger'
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
                    ? t('everyInterval', { interval: intervalLabel(patrol?.intervalMs ?? 0, t) })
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
            data-testid="gen-ui-ledger-patrol-run"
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

        {lastPatrol ? (
          <div
            data-testid="gen-ui-ledger-patrol-last"
            className="font-[weight:inherit] mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-label text-muted-foreground"
          >
            <span>{t('lastChecked', { time: formatTime(lastPatrol.checkedAt) })}</span>
            <span>{t(lastPatrol.trigger === 'manual' ? 'triggerManual' : 'triggerScheduled')}</span>
            <span>{t('duration', { duration: durationLabel(lastPatrol.durationMs) })}</span>
            <span className="text-foreground">
              {t('statsLine', { database: lastPatrol.databasePages, ledger: lastPatrol.ledgerFiles, ok: lastPatrol.okCount, issues: lastPatrol.issueCount })}
            </span>
          </div>
        ) : (
          <p className="font-[weight:inherit] mt-3 pt-3 text-label text-muted-foreground">
            {t('noRecord')}
          </p>
        )}

        {lastPatrol?.error && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-line-danger bg-red-50 px-3 py-2 text-label text-red-700">
            {t('patrolFailed', { error: lastPatrol.error })}
          </p>
        )}

        {lastPatrol && !lastPatrol.error && lastPatrol.issueCount > 0 && (
          <div
            data-testid="gen-ui-ledger-patrol-alert"
            className="font-[weight:inherit] mt-3 flex items-start gap-2 rounded-md border border-line-danger bg-red-50 px-3 py-2 text-label text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">{t('alertTitle', { count: lastPatrol.issueCount })}</p>
              {firstIssue && (
                <p className="mt-0.5 leading-5">
                  {firstIssue.specId ?? t('unknownSpec')} ·{' '}
                  {STATUS_META[firstIssue.status] ? t(STATUS_META[firstIssue.status].labelKey) : firstIssue.status}：{firstIssue.message}
                  {lastPatrol.issueCount > lastPatrol.issues.length
                    ? t('shownLimited', { count: lastPatrol.issues.length })
                    : ''}
                </p>
              )}
            </div>
          </div>
        )}

        {runPatrol.isError && (
          <p className="font-[weight:inherit] mt-3 rounded-md border border-line-danger bg-red-50 px-3 py-2 text-label text-red-700">
            {t('manualRunFailed', { error: toFriendlyOr(runPatrol.error, t('unknownError')) })}
          </p>
        )}
      </section>

      {query.isLoading && (
        <div className="font-[weight:inherit] flex items-center gap-2 rounded-lg bg-shell-panel px-4 py-8 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('loadingLedger')}
        </div>
      )}

      {query.isError && (
        <div className="font-[weight:inherit] rounded-lg border border-line-danger bg-red-50 px-4 py-6 text-body text-red-700">
          {t('loadFailed', { error: toFriendlyOr(query.error, t('unknownError')) })}
        </div>
      )}

      {query.data && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Database className="h-3.5 w-3.5" />
                {t('cardDb')}
              </div>
              <p className="mt-2 text-display font-semibold">{query.data.databasePages}</p>
            </div>
            <div className="rounded-lg bg-shell-panel p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" />
                {t('cardLedger')}
              </div>
              <p className="mt-2 text-display font-semibold">{query.data.ledgerFiles}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-4">
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('cardOk')}
              </div>
              <p className="mt-2 text-display font-semibold text-emerald-700">
                {query.data.okCount}
              </p>
            </div>
            <div
              className={cn(
                'rounded-lg border border-line-container p-4',
                query.data.issueCount > 0
                  ? 'border-line-danger bg-red-50'
                  : 'border-line-container bg-shell-panel',
              )}
            >
              <div
                className={cn(
                  'font-[weight:inherit] flex items-center gap-2 text-label',
                  query.data.issueCount > 0 ? 'text-red-700' : 'text-muted-foreground',
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {t('cardIssues')}
              </div>
              <p
                className={cn(
                  'mt-2 text-display font-semibold',
                  query.data.issueCount > 0 ? 'text-red-700' : 'text-foreground',
                )}
              >
                {query.data.issueCount}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-line-container bg-shell-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <h2 className="section-title-sm">{t('detailTitle')}</h2>
                <p className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground">
                  {t('detailMeta', { time: formatTime(query.data.generatedAt), count: query.data.total })}
                </p>
              </div>
              <label className="font-[weight:inherit] inline-flex cursor-pointer items-center gap-2 text-label text-muted-foreground">
                <input
                  type="checkbox"
                  checked={issuesOnly}
                  onChange={(event) => setIssuesOnly(event.target.checked)}
                  className="h-3.5 w-3.5"
                />
                {t('issuesOnly')}
              </label>
            </div>

            <DataTable<LedgerOverviewItem>
              columns={columns}
              data={items}
              rowKey={(item, index) => `${item.specId ?? 'unknown'}-${index}`}
              emptyState={
                query.data.total === 0 ? t('emptyNoData') : t('emptyNoIssues')
              }
              rowClassName="even:bg-muted/30"
            />
          </section>

          <p className="text-caption leading-5 text-muted-foreground">
            {t('footnote')}
          </p>
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠