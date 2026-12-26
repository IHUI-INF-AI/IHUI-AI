// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations, useLocale } from 'next-intl'
import { formatShortDateWithYear } from '@/lib/date-utils'
import { Pin, Edit } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data/DataTable'
import { TYPE_BADGE } from './helpers'
import { ANN_TYPE_KEY } from '@/lib/content'
import { useConfirm } from '@/hooks/use-confirm'
import type { Announcement } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: Announcement[]
  isLoading: boolean
  isError: boolean
  deletePending: boolean
  onEdit: (a: Announcement) => void
  onDelete: (id: string) => void
}

export function AnnouncementTable({
  list,
  isLoading,
  isError,
  deletePending,
  onEdit,
  onDelete,
}: Props) {
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const t = useTranslations('admin.announcements')
  const locale = useLocale()
  const columns: Column<Announcement>[] = [
    {
      key: 'title',
      title: t('colTitle'),
      render: (a) => (
        <div className="flex items-center gap-2 font-medium">
          {a.isPinned && <Pin className="h-3.5 w-3.5 text-amber-500" />}
          <span>{a.title}</span>
        </div>
      ),
    },
    {
      key: 'type',
      title: t('colType'),
      render: (a) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn('inline-flex rounded-md px-2 py-0.5 text-label font-medium', TYPE_BADGE[a.type]),
          )}
        >
          {t(ANN_TYPE_KEY[a.type] ?? 'types.unknown')}
        </Badge>
      ),
    },
    {
      key: 'pinned',
      title: t('colPinned'),
      render: (a) => (
        <span className="text-muted-foreground">{a.isPinned ? t('yes') : t('no')}</span>
      ),
    },
    {
      key: 'published',
      title: t('colPublished'),
      render: (a) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              a.isPublished
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                : 'bg-muted text-muted-foreground',
            ),
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-md',
              a.isPublished ? 'bg-emerald-500' : 'bg-muted-foreground/50',
            )}
          />
          {a.isPublished ? t('published') : t('draft')}
        </Badge>
      ),
    },
    {
      key: 'publishedAt',
      title: t('colPublishedAt'),
      render: (a) => (
        <span className="text-muted-foreground">
          {a.publishedAt ? formatShortDateWithYear(a.publishedAt, locale) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => onEdit(a)}>
            <Edit className="h-4 w-4" />
            {t('edit')}
          </Button>
          <RowDeleteButton
            disabled={deletePending}
            onClick={() => {
              void confirm({ title: t('deleteConfirm'), variant: 'destructive' }).then((ok) => {
                if (ok) onDelete(a.id)
              })
            }}
          >
            {t('delete')}
          </RowDeleteButton>
        </div>
      ),
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(a) => a.id}
        loading={isLoading}
        emptyState={t('noData')}
        errorState={isError ? t('noData') : undefined}
      />
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
