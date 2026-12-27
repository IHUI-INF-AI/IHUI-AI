// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { Edit, FileText, ListChecks } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import type { Paper } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Paper[]
  isLoading: boolean
  error: unknown
  onEdit: (p: Paper) => void
  onDelete: (p: Paper) => void
  deletePending: boolean
  onRetry: () => void
}

/** i18n 静态映射表 — 用于消除 `t(`status.${var}`)` 动态拼接 */
const STATUS_KEY: Record<string, string> = {
  published: 'status.published',
  unpublished: 'status.unpublished',
}

export function ExamTable({
  rows,
  isLoading,
  error,
  onEdit,
  onDelete,
  deletePending,
  onRetry,
}: Props) {
  const t = useTranslations('admin.edu.exam.index')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (p) => (
        <>
          <div className="font-medium">{p.title}</div>
          {p.description ? (
            <div className="max-w-xs break-words text-label text-muted-foreground">
              {p.description}
            </div>
          ) : null}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colTotalScore'),
      render: (p) => <>{Number(p.totalScore)}</>,
    },
    {
      key: 'c3',
      title: t('colPassScore'),
      render: (p) => <>{Number(p.passScore)}</>,
    },
    {
      key: 'c4',
      title: t('colDuration'),
      render: (p) => <>{t('durationMinutes', { minutes: p.duration })}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (p) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                p.isPublished
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-muted text-muted-foreground',
              ),
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                p.isPublished ? 'bg-emerald-500' : 'bg-muted-foreground',
              )}
            />
            {t(STATUS_KEY[p.isPublished ? 'published' : 'unpublished'] ?? 'status.unknown')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (p) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('questionsTitle')}>
              <Button asChild variant="ghost" size="icon-sm">
                <Link
                  href={`/admin/edu/exam/questions?paperId=${p.id}`}
                  aria-label={t('questionsTitle')}
                >
                  <ListChecks className="h-4 w-4" />
                </Link>
              </Button>
            </Tooltip>
            <Tooltip content={t('editTitle')}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('editTitle')}
                onClick={() => onEdit(p)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('deleteTitle')}>
              <span className="inline-flex">
                <RowDeleteButton
                  aria-label={t('deleteTitle')}
                  onClick={() => onDelete(p)}
                  disabled={deletePending}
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
      rowKey={(p, index) => String(p.id ?? index)}
      loading={isLoading}
      emptyState={
        error ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : rows.length === 0 ? (
          <>
            <FileText className="empty-state-icon" />
            {t('emptyExams')}
          </>
        ) : null
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
