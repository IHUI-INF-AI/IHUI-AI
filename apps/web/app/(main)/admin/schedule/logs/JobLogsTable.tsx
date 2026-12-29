// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { FileClock } from 'lucide-react'
import { Button, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { normalizeStatus } from './helpers'
import type { JobLog } from './types'
import { createDateFormatter } from '@/lib/date-format'

interface Props {
  list: JobLog[]
  isLoading: boolean
  onDetail: (item: JobLog) => void
  onDelete: (item: JobLog) => void
}

const BADGE: Record<string, string> = {
  success: 'bg-emerald-500/10 text-emerald-600',
  fail: 'bg-red-500/10 text-red-600',
  running: 'bg-blue-500/10 text-blue-600',
}

export function JobLogsTable({ list, isLoading, onDetail, onDelete }: Props) {
  const t = useTranslations('admin.scheduleLogs')
  const locale = useLocale()
  const dtf = React.useMemo(() => createDateFormatter(locale, 'yearMonthDayTimeSeconds'), [locale])

  function fmt(v?: string): string {
    if (!v) return '-'
    const d = new Date(v)
    if (isNaN(d.getTime())) return v
    return dtf.format(d)
  }

  const columns: Column<JobLog>[] = [
    {
      key: 'jobLogId',
      title: t('colJobLogId'),
      render: (item) => item.jobLogId ?? '-',
    },
    {
      key: 'jobName',
      title: t('colJobName'),
      render: (item) => <span className="font-medium">{item.jobName ?? '-'}</span>,
    },
    { key: 'jobGroup', title: t('colJobGroup'), render: (item) => item.jobGroup ?? '-' },
    {
      key: 'invokeTarget',
      title: t('colInvokeTarget'),
      render: (item) => (
        <span className="text-label text-muted-foreground">{item.invokeTarget ?? '-'}</span>
      ),
    },
    {
      key: 'jobMessage',
      title: t('colJobMessage'),
      render: (item) => (
        <span className="text-label text-muted-foreground">{item.jobMessage ?? '-'}</span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) => {
        const s = normalizeStatus(item.status)
        return (
          <StatusPill className={`inline-flex rounded-md px-2 py-0.5 text-label ${BADGE[s]}`}>
            {s === 'success'
              ? t('statusSuccess')
              : s === 'fail'
                ? t('statusFail')
                : t('statusRunning')}
          </StatusPill>
        )
      },
    },
    {
      key: 'createTime',
      title: t('colCreateTime'),
      render: (item) => (
        <span className="text-label text-muted-foreground">{fmt(item.createTime)}</span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <div className="space-x-2">
          <Button
            variant="bare"
            size="auto"
            className="text-primary hover:underline"
            onClick={() => onDetail(item)}
          >
            {t('detail')}
          </Button>
          <Button
            variant="bare"
            size="auto"
            className="text-destructive hover:underline"
            onClick={() => onDelete(item)}
          >
            {t('delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(item) => String(item.jobLogId)}
      loading={isLoading}
      emptyState={
        <span className="inline-flex items-center gap-2">
          <FileClock className="h-4 w-4 opacity-60" />
          {t('empty')}
        </span>
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
