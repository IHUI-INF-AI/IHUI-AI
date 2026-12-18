// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ListChecks, Play, Pause, RotateCw, Clock, CheckCircle2, XCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import {
  Button,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Task {
  id: string
  name: string
  type: 'cron' | 'interval' | 'once'
  schedule: string
  status: 'running' | 'paused' | 'idle' | 'failed'
  lastRunAt: string | null
  nextRunAt: string | null
  lastDuration: number | null
  lastStatus: 'success' | 'failed' | null
}

const selectClass =
  'h-8 rounded-md border border-stroke-default bg-transparent px-2 py-1 text-xs shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

const STATUS_STYLE: Record<Task['status'], string> = {
  running: 'bg-emerald-500/10 text-emerald-600',
  paused: 'bg-muted text-muted-foreground',
  idle: 'bg-amber-500/10 text-amber-600',
  failed: 'bg-red-500/10 text-red-600',
}

export default function AdminSystemTasksPage() {
  const t = useTranslations('admin.system')
  const qc = useQueryClient()
  const [status, setStatus] = React.useState('all')

  const TYPE_LABEL: Record<Task['type'], string> = {
    cron: t('tasks.type.cron'),
    interval: t('tasks.type.interval'),
    once: t('tasks.type.once'),
  }
  const STATUS_LABEL: Record<Task['status'], string> = {
    running: t('tasks.status.running'),
    paused: t('tasks.status.paused'),
    idle: t('tasks.status.idle'),
    failed: t('tasks.status.failed'),
  }

  const { data: list = [], isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'system', 'tasks', status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<{ list: Task[] }>(`/api/admin/system/tasks?${qs.toString()}`).then(
        (d) => d.list ?? [],
      )
    },
  })

  const toggleMut = useMutation({
    mutationFn: (task: Task) =>
      apiOrThrow(
        `/api/admin/system/tasks/${task.id}/${task.status === 'paused' ? 'resume' : 'pause'}`,
        {
          method: 'POST',
        },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'system', 'tasks'] }),
  })

  const runMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/admin/system/tasks/${id}/run`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'system', 'tasks'] }),
  })

  const runningCount = list.filter((t) => t.status === 'running').length
  const failedCount = list.filter((t) => t.status === 'failed').length

  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('tasks.table.name'),
      render: (task) => (
        <>
          <div className="flex items-center gap-2">
            {task.lastStatus === 'success' && (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            )}
            {task.lastStatus === 'failed' && <XCircle className="h-3.5 w-3.5 text-red-500" />}
            {task.name}
          </div>
        </>
      ),
    },
    {
      key: 'c2',
      title: t('tasks.table.type'),
      render: (task) => (
        <>
          <span className="inline-flex rounded bg-muted px-1.5 py-0.5 text-label">
            {TYPE_LABEL[task.type]}
          </span>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('tasks.table.schedule'),
      render: (task) => <>{task.schedule}</>,
    },
    {
      key: 'c4',
      title: t('tasks.table.status'),
      render: (task) => (
        <>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              STATUS_STYLE[task.status],
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {STATUS_LABEL[task.status]}
          </span>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('tasks.table.lastRun'),
      render: (task) => (
        <>
          {task.lastRunAt ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDate(task.lastRunAt)}
            </span>
          ) : (
            '-'
          )}
        </>
      ),
    },
    {
      key: 'c6',
      title: t('tasks.table.nextRun'),
      render: (task) => <>{task.nextRunAt ? formatDate(task.nextRunAt) : '-'}</>,
    },
    {
      key: 'c7',
      title: t('tasks.table.costTime'),
      render: (task) => (
        <>
          {task.lastDuration !== null && task.lastDuration !== undefined
            ? `${task.lastDuration}ms`
            : '-'}
        </>
      ),
    },
    {
      key: 'c8',
      title: t('common.actions'),
      align: 'right',
      render: (task) => (
        <>
          <div className="flex justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={runMut.isPending}
              onClick={() => runMut.mutate(task.id)}
            >
              <RotateCw className="h-3.5 w-3.5" />
              {t('tasks.actions.run')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={toggleMut.isPending}
              onClick={() => toggleMut.mutate(task)}
            >
              {task.status === 'paused' ? (
                <Play className="h-3.5 w-3.5" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
              {task.status === 'paused' ? t('tasks.actions.start') : t('tasks.actions.pause')}
            </Button>
          </div>
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <div>
          <AdminPageTitle className="flex items-center gap-2">
            <ListChecks className="h-6 w-6 text-primary" />
            {t('tasks.title')}
          </AdminPageTitle>
          <p className="page-subtitle">{t('tasks.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3 text-label">
          <span className="inline-flex items-center gap-1 text-emerald-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {t('tasks.status.running')} {runningCount}
          </span>
          <span className="inline-flex items-center gap-1 text-red-600">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            {t('tasks.status.failed')} {failedCount}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className={selectClass} aria-label={t('tasks.filter.status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('tasks.filter.allStatus')}</SelectItem>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable<(typeof list)[number]>
        columns={columns}
        data={list}
        rowKey={(task, index) => String(task.id ?? index)}
        loading={isLoading}
        errorState={
          error ? (
            <ErrorState
              dense
              message="系统任务加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : undefined
        }
        emptyState={<>{t('tasks.noTasks')}</>}
        rowClassName="hover:bg-muted/30"
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
