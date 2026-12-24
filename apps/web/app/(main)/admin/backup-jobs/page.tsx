// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 数据库备份作业管理页(2026-09-17 立,PROJECT_PLAN 4-2 条目 48 缺失的管理端补齐)。
 *
 * 背景:48 后端已完整落地(pg_dump|gzip 执行器 + 单行配置表 + cron 调度 + 5 端点 + 迁移
 * 20260916233000),但前端零消费,运维只能调 API。本页补齐后,凭据就位即可自助开启定时备份。
 *
 * 数据源 /api/admin/backup-jobs*(列表 / 立即备份 / 删除 / 读配置 / 改配置)。
 * 注意:立即备份为**同步执行** pg_dump + gzip,大库可能耗时数十秒到数分钟(请求超时放宽到 10 分钟)。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDate } from '@/lib/date-utils'
import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { HardDriveDownload, Loader2, Play, RefreshCw, Settings2 } from 'lucide-react'

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Loader2 as LoaderIcon,
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { formatBytes } from '@/lib/format'
import { TruncatedText, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'

interface BackupJob {
  id: string
  name: string
  type: string
  status: string
  filePath: string | null
  fileSizeBytes: number | null
  durationMs: number | null
  error: string | null
  createdBy: string | null
  createdAt: string
}

interface BackupSettings {
  id: string
  enabled: boolean
  cronExpr: string
  keepCount: number
  backupDir: string
  updatedAt: string
}

const STATUS_LABEL_KEY: Record<string, string> = {
  pending: 'statusPending',
  running: 'statusRunning',
  succeeded: 'statusSucceeded',
  failed: 'statusFailed',
}

const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/

const FILE_SIZE_OPTIONS = { group: false, digits: 1, empty: '—' } as const

export default function BackupJobsPage() {
  const translate = useTranslations('admin.backupJobs')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [newName, setNewName] = React.useState('')
  const [settingsForm, setSettingsForm] = React.useState({
    enabled: false,
    cronExpr: '0 3 * * *',
    keepCount: '7',
    backupDir: './backups',
  })
  const [settingsLoaded, setSettingsLoaded] = React.useState(false)

  const jobsQ = useQuery({
    queryKey: ['admin', 'backup-jobs'],
    queryFn: async () => {
      const r = await fetchApi<{ list: BackupJob[]; total: number }>('/api/admin/backup-jobs')
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })

  const settingsQ = useQuery({
    queryKey: ['admin', 'backup-jobs', 'settings'],
    queryFn: async () => {
      const r = await fetchApi<BackupSettings>('/api/admin/backup-jobs/settings')
      return unwrapApiResult(r)
    },
  })

  /** 服务端配置首次到达时填入表单(此后不再覆盖用户编辑) */
  React.useEffect(() => {
    if (!settingsLoaded && settingsQ.data) {
      setSettingsForm({
        enabled: settingsQ.data.enabled,
        cronExpr: settingsQ.data.cronExpr,
        keepCount: String(settingsQ.data.keepCount),
        backupDir: settingsQ.data.backupDir,
      })
      setSettingsLoaded(true)
    }
  }, [settingsLoaded, settingsQ.data])

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'backup-jobs'] })
  }

  const runMut = useMutation({
    mutationFn: async (name: string) => {
      if (!NAME_RE.test(name)) {
        throw new Error(translate('invalidName'))
      }
      // 同步执行 pg_dump + gzip,大库耗时长 → 超时放宽到 10 分钟
      const r = await fetchApi<BackupJob>('/api/admin/backup-jobs', {
        method: 'POST',
        body: JSON.stringify({ name }),
        timeoutMs: 600_000,
      })
      return unwrapApiResult(r)
    },
    onSuccess: (job) => {
      invalidate()
      setDialogOpen(false)
      setNewName('')
      if (job.status === 'succeeded') {
        toast.success(translate('backupDone', { size: formatBytes(job.fileSizeBytes, FILE_SIZE_OPTIONS) }))
      } else {
        toast.error(job.error ? translate('backupFailedWith', { error: job.error }) : translate('backupFailedLog'))
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/backup-jobs/${id}`, { method: 'DELETE' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      toast.success(translate('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const settingsMut = useMutation({
    mutationFn: async () => {
      const keepCount = Number(settingsForm.keepCount)
      if (!Number.isInteger(keepCount) || keepCount < 1 || keepCount > 365) {
        throw new Error(translate('invalidKeep'))
      }
      if (!/^[\d*,\-/\s]+$/.test(settingsForm.cronExpr)) {
        throw new Error(translate('invalidCron'))
      }
      if (settingsForm.backupDir.includes('..')) throw new Error(translate('invalidDir'))
      const r = await fetchApi<BackupSettings>('/api/admin/backup-jobs/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          enabled: settingsForm.enabled,
          cronExpr: settingsForm.cronExpr.trim(),
          keepCount,
          backupDir: settingsForm.backupDir.trim(),
        }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: (s) => {
      setSettingsLoaded(false)
      void qc.invalidateQueries({ queryKey: ['admin', 'backup-jobs', 'settings'] })
      setSettingsForm({
        enabled: s.enabled,
        cronExpr: s.cronExpr,
        keepCount: String(s.keepCount),
        backupDir: s.backupDir,
      })
      setSettingsLoaded(true)
      toast.success(translate('settingsSaved'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const jobs = jobsQ.data ?? []
  const busy = runMut.isPending || deleteMut.isPending || settingsMut.isPending

  const columns: Column<BackupJob>[] = [
    {
      key: 'name',
      title: translate('colName'),
      render: (job) => (
        <span className="font-medium">
          <TruncatedText value={job.name} />
        </span>
      ),
    },
    {
      key: 'type',
      title: translate('colTrigger'),
      render: (job) => (
        <span className="text-muted-foreground">{job.type === 'scheduled' ? translate('triggerScheduled') : translate('triggerManual')}</span>
      ),
    },
    {
      key: 'status',
      title: translate('colStatus'),
      render: (job) => (
        <div>
          <Badge variant={job.status === 'failed' ? 'destructive' : 'outline'}>
            {STATUS_LABEL_KEY[job.status] ? translate(STATUS_LABEL_KEY[job.status] as string) : job.status}
          </Badge>
          {job.status === 'failed' && job.error && (
            <div className="mt-1 text-muted-foreground">
              <TruncatedText value={job.error} />
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'size',
      title: translate('colSize'),
      render: (job) => (
        <span className="tabular-nums">{formatBytes(job.fileSizeBytes, FILE_SIZE_OPTIONS)}</span>
      ),
    },
    {
      key: 'duration',
      title: translate('colDuration'),
      render: (job) => (
        <span className="tabular-nums">
          {job.durationMs === null ? '—' : `${(job.durationMs / 1000).toFixed(1)}s`}
        </span>
      ),
    },
    {
      key: 'filePath',
      title: translate('colPath'),
      render: (job) => (
        <span className="text-muted-foreground">
          {job.filePath ? <TruncatedText value={job.filePath} /> : '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: translate('colTime'),
      render: (job) => (
        <span className="text-muted-foreground">{formatDate(new Date(job.createdAt))}</span>
      ),
    },
    {
      key: 'action',
      title: translate('colAction'),
      render: (job) => (
        <RowDeleteButton
          aria-label={translate('deleteAria')}
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => {
            void confirm({
              title: translate('confirmDeleteTitle'),
              description: translate('confirmDeleteDesc', { name: job.name }),
              variant: 'destructive',
            }).then((ok) => {
              if (ok) deleteMut.mutate(job.id)
            })
          }}
          tone="default"
          iconClassName="h-3 w-3"
          iconProps={{ 'aria-hidden': true }}
        />
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={HardDriveDownload}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={translate('title')}
          subtitle={translate('subtitle')}
        />
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void jobsQ.refetch()}
            disabled={jobsQ.isFetching || busy}
          >
            {jobsQ.isFetching ? (
              <LoaderIcon className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            <span>{translate('refresh')}</span>
          </Button>
          <Button size="sm" onClick={() => setDialogOpen(true)} disabled={busy}>
            <Play className="h-4 w-4" aria-hidden />
            <span>{translate('backupNow')}</span>
          </Button>
        </div>
      </div>

      <div className="rounded-lg p-3">
        <h2 className="flex items-center gap-2 text-body font-medium">
          <Settings2 className="h-4 w-4" aria-hidden />
          {translate('configTitle')}
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 min-[720px]:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="bj-cron">{translate('cronLabel')}</Label>
            <Input
              id="bj-cron"
              value={settingsForm.cronExpr}
              onChange={(e) => setSettingsForm((f) => ({ ...f, cronExpr: e.target.value }))}
              placeholder="0 3 * * *"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bj-keep">{translate('keepLabel')}</Label>
            <Input
              id="bj-keep"
              inputMode="numeric"
              value={settingsForm.keepCount}
              onChange={(e) => setSettingsForm((f) => ({ ...f, keepCount: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bj-dir">{translate('dirLabel')}</Label>
            <Input
              id="bj-dir"
              value={settingsForm.backupDir}
              onChange={(e) => setSettingsForm((f) => ({ ...f, backupDir: e.target.value }))}
              placeholder="./backups"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bj-enabled">{translate('enabledLabel')}</Label>
            <div className="flex h-9 items-center gap-2">
              <Switch
                id="bj-enabled"
                checked={settingsForm.enabled}
                onCheckedChange={(v) => setSettingsForm((f) => ({ ...f, enabled: v }))}
              />
              <span className="text-label text-muted-foreground">
                {settingsForm.enabled ? translate('enabledOn') : translate('enabledOff')}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Button size="sm" disabled={busy} onClick={() => settingsMut.mutate()}>
            {settingsMut.isPending ? (
              <LoaderIcon className="h-4 w-4 animate-spin" aria-hidden />
            ) : null}
            <span>{translate('saveConfig')}</span>
          </Button>
          {settingsQ.data?.updatedAt && (
            <span className="text-label text-muted-foreground">
              {translate('lastUpdated', { time: formatDate(new Date(settingsQ.data.updatedAt)) })}
            </span>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={jobs}
        rowKey={(job) => job.id}
        loading={jobsQ.isLoading}
        loadingRows={6}
        emptyState={
          <span className="text-muted-foreground">{translate('empty')}</span>
        }
      />
      <p className="text-label text-muted-foreground">
        {translate('note')}
      </p>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{translate('dialogTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="bj-name">{translate('nameLabel')}</Label>
              <Input
                id="bj-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={translate('namePlaceholder')}
              />
              <p className="text-label text-muted-foreground">
                {translate('nameHint')}
              </p>
            </div>
            <p className="text-label text-muted-foreground">
              {translate('syncHint')}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="tertiary"
              onClick={() => setDialogOpen(false)}
              disabled={runMut.isPending}
            >
              <span>{translate('cancel')}</span>
            </Button>
            <Button onClick={() => runMut.mutate(newName.trim())} disabled={runMut.isPending}>
              {runMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              <span>{runMut.isPending ? translate('backingUp') : translate('startBackup')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
      {jobsQ.isLoading && !dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
