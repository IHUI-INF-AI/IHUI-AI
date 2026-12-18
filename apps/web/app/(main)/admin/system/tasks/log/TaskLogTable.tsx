// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { STATUS_LABEL } from './helpers'
import type { JobLog, SortState } from './types'
import { formatDate } from '@/lib/date-utils'

interface Props {
  list: JobLog[]
  isLoading: boolean
  selected: Set<string>
  sort: SortState
  onSelectionChange: (ids: string[]) => void
  onSortChange: (next: SortState) => void
  onDetail: (item: JobLog) => void
}

export function TaskLogTable({
  list,
  isLoading,
  selected,
  sort,
  onSelectionChange,
  onSortChange,
  onDetail,
}: Props) {
  const t = useTranslations('admin.system')

  const columns: Column<JobLog>[] = [
    {
      key: 'id',
      title: t('tasksLog.table.id'),
      render: (l) => <span className="text-label text-muted-foreground">{l.id}</span>,
    },
    {
      key: 'jobName',
      title: t('tasksLog.table.jobName'),
      render: (l) => <span className="font-medium">{l.jobName}</span>,
    },
    {
      key: 'jobGroup',
      title: t('tasksLog.table.jobGroup'),
      render: (l) => <span className="text-muted-foreground">{l.jobGroup}</span>,
    },
    {
      key: 'invokeTarget',
      title: t('tasksLog.table.invokeTarget'),
      render: (l) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={l.invokeTarget} className="max-w-[180px]" mono />
        </span>
      ),
    },
    {
      key: 'jobMessage',
      title: t('tasksLog.table.jobMessage'),
      render: (l) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={l.jobMessage || '-'} className="max-w-[180px]" />
        </span>
      ),
    },
    {
      key: 'status',
      title: t('tasksLog.table.status'),
      render: (l) => {
        const st = STATUS_LABEL[l.status]
        return (
          <span
            className={cn(
              'inline-flex rounded-md px-2 py-0.5 text-label',
              st?.cls ?? 'bg-muted text-muted-foreground',
            )}
          >
            {st ? t(st.label) : '-'}
          </span>
        )
      },
    },
    {
      key: 'startTime',
      title: t('tasksLog.table.startTime'),
      sortable: true,
      render: (l) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {l.startTime ? formatDate(l.startTime) : '-'}
        </span>
      ),
    },
    {
      key: 'costTime',
      title: t('tasksLog.table.costTime'),
      render: (l) => <span className="text-label text-muted-foreground">{l.costTime}ms</span>,
    },
    {
      key: 'actions',
      title: t('common.actions'),
      render: (l) => (
        <HasPermi code="monitor:job:query">
          <Button size="sm" variant="ghost" onClick={() => onDetail(l)}>
            <Eye className="h-3.5 w-3.5" />
            {t('common.detail')}
          </Button>
        </HasPermi>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(l) => l.id}
      loading={isLoading}
      selectable
      selectedKeys={[...selected]}
      onSelectionChange={(keys) => onSelectionChange(keys.map(String))}
      sort={sort.col ? { key: sort.col, dir: sort.dir } : null}
      onSortChange={(next) =>
        onSortChange(next ? { col: next.key, dir: next.dir } : { col: sort.col, dir: 'asc' })
      }
      emptyState={t('common.noData')}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
