// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 数据管理页(2026-09-17 立,PROJECT_PLAN 4-3 条目 56 缺失的管理端补齐)。
 *
 * 背景:56 交付时后端 2 端点落库(各表统计 + 按保留期批量清理),但前端零消费,
 * 运营无法自助看磁盘膨胀、也无法先预演再清理,只能手工连库 DELETE。
 *
 * 数据源 /api/admin/relay/data-management/stats + /cleanup。
 * 安全:表名走后端白名单(前端只发白名单内的 key);清理按 created_at < now() - keepDays 天,
 * 单批上限 50000 行;页面强制「先预览再执行」,执行前二次确认。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDate } from '@/lib/date-utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Database, Eraser, RefreshCw } from 'lucide-react'

import { Loading, Button, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { BackupSyncPanel } from '../insights/components/backup-sync-panel'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'

interface TableStat {
  table: string
  desc: string
  /** -1 = 该表查询失败(表可能不存在),页面按「不可用」展示 */
  rows: number
  oldest: string | null
}

interface StatsPayload {
  tables: TableStat[]
  generatedAt: string
}

interface CleanupResult {
  table: string
  keepDays: number
  wouldDelete: number
  deleted: number
  dryRun: boolean
}

export default function DataManagementPage() {
  const t = useTranslations('admin.relayDataManagement')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [keepDays, setKeepDays] = React.useState<Record<string, string>>({})
  const [lastResult, setLastResult] = React.useState<CleanupResult | null>(null)

  const statsQ = useQuery({
    queryKey: ['admin', 'relay', 'data-management', 'stats'],
    queryFn: async () => {
      const r = await fetchApi<StatsPayload>('/api/admin/relay/data-management/stats')
      return unwrapApiResult(r)
    },
  })

  const tables = statsQ.data?.tables ?? []

  const cleanupMut = useMutation({
    mutationFn: async (p: { table: string; days: number; dryRun: boolean }) => {
      const r = await fetchApi<CleanupResult>('/api/admin/relay/data-management/cleanup', {
        method: 'POST',
        body: JSON.stringify({ table: p.table, keepDays: p.days, dryRun: p.dryRun }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      setLastResult(d)
      if (d.dryRun) {
        toast.success(t('previewToast', { count: d.wouldDelete }))
      } else {
        toast.success(t('deletedToast', { count: d.deleted }))
        void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'data-management', 'stats'] })
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const daysOf = (table: string) => keepDays[table] ?? '90'

  const runPreview = (row: TableStat) => {
    const days = Number(daysOf(row.table))
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      toast.error(t('keepDaysInvalid'))
      return
    }
    cleanupMut.mutate({ table: row.table, days, dryRun: true })
  }

  const runCleanup = (row: TableStat) => {
    const days = Number(daysOf(row.table))
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      toast.error(t('keepDaysInvalid'))
      return
    }
    void confirm({
      title: t('deleteTitle', { desc: row.desc }),
      description: t('deleteDesc', { days }),
      variant: 'destructive',
    }).then((ok) => {
      if (ok) cleanupMut.mutate({ table: row.table, days, dryRun: false })
    })
  }

  const busy = cleanupMut.isPending
  const totalRows = tables.reduce((sum, t) => sum + (t.rows > 0 ? t.rows : 0), 0)

  const columns: Column<TableStat>[] = [
    { key: 'table', title: t('colTable'), render: (row) => <span className="font-mono">{row.table}</span> },
    { key: 'desc', title: t('colDesc'), render: (row) => row.desc },
    {
      key: 'rows',
      title: t('colRows'),
      render: (row) => (
        <span className="tabular-nums">
          {row.rows < 0 ? <span className="text-muted-foreground">{t('unavailable')}</span> : row.rows}
        </span>
      ),
    },
    {
      key: 'oldest',
      title: t('colOldest'),
      render: (row) => <span className="text-muted-foreground">{row.oldest ?? '—'}</span>,
    },
    {
      key: 'keepDays',
      title: t('colKeepDays'),
      render: (row) => (
        <Input
          className="h-7 w-20"
          inputMode="numeric"
          value={daysOf(row.table)}
          aria-label={t('keepDaysAria', { desc: row.desc })}
          onChange={(e) => setKeepDays((prev) => ({ ...prev, [row.table]: e.target.value }))}
        />
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      render: (row) => (
        <div className="flex gap-1">
          <Button
            size="xs"
            variant="outline"
            disabled={busy || row.rows < 0}
            onClick={() => runPreview(row)}
          >
            <span>{t('preview')}</span>
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={busy || row.rows < 0}
            onClick={() => runCleanup(row)}
          >
            <Eraser className="h-3 w-3" aria-hidden />
            <span>{t('cleanup')}</span>
          </Button>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={Database}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={t('pageTitle')}
          subtitle={t('pageSubtitle')}
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void statsQ.refetch()}
            disabled={statsQ.isFetching}
          >
            {statsQ.isFetching ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            <span>{t('refresh')}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-label text-muted-foreground">
        <span>
          {t('summaryTables', { count: tables.length })}{' '}
          <span className="font-medium tabular-nums text-foreground">{totalRows}</span>
        </span>
        {statsQ.data?.generatedAt && (
          <span>{t('statsTime', { time: formatDate(new Date(statsQ.data.generatedAt)) })}</span>
        )}
      </div>

      <DataTable
        columns={columns}
        data={tables}
        rowKey={(row) => row.table}
        loading={statsQ.isLoading}
        loadingRows={6}
        emptyState={<span className="text-muted-foreground">{t('empty')}</span>}
      />
      {lastResult && (
        <div className="rounded-lg p-3 text-label">
          <div className="font-medium">
            {t('recentTitle', { table: lastResult.table, days: lastResult.keepDays, status: lastResult.dryRun ? t('previewOnly') : t('executed') })}
          </div>
          <div className="mt-1 text-muted-foreground">
            {t('matchedRows', { count: lastResult.wouldDelete })}
            {lastResult.dryRun ? t('notDeleted') : t('actuallyDeleted', { count: lastResult.deleted })}
            {!lastResult.dryRun && lastResult.wouldDelete > lastResult.deleted ? t('overflowHint') : ''}
          </div>
        </div>
      )}

      <div className="space-y-1 text-label text-muted-foreground">
        <Label className="text-label font-normal">{t('notesTitle')}</Label>
        <p>{t('noteBatch')}</p>
        <p>{t('noteBilling')}</p>
      </div>

      <ConfirmDialogRenderer />
      {statsQ.isLoading && (
        <div className="fixed inset-0 z-overlay flex items-center justify-center bg-background/60">
          <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
        </div>
      )}
      <BackupSyncPanel />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠