// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Edit, BookOpen, ListOrdered } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import type { Lesson } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Lesson[]
  isLoading: boolean
  error: Error | null
  onEdit: (l: Lesson) => void
  onDelete: (l: Lesson) => void
  deletePending: boolean
}

export function LearnTable({ rows, isLoading, error, onEdit, onDelete, deletePending }: Props) {
  const t = useTranslations('admin.edu.learn.index')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (l) => (
        <>
          <div className="font-medium">{l.title}</div>
          {l.intro ? (
            <div className="max-w-xs break-words text-label text-muted-foreground">{l.intro}</div>
          ) : null}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colCategory'),
      render: (l) => <>{l.categoryName ?? <span className="text-muted-foreground">—</span>}</>,
    },
    {
      key: 'c3',
      title: t('colLecturer'),
      render: (l) => <>{l.lecturerName ?? '-'}</>,
    },
    {
      key: 'c4',
      title: t('colSignup'),
      render: (l) => <>{l.signupCount}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (l) => (
        <>
          <div className="flex flex-col gap-1">
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex w-fit items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  l.isPublished
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                    : 'bg-muted text-muted-foreground',
                ),
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  l.isPublished ? 'bg-emerald-500' : 'bg-muted-foreground',
                )}
              />
              {l.isPublished ? t('published') : t('unpublished')}
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex w-fit items-center rounded-md px-2 py-0.5 text-label font-medium',
                  l.isFree
                    ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                ),
              )}
            >
              {l.isFree ? t('free') : t('paid')}
            </Badge>
          </div>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (l) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('chapters')}>
              <Button asChild variant="ghost" size="sm">
                <Link
                  href={`/admin/edu/course/chapters?lessonId=${l.id}`}
                  aria-label={t('chapters')}
                >
                  <ListOrdered className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="sm" onClick={() => onEdit(l)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => onDelete(l)} disabled={deletePending} />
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
      rowKey={(l, index) => String(l.id ?? index)}
      loading={isLoading}
      errorState={error ? toUserFriendlyMessage(error) : undefined}
      emptyState={
        <>
          <BookOpen className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
