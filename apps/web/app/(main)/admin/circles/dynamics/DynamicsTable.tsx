// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { MessageSquare, FileText, CheckCircle2, XCircle } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Avatar } from '@/components/data/Avatar'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import type { CirclePost, CirclePostStatus } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { createDateFormatter } from '@/lib/date-format'

interface Props {
  list: CirclePost[]
  isLoading: boolean
  deletePending: boolean
  auditPending: boolean
  onComments: (item: CirclePost) => void
  onDelete: (item: CirclePost) => void
  onAudit: (item: CirclePost, status: Exclude<CirclePostStatus, 'deleted'>) => void
}

const dateFormatter = createDateFormatter('zh-CN', 'yearMonthDayTime')

const STATUS_STYLE: Record<CirclePostStatus, string> = {
  published: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  rejected: 'bg-rose-500/10 text-rose-600 dark:text-rose-500',
  deleted: 'bg-muted text-muted-foreground',
}

const STATUS_DOT: Record<CirclePostStatus, string> = {
  published: 'bg-emerald-500',
  pending: 'bg-amber-500',
  rejected: 'bg-rose-500',
  deleted: 'bg-muted-foreground/50',
}

const STATUS_LABEL: Record<CirclePostStatus, string> = {
  published: 'statusPublished',
  pending: 'statusPending',
  rejected: 'statusRejected',
  deleted: 'statusDeleted',
}

export function DynamicsTable({
  list,
  isLoading,
  deletePending,
  auditPending,
  onComments,
  onDelete,
  onAudit,
}: Props) {
  const t = useTranslations('admin.circlesDynamics')

  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colContent'),
      render: (item) => (
        <>
          <div className="line-clamp-2 text-body">{item.content}</div>
          {item.images.length > 0 && (
            <div className="mt-1 text-label text-muted-foreground">
              {t('imageCount', { count: item.images.length })}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colAuthor'),
      render: (item) => (
        <>
          <div className="flex items-center gap-2">
            <Avatar src={item.author.avatar ?? undefined} name={item.author.nickname} size="xs" />
            <span className="text-body">{item.author.nickname || '-'}</span>
          </div>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colCircle'),
      render: (item) => <>{item.circle.name || '-'}</>,
    },
    {
      key: 'c4',
      title: t('colCounts'),
      render: (item) => (
        <>
          <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 text-label text-muted-foreground min-[768px]:grid-cols-2">
            <span>
              {t('view')} {item.viewCount}
            </span>
            <span>
              {t('comment')} {item.commentCount}
            </span>
            <span>
              {t('like')} {item.likeCount}
            </span>
            <span>
              {t('favorite')} {item.favoriteCount}
            </span>
          </div>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (item) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                STATUS_STYLE[item.status],
              ),
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-md', STATUS_DOT[item.status])} />
            {t(STATUS_LABEL[item.status])}
          </Badge>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colCreatedAt'),
      render: (item) => <>{dateFormatter.format(new Date(item.createdAt))}</>,
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (item) => {
        const canAudit = item.status !== 'deleted'
        const canPublish = item.status !== 'published' && item.status !== 'deleted'
        const canReject = item.status !== 'rejected' && item.status !== 'deleted'
        return (
          <>
            <div className="flex flex-nowrap items-center justify-end gap-1">
              {canPublish && (
                <Tooltip content={t('auditPublish')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onAudit(item, 'published')}
                      disabled={auditPending}
                      className="shrink-0 text-emerald-600 hover:text-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    </Button>
                  </span>
                </Tooltip>
              )}
              {canReject && (
                <Tooltip content={t('auditReject')}>
                  <span className="inline-flex">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onAudit(item, 'rejected')}
                      disabled={auditPending}
                      className="shrink-0 text-rose-600 hover:text-rose-700"
                    >
                      <XCircle className="h-4 w-4 shrink-0" />
                    </Button>
                  </span>
                </Tooltip>
              )}
              <Tooltip content={t('comments')}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0"
                  onClick={() => onComments(item)}
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                </Button>
              </Tooltip>
              {canAudit && (
                <Tooltip content={t('delete')}>
                  <span className="inline-flex">
                    <RowDeleteButton
                      onClick={() => onDelete(item)}
                      disabled={deletePending}
                      className="shrink-0"
                      iconClassName="h-4 w-4 shrink-0"
                    />
                  </span>
                </Tooltip>
              )}
            </div>
          </>
        )
      },
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(item, index) => String(item.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <FileText className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
