// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Edit, FileText } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { formatDateOnly } from '@/lib/date-utils'
import type { Template } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Template[]
  isLoading: boolean
  error: string | null
  onRetry?: () => void
  deletePending: boolean
  onEdit: (t: Template) => void
  onDelete: (id: string) => void
}

export function CertTemplateTable({
  rows,
  isLoading,
  error,
  onRetry,
  deletePending,
  onEdit,
  onDelete,
}: Props) {
  const t = useTranslations('admin.eduCertTemplate')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (row) => <>{row.name}</>,
    },
    {
      key: 'c2',
      title: t('colDescription'),
      render: (row) => (
        <>
          <div className="max-w-xs break-words text-label text-muted-foreground">
            {row.description ?? '-'}
          </div>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colStatus'),
      render: (row) => {
        const enabled = row.status === 1
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  enabled
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                    : 'bg-muted text-muted-foreground',
                ),
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  enabled ? 'bg-emerald-500' : 'bg-muted-foreground',
                )}
              />
              {enabled ? t('enabled') : t('disabled')}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c4',
      title: t('colCreatedAt'),
      render: (row) => <>{formatDateOnly(row.createdAt)}</>,
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (row) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('edit')}
                onClick={() => onEdit(row)}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  aria-label={t('delete')}
                  onClick={() => onDelete(row.id)}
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
      rowKey={(row, index) => String(row.id ?? index)}
      loading={isLoading}
      errorState={
        error ? (
          <ErrorState
            dense
            message={t('templateLoadFailed')}
            hint={error}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : undefined
      }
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
