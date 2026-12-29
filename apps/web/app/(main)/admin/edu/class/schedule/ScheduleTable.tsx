// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Edit, CalendarDays } from 'lucide-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { STATUS_LABEL_KEY, STATUS_TONE, formatScheduleRange } from './helpers'
import type { Schedule } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Schedule[]
  isLoading: boolean
  error: unknown
  onRetry?: () => void
  onEdit: (s: Schedule) => void
  onDelete: (s: Schedule) => void
  deletePending: boolean
}

export function ScheduleTable({
  rows,
  isLoading,
  error,
  onRetry,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.eduClassSchedule')
  if (error) {
    return (
      <ErrorState
        dense
        message={t('loadFailed')}
        hint={toUserFriendlyMessage(error)}
        onRetry={onRetry}
        retryLabel={t('retry')}
      />
    )
  }
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colCourse'),
      render: (s) => <>{s.title}</>,
    },
    {
      key: 'c2',
      title: t('colClass'),
      render: (s) => <>{s.className ?? s.classId}</>,
    },
    {
      key: 'c3',
      title: t('colTeacher'),
      render: (s) => <>{s.teacherName ?? '-'}</>,
    },
    {
      key: 'c4',
      title: t('colTime'),
      render: (s) => <>{formatScheduleRange(s.startTime, s.endTime)}</>,
    },
    {
      key: 'c5',
      title: t('colLocation'),
      render: (s) => <>{s.location ?? '-'}</>,
    },
    {
      key: 'c6',
      title: t('colStatus'),
      render: (s) => (
        <Badge
          variant="outline"
          className={cn(
            'inline-flex h-auto items-center rounded-md border-transparent px-2 py-0.5 text-label font-medium hover:bg-transparent',
            STATUS_TONE[s.status] ?? 'bg-muted text-muted-foreground',
          )}
        >
          {STATUS_LABEL_KEY[s.status] ? t(STATUS_LABEL_KEY[s.status]) : s.status}
        </Badge>
      ),
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('edit')}>
            <Button variant="ghost" size="icon-sm" aria-label={t('edit')} onClick={() => onEdit(s)}>
              <Edit className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                aria-label={t('delete')}
                onClick={() => onDelete(s)}
                disabled={deletePending}
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(s, index) => String(s.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <CalendarDays className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
