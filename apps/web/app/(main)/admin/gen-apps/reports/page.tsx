// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDate } from '@/lib/date-utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, RefreshCw, ShieldOff, Undo2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { fetchApi } from '@/lib/api'
import { Button, SelectableChip } from '@ihui/ui-react'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { PageShell } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'

const PAGE_SIZE = 20

type ReportStatus = 'pending' | 'resolved' | 'all'

interface ReportItem {
  id: string
  appId: string
  appName: string
  shortCode: string
  listed: boolean
  status: string
  reason: string
  reporterName: string | null
  result: { action?: string; note?: string | null; handledAt?: string } | null
  createdAt: string
  finishedAt: string | null
}

interface ReportList {
  items: ReportItem[]
  total: number
}

const STATUS_TABS: Array<{ value: ReportStatus; labelKey: string }> = [
  { value: 'pending', labelKey: 'tabPending' },
  { value: 'resolved', labelKey: 'tabResolved' },
  { value: 'all', labelKey: 'tabAll' },
]

function fmt(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : formatDate(date)
}

export default function GenAppReportsPage() {
  const t = useTranslations('admin.genAppReports')
  const [status, setStatus] = React.useState<ReportStatus>('pending')
  const [page, setPage] = React.useState(1)
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  // 切换「待处置/已处置/全部」后回到第一页，避免停在筛选结果的空页。
  React.useEffect(() => {
    setPage(1)
  }, [status])

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'gen-app-reports', status, page],
    queryFn: async () => {
      const res = await fetchApi<ReportList>(
        `/api/admin/gen-apps/reports?status=${status}&page=${page}&pageSize=${PAGE_SIZE}`,
      )
      if (!res.success) throw new Error(res.error)
      return res.data as ReportList
    },
    retry: false,
  })

  const resolve = useMutation({
    mutationFn: async (input: {
      reportId: string
      action: 'dismiss' | 'takedown'
      note?: string
    }) => {
      const res = await fetchApi<{ reportId: string; action: string; listed: boolean }>(
        `/api/admin/gen-apps/reports/${input.reportId}/resolve`,
        {
          method: 'POST',
          body: JSON.stringify({ action: input.action, note: input.note }),
        },
      )
      return unwrapApiResult(res)
    },
    onSuccess: (result) => {
      toast.success(result.action === 'takedown' ? t('resolvedTakedown') : t('resolvedDismiss'))
      void qc.invalidateQueries({ queryKey: ['admin', 'gen-app-reports'] })
    },
    onError: (err: Error) => toast.error(toUserFriendlyMessage(err) || t('resolveFailed')),
  })

  const handleResolve = async (item: ReportItem, action: 'dismiss' | 'takedown') => {
    const ok = await confirm({
      title: action === 'takedown' ? t('confirmTakedownTitle') : t('confirmDismissTitle'),
      description:
        action === 'takedown'
          ? t('confirmTakedownDesc', { appName: item.appName })
          : t('confirmDismissDesc'),
      confirmText: action === 'takedown' ? t('confirmTakedown') : t('confirmDismiss'),
      variant: action === 'takedown' ? 'destructive' : 'default',
    })
    if (!ok) return
    resolve.mutate({ reportId: item.id, action })
  }

  const total = data?.total ?? 0

  const columns: Column<ReportItem>[] = [
    {
      key: 'app',
      title: t('colApp'),
      render: (item) => (
        <div>
          <div className="font-medium text-slate-900">{item.appName}</div>
          <div className="mt-1 text-label text-slate-500">{t('shortCode', { code: item.shortCode })}</div>
          <div className="mt-1 text-label text-slate-500">
            {item.listed ? t('listedNow') : t('notListed')}
          </div>
        </div>
      ),
    },
    {
      key: 'reason',
      title: t('colReason'),
      render: (item) => (
        <div className="max-w-[220px] text-slate-700">{item.reason || t('noReason')}</div>
      ),
    },
    {
      key: 'reporter',
      title: t('colReporter'),
      render: (item) => (
        <div className="text-slate-600">
          <div>{item.reporterName ?? t('anonymous')}</div>
          <div className="mt-1 text-label text-slate-500">{fmt(item.createdAt)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) => (
        <div>
          {item.status === 'pending' ? (
            <span className="whitespace-nowrap rounded-md bg-amber-50 px-2.5 py-1 text-label text-amber-700">
              {t('statusPending')}
            </span>
          ) : (
            <span className="whitespace-nowrap rounded-md bg-emerald-50 px-2.5 py-1 text-label text-emerald-700">
              {item.result?.action === 'takedown' ? t('statusTakedown') : t('statusDismissed')}
            </span>
          )}
          {item.result?.note ? (
            <div className="mt-2 text-label text-slate-500">{t('note', { note: item.result.note })}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      align: 'right',
      render: (item) =>
        item.status === 'pending' ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={resolve.isPending}
              onClick={() => void handleResolve(item, 'dismiss')}
            >
              <Undo2 className="mr-1.5 h-3.5 w-3.5" />
              {t('dismiss')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={resolve.isPending}
              onClick={() => void handleResolve(item, 'takedown')}
            >
              <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
              {t('takedown')}
            </Button>
          </div>
        ) : (
          <div className="text-right text-label text-slate-500">{fmt(item.finishedAt)}</div>
        ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <ConfirmDialogRenderer />

      <header className="flex flex-wrap items-start justify-between gap-3">
        <AdminPageHeading
          title={<>{t('title')}</>}
          subtitle={
            t('subtitle')
          }
          subtitleClassName="font-[weight:inherit] mt-1 text-body text-slate-500"
        />
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
      </header>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <SelectableChip
            key={tab.value}
            variant="cta"
            selected={status === tab.value}
            onClick={() => setStatus(tab.value)}
            className="rounded-md px-3.5 text-body"
          >
            {t(tab.labelKey)}
          </SelectableChip>
        ))}
      </div>

      {error ? (
        <div className="font-[weight:inherit] rounded-xl border border-line-danger bg-red-50 p-4 text-body text-red-700">
          {t('loadFailed', { error: toUserFriendlyMessage(error) })}
        </div>
      ) : null}

      {isLoading ? (
        <div className="font-[weight:inherit] rounded-xl bg-white p-8 text-body text-slate-500">
          {t('loading')}
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-slate-300" />
          <p className="font-[weight:inherit] mt-3 text-body text-slate-500">
            {status === 'pending' ? t('emptyPending') : t('emptyAll')}
          </p>
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            rowKey={(item) => item.id}
            rowClassName="align-top"
            pagination={{ page, pageSize: PAGE_SIZE, total }}
            onPageChange={setPage}
          />
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠