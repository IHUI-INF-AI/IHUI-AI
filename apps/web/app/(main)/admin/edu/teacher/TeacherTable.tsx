// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { Edit, UserCog, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import type { Teacher } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Teacher[]
  isLoading: boolean
  error: unknown
  onRetry?: () => void
  onEdit: (tc: Teacher) => void
  onDelete: (tc: Teacher) => void
  deletePending: boolean
}

export function TeacherTable({
  rows,
  isLoading,
  error,
  onRetry,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.teacher')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colNickname'),
      render: (tc) => (
        <>
          <div className="font-medium">{tc.nickname}</div>
          {tc.phone && <div className="text-label text-muted-foreground">{tc.phone}</div>}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colEmail'),
      render: (tc) => <>{tc.email ?? '-'}</>,
    },
    {
      key: 'c3',
      title: t('colCourses'),
      render: (tc) => <>{Number(tc.courseCount ?? 0)}</>,
    },
    {
      key: 'c4',
      title: t('colStudents'),
      render: (tc) => <>{Number(tc.studentCount ?? 0)}</>,
    },
    {
      key: 'c5',
      title: t('colRating'),
      render: (tc) => (
        <>
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
            {Number(tc.rating ?? 0).toFixed(1)}
            <Star className="h-3 w-3 fill-current" />
          </span>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colStatus'),
      render: (tc) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                tc.status === 1
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            {tc.status === 1 ? t('statusActive') : t('statusInactive')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (tc) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('viewDetail')}>
              <span className="inline-flex">
                <Button asChild variant="ghost" size="icon-sm">
                  <Link
                    href={`/admin/edu/teacher/detail?id=${encodeURIComponent(tc.id)}`}
                    aria-label={t('viewDetail')}
                  >
                    <Eye className="h-4 w-4" />
                  </Link>
                </Button>
              </span>
            </Tooltip>
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('edit')}
                onClick={() => onEdit(tc)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  aria-label={t('delete')}
                  onClick={() => onDelete(tc)}
                  disabled={deletePending}
                />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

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

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(tc, index) => String(tc.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <UserCog className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
