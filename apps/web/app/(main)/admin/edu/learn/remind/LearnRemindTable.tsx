// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Edit, Bell } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { Tooltip } from '@/components/feedback'
import type { Remind } from './types'
import { TYPE_MAP, formatRemindTime } from './helpers'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: Remind[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  noEndpoint: boolean
  onEdit: (r: Remind) => void
  onDelete: (r: Remind) => void
  deletePending: boolean
}

export function LearnRemindTable({
  list,
  isLoading,
  error,
  onRetry,
  noEndpoint,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.learn.remind')
  if (error && !noEndpoint) {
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
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (r) => (
        <>
          <div className="font-medium">{r.title}</div>
          {r.content && (
            <div className="max-w-xs break-words text-label text-muted-foreground">{r.content}</div>
          )}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colUser'),
      render: (r) => <>{r.userName ?? r.userId}</>,
    },
    {
      key: 'c3',
      title: t('colType'),
      render: (r) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent bg-sky-500/10 text-sky-600 hover:bg-transparent dark:text-sky-400',
            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
          )}
        >
          {t(TYPE_MAP[r.type] ?? 'type.unknown')}
        </Badge>
      ),
    },
    {
      key: 'c4',
      title: t('colRemindAt'),
      render: (r) => <>{formatRemindTime(r.remindAt)}</>,
    },
    {
      key: 'c5',
      title: t('colRead'),
      render: (r) => (
        <>
          {r.isRead ? (
            <span className="text-label text-muted-foreground">{t('read')}</span>
          ) : (
            <span className="text-label font-medium text-rose-600 dark:text-rose-400">
              {t('unread')}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('edit')}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(r)}
              aria-label={`${t('edit')}：${r.title}`}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                onClick={() => onDelete(r)}
                disabled={deletePending}
                aria-label={`${t('delete')}：${r.title}`}
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(r, index) => String(r.id ?? index)}
      loading={isLoading}
      emptyState={
        noEndpoint ? (
          <>
            <Bell className="empty-state-icon" />
            {t('noEndpoint')}
          </>
        ) : (
          <>
            <Bell className="empty-state-icon" />
            {t('noData')}
          </>
        )
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
