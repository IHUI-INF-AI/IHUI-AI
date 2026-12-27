// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { Edit, GraduationCap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { LEVEL_MAP, LEVEL_KEY, STATUS_KEY } from './helpers'
import type { Student } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Student[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  onEdit: (s: Student) => void
  onDelete: (s: Student) => void
  deletePending: boolean
}

export function StudentTable({
  rows,
  isLoading,
  error,
  onRetry,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.student')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colNickname'),
      render: (s) => <>{s.nickname ?? s.id.slice(0, 8)}</>,
    },
    {
      key: 'c2',
      title: t('colContact'),
      render: (s) => <>{[s.phone, s.email].filter(Boolean).join(' / ') || '-'}</>,
    },
    {
      key: 'c3',
      title: t('colLevel'),
      render: (s) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              'inline-flex items-center rounded-md bg-sky-500/10 px-2 py-0.5 text-label font-medium text-sky-600 dark:text-sky-400',
            )}
          >
            {(() => {
              const lv = LEVEL_MAP[s.level]
              return lv ? t(LEVEL_KEY[lv] ?? 'level.unknown') : `L${s.level}`
            })()}
          </Badge>
        </>
      ),
    },
    {
      key: 'c4',
      title: t('colSignup'),
      render: (s) => <>{s.signupCount ?? 0}</>,
    },
    {
      key: 'c5',
      title: t('colLearnHours'),
      render: (s) => <>{Number(s.learnHours ?? 0)}h</>,
    },
    {
      key: 'c6',
      title: t('colStatus'),
      render: (s) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                s.status === 1
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : s.status === 2
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            {t(STATUS_KEY[s.status] ?? 'statusDisabled')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (s) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('viewDetail')}>
              <span className="inline-flex">
                <Button asChild variant="ghost" size="icon-sm">
                  <Link
                    href={`/admin/edu/student/detail?id=${encodeURIComponent(s.id)}`}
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
                onClick={() => onEdit(s)}
              >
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
      rowKey={(s, index) => String(s.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <GraduationCap className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
