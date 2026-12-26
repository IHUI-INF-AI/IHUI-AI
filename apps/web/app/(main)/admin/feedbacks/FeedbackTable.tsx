// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useRouter } from 'next/navigation'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { formatLocalDateTime } from '@/lib/date-utils'
import { MessageSquare, Edit } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'

import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { DataTable, type Column } from '@/components/data'
import {
  TYPE_ICON,
  TYPE_BADGE,
  STATUS_BADGE,
  PRIORITY_BADGE,
  STATUS_KEY,
  PRIORITY_KEY,
} from '@/lib/feedback'
import type { AdminFeedbackItem } from './types'

interface FeedbackTableProps {
  list: AdminFeedbackItem[]
  isLoading: boolean
  error: Error | null
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onEdit: (fb: AdminFeedbackItem) => void
  onDelete: (fb: AdminFeedbackItem) => void
}

export function FeedbackTable({
  list,
  isLoading,
  error,
  page,
  pageSize,
  total,
  onPageChange,
  onEdit,
  onDelete,
}: FeedbackTableProps) {
  const t = useTranslations('admin.feedbacks')
  const tf = useTranslations('feedback')
  const locale = useLocale()
  const router = useRouter()

  const columns: Column<AdminFeedbackItem>[] = [
    {
      key: 'user',
      title: t('user'),
      render: (fb) => <span className="font-medium">{fb.user ?? fb.creator ?? '-'}</span>,
    },
    {
      key: 'type',
      title: t('type'),
      render: (fb) => {
        const TypeIcon = TYPE_ICON[fb.type]
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                TYPE_BADGE[fb.type],
              ),
            )}
          >
            <TypeIcon className="h-3 w-3" />
            {tf(`type_${fb.type}`)}
          </Badge>
        )
      },
    },
    {
      key: 'title',
      title: t('title_col'),
      render: (fb) => <span className="block max-w-xs break-words">{fb.title}</span>,
    },
    {
      key: 'filePath',
      title: t('image'),
      render: (fb) =>
        fb.filePath ? (
          <img src={fb.filePath} alt={t('altImage')} className="h-10 w-10 rounded object-cover" />
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'status',
      title: t('status'),
      render: (fb) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              STATUS_BADGE[fb.status],
            ),
          )}
        >
          {tf(STATUS_KEY[fb.status] ?? 'statusUnknown')}
        </Badge>
      ),
    },
    {
      key: 'priority',
      title: t('priority'),
      render: (fb) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              PRIORITY_BADGE[fb.priority],
            ),
          )}
        >
          {tf(PRIORITY_KEY[fb.priority] ?? 'priorityUnknown')}
        </Badge>
      ),
    },
    {
      key: 'feedback',
      title: t('feedback'),
      render: (fb) => <span className="block max-w-xs break-words">{fb.feedback ?? '-'}</span>,
    },
    {
      key: 'feedbackPath',
      title: t('feedbackImage'),
      render: (fb) =>
        fb.feedbackPath ? (
          <img
            src={fb.feedbackPath}
            alt={fb.feedback?.slice(0, 30) || t('altAttachment')}
            className="h-10 w-10 rounded object-cover"
          />
        ) : (
          <span className="text-label text-muted-foreground">-</span>
        ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (fb) => (
        <span className="text-muted-foreground">{formatLocalDateTime(fb.createdAt, locale)}</span>
      ),
    },
    {
      key: 'actions',
      title: t('actions'),
      align: 'right',
      render: (fb) => (
        <div className="flex justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation()
              onEdit(fb)
            }}
          >
            <Edit className="h-4 w-4" />
            {t('edit')}
          </Button>
          <HasPermi code="ai:userfeedback:remove">
            <RowDeleteButton
              aria-label={t('ariaDelete')}
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(fb)
              }}
              tone="default"
              iconClassName="h-4 w-4"
            />
          </HasPermi>
        </div>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={error ? [] : list}
      rowKey={(fb) => fb.id}
      loading={isLoading}
      emptyState={
        error ? (
          <span className="text-destructive">{toUserFriendlyMessage(error)}</span>
        ) : (
          <div>
            <MessageSquare className="empty-state-icon" />
            {t('noData')}
          </div>
        )
      }
      pagination={{ page, pageSize, total }}
      onPageChange={onPageChange}
      onRowClick={(fb) => router.push(`/feedback/${fb.id}`)}
      rowClassName="cursor-pointer"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
