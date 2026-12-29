// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { Button, StatusPill } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { BIZ_TYPE, STATUS_LABEL } from './helpers'
import type { OperLog } from './types'
import { formatDate } from '@/lib/date-utils'

interface OperationLogsTableProps {
  list: OperLog[]
  isLoading: boolean
  selected: Set<string>
  onSelectionChange: (ids: string[]) => void
  sort: { col: string; dir: 'asc' | 'desc' }
  onSortChange: (next: { col: string; dir: 'asc' | 'desc' }) => void
  onDetail: (log: OperLog) => void
}

export function OperationLogsTable({
  list,
  isLoading,
  selected,
  onSelectionChange,
  sort,
  onSortChange,
  onDetail,
}: OperationLogsTableProps) {
  const t = useTranslations('admin.system')

  const columns: Column<OperLog>[] = [
    {
      key: 'id',
      title: t('operationLogs.table.id'),
      render: (l) => <span className="text-label text-muted-foreground">{l.id}</span>,
    },
    {
      key: 'title',
      title: t('operationLogs.table.module'),
      render: (l) => <span className="font-medium">{l.title}</span>,
    },
    {
      key: 'businessType',
      title: t('operationLogs.table.type'),
      render: (l) => (
        <span className="text-muted-foreground">
          {BIZ_TYPE[l.businessType] ? t(BIZ_TYPE[l.businessType]!) : '-'}
        </span>
      ),
    },
    {
      key: 'operName',
      title: t('operationLogs.table.operName'),
      sortable: true,
      render: (l) => l.operName,
    },
    {
      key: 'requestMethod',
      title: t('operationLogs.table.requestMethod'),
      render: (l) => <span className="text-muted-foreground">{l.requestMethod}</span>,
    },
    {
      key: 'ip',
      title: t('operationLogs.table.ip'),
      render: (l) => <span className="font-mono text-label">{l.operIp}</span>,
    },
    {
      key: 'location',
      title: t('operationLogs.table.location'),
      render: (l) => <span className="text-label text-muted-foreground">{l.operLocation}</span>,
    },
    {
      key: 'status',
      title: t('operationLogs.table.status'),
      render: (l) => {
        const st = STATUS_LABEL[l.status]
        return (
          <StatusPill
            className={cn(
              'inline-flex rounded-md px-2 py-0.5 text-label',
              st?.cls ?? 'bg-muted text-muted-foreground',
            )}
          >
            {st ? t(st.label) : '-'}
          </StatusPill>
        )
      },
    },
    {
      key: 'operTime',
      title: t('operationLogs.table.operTime'),
      sortable: true,
      render: (l) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">
          {l.operTime ? formatDate(l.operTime) : '-'}
        </span>
      ),
    },
    {
      key: 'costTime',
      title: t('operationLogs.table.costTime'),
      sortable: true,
      render: (l) => <span className="text-label text-muted-foreground">{l.costTime}ms</span>,
    },
    {
      key: 'actions',
      title: t('common.actions'),
      render: (l) => (
        <HasPermi code="system:operlog:query">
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
