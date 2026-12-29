// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { Edit, CalendarClock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import type { Arrangement, Paper } from './types'
import { STATUS_MAP } from './helpers'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { toUserFriendlyMessage } from '@ihui/shared/utils'

interface Props {
  rows: Arrangement[]
  isLoading: boolean
  error: unknown
  papers: Paper[]
  onEdit: (a: Arrangement) => void
  onDelete: (id: string) => void
  deletePending: boolean
  onRetry: () => void
}

export function ArrangementsTable({
  rows,
  isLoading,
  error,
  papers,
  onEdit,
  onDelete,
  deletePending,
  onRetry,
}: Props) {
  const t = useTranslations('admin.edu.exam.arrangements')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c0',
      title: t('colTitle'),
      render: (a) => <>{a.title || '-'}</>,
    },
    {
      key: 'c1',
      title: t('colPaper'),
      render: (a) => (
        <>
          {a.paperTitle ?? papers.find((p) => p.id === a.paperId)?.title ?? a.paperId.slice(0, 8)}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colStartTime'),
      render: (a) => <>{formatDateTime(a.startTime) || '-'}</>,
    },
    {
      key: 'c3',
      title: t('colEndTime'),
      render: (a) => <>{formatDateTime(a.endTime) || '-'}</>,
    },
    {
      key: 'c4',
      title: t('colRoom'),
      render: (a) => <>{a.location || '-'}</>,
    },
    {
      key: 'c5',
      title: t('colInvigilator'),
      render: (a) => <>{a.invigilator || '-'}</>,
    },
    {
      key: 'c6',
      title: t('colDuration'),
      render: (a) => <>{a.duration}</>,
    },
    {
      key: 'c7',
      title: t('colStatus'),
      render: (a) => {
        const st = STATUS_MAP[a.status] ?? {
          labelKey: '',
          cls: 'bg-muted text-muted-foreground',
        }
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                st.cls,
              )}
            >
              {st.labelKey ? t(st.labelKey) : a.status}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c8',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('edit')}
                onClick={() => onEdit(a)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  aria-label={t('delete')}
                  onClick={() => onDelete(a.id)}
                  disabled={deletePending}
                />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(a, index) => String(a.id ?? index)}
      loading={isLoading}
      emptyState={
        error ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : rows.length === 0 ? (
          <>
            <CalendarClock className="empty-state-icon" />
            {t('noData')}
          </>
        ) : null
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
