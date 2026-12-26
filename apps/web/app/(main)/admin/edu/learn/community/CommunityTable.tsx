// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Edit, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { STATUS_MAP } from './helpers'
import type { Topic } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Topic[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  noEndpoint: boolean
  onEdit: (t: Topic) => void
  onDelete: (t: Topic) => void
  deletePending: boolean
}

export function CommunityTable({
  rows,
  isLoading,
  error,
  onRetry,
  noEndpoint,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.learn.community')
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
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (topic) => (
        <>
          <div className="flex items-center gap-2">
            {topic.isPinned && (
              <span className="inline-flex items-center rounded bg-amber-500/10 px-1 py-0.5 text-label font-medium text-amber-600 dark:text-amber-400">
                {t('pinned')}
              </span>
            )}
            <span className="font-medium">{topic.title}</span>
          </div>
          {topic.lessonTitle && (
            <div className="text-label text-muted-foreground">{topic.lessonTitle}</div>
          )}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colAuthor'),
      render: (topic) => <>{topic.userName ?? topic.userId.slice(0, 8)}</>,
    },
    {
      key: 'c3',
      title: t('colReplies'),
      render: (topic) => <>{topic.replyCount}</>,
    },
    {
      key: 'c4',
      title: t('colViews'),
      render: (topic) => <>{topic.viewCount}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (topic) => {
        const st = STATUS_MAP[topic.status] ?? {
          label: '',
          cls: 'bg-muted text-muted-foreground',
        }
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                  st.cls,
                ),
              )}
            >
              {st.label ? t(st.label) : topic.status}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (topic) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(topic)}
                aria-label={`${t('edit')}：${topic.title}`}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  onClick={() => onDelete(topic)}
                  disabled={deletePending}
                  aria-label={`${t('delete')}：${topic.title}`}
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
      rowKey={(topic, index) => String(topic.id ?? index)}
      loading={isLoading}
      emptyState={
        noEndpoint ? (
          <>
            <Users className="empty-state-icon" />
            {t('endpointNotConfigured')}
          </>
        ) : rows.length === 0 ? (
          <>
            <Users className="empty-state-icon" />
            {t('empty')}
          </>
        ) : null
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
