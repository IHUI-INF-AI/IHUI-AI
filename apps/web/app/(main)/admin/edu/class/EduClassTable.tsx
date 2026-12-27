// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Users, Edit } from 'lucide-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { BUSINESS_LINE_KEY } from './helpers'
import type { ClassGroup } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: ClassGroup[]
  isLoading: boolean
  error: unknown
  onRetry?: () => void
  deletePending: boolean
  onEdit: (c: ClassGroup) => void
  onDelete: (c: ClassGroup) => void
}

export function EduClassTable({
  list,
  isLoading,
  error,
  onRetry,
  deletePending,
  onEdit,
  onDelete,
}: Props) {
  const t = useTranslations('admin.edu.class')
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
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colClass'),
      render: (c) => <>{c.name}</>,
    },
    {
      key: 'c2',
      title: t('colGrade'),
      render: (c) => <>{c.grade ?? '-'}</>,
    },
    {
      key: 'c3',
      title: t('colBusinessLine'),
      render: (c) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent bg-sky-500/10 text-sky-600 hover:bg-transparent dark:text-sky-400',
            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
          )}
        >
          {t(BUSINESS_LINE_KEY[c.businessLine] ?? 'business.other')}
        </Badge>
      ),
    },
    {
      key: 'c4',
      title: t('colTerm'),
      render: (c) => <>{c.termName ?? '-'}</>,
    },
    {
      key: 'c5',
      title: t('colStudents'),
      render: (c) => <>{c.studentCount}</>,
    },
    {
      key: 'c6',
      title: t('colPeriod'),
      render: (c) =>
        c.startDate && c.endDate ? (
          <>
            {c.startDate} ~ {c.endDate}
          </>
        ) : (
          <>-</>
        ),
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('members')}>
            <Button asChild variant="ghost" size="icon-sm">
              <Link
                href={`/admin/edu/class/members?classId=${encodeURIComponent(c.id)}`}
                aria-label={`${t('members')}：${c.name}`}
              >
                <Users className="h-4 w-4" />
              </Link>
            </Button>
          </Tooltip>
          <Tooltip content={t('edit')}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onEdit(c)}
              aria-label={`${t('edit')}：${c.name}`}
            >
              <Edit className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('delete')}>
            <span className="inline-flex">
              <RowDeleteButton
                onClick={() => onDelete(c)}
                disabled={deletePending}
                aria-label={`${t('delete')}：${c.name}`}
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
      rowKey={(c, index) => String(c.id ?? index)}
      loading={isLoading}
      emptyState={
        <div className="flex flex-col items-center gap-2">
          <Users className="empty-state-icon" />
          {t('empty')}
        </div>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
