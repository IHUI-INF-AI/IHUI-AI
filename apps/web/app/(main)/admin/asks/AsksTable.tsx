// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Edit, CheckCircle2 } from 'lucide-react'
import { Badge, Button, DataTable, type DataTableColumn, StatusPill } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { TruncatedText } from '@/components/common'
import { STATUS_META } from './helpers'
import type { AskItem } from './types'
import { useDataTableLabels } from '@/hooks/use-data-table-labels'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { createDateFormatter } from '@/lib/date-format'

interface Props {
  list: AskItem[]
  isLoading: boolean
  error: Error | null
  auditPending: boolean
  deletePending: boolean
  page: number
  pageSize: number
  total: number
  totalPages: number
  onPageChange: (p: number) => void
  onPageSizeChange: (s: number) => void
  onEdit: (item: AskItem) => void
  onAudit: (item: AskItem) => void
  onDelete: (item: AskItem) => void
}

export function AsksTable({
  list,
  isLoading,
  error,
  auditPending,
  deletePending,
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onEdit,
  onAudit,
  onDelete,
}: Props) {
  const dtLabels = useDataTableLabels()
  const t = useTranslations('admin.asks')
  const locale = useLocale()
  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthDay'), [locale])

  const columns = React.useMemo<DataTableColumn<AskItem>[]>(
    () => [
      {
        id: 'title',
        accessorKey: 'title',
        header: t('colTitle'),
        size: 240,
        cell: ({ row }) => (
          <div className="max-w-xs">
            <TruncatedText value={row.original.title} className="font-medium" />
            {row.original.categoryName && (
              <div className="text-label text-muted-foreground">{row.original.categoryName}</div>
            )}
          </div>
        ),
      },
      {
        id: 'user',
        accessorKey: 'userName',
        header: t('colUser'),
        size: 120,
        cell: ({ row }) => row.original.user?.nickname ?? row.original.userName ?? '-',
      },
      {
        id: 'answerCount',
        accessorKey: 'answerCount',
        header: t('colAnswerCount'),
        size: 90,
        cell: ({ row }) => row.original.answerCount,
      },
      {
        id: 'isResolved',
        accessorKey: 'isResolved',
        header: t('colResolved'),
        size: 110,
        filterFn: (row, _id, value) => {
          const v = String(value).toLowerCase()
          if (v === 'true' || v === '1' || v === 'yes') return row.original.isResolved
          if (v === 'false' || v === '0' || v === 'no') return !row.original.isResolved
          return true
        },
        cell: ({ row }) =>
          row.original.isResolved ? (
            <span className="inline-flex items-center gap-1 text-label text-emerald-600 dark:text-emerald-500">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('resolved')}
            </span>
          ) : (
            <span className="text-label text-muted-foreground">{t('unresolved')}</span>
          ),
      },
      {
        id: 'status',
        accessorKey: 'status',
        header: t('colStatus'),
        size: 110,
        filterFn: (row, _id, value) => String(row.original.status) === String(value),
        cell: ({ row }) => {
          // STATUS_META 是以 AskStatus 封闭集为键的完备 Record(G-815966):
          // 查表恒命中,不允许也不需要 `?? 默认` 兜底 —— 漏档应在编译期红,而非运行时吞。
          const meta = STATUS_META[row.original.status]
          return (
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                  meta.cls,
                ),
              )}
            >
              {t(meta.label)}
            </Badge>
          )
        },
      },
      {
        id: 'createdAt',
        accessorKey: 'createdAt',
        header: t('colCreatedAt'),
        size: 130,
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {dateFmt.format(new Date(row.original.createdAt))}
          </span>
        ),
      },
      {
        id: 'actions',
        header: t('colActions'),
        size: 150,
        enableSorting: false,
        enableColumnFilter: false,
        cell: ({ row }) => (
          <div className="flex flex-nowrap items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0"
                onClick={() => onEdit(row.original)}
              >
                <Edit className="h-4 w-4 shrink-0" />
              </Button>
            </Tooltip>
            {row.original.status !== 1 && (
              <Tooltip content={t('audit')}>
                <span className="inline-flex">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0"
                    onClick={() => onAudit(row.original)}
                    disabled={auditPending}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  </Button>
                </span>
              </Tooltip>
            )}
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  onClick={() => onDelete(row.original)}
                  disabled={deletePending}
                  className="shrink-0"
                  iconClassName="h-4 w-4 shrink-0"
                />
              </span>
            </Tooltip>
          </div>
        ),
      },
    ],
    [t, dateFmt, auditPending, deletePending, onEdit, onAudit, onDelete],
  )

  return (
    <DataTable
      columns={columns}
      data={list}
      manualPagination
      pageCount={totalPages}
      controlledPageIndex={page - 1}
      controlledPageSize={pageSize}
      controlledTotal={total}
      onPageIndexChange={(i) => onPageChange(i + 1)}
      onPageSizeChange={onPageSizeChange}
      loading={isLoading}
      error={error}
      loadingText={t('loading')}
      emptyText={t('noData')}
      enableColumnResize
      enableColumnFilters
      enableRowExpansion
      expandOnRowClick
      renderExpandedRow={(row) => (
        <div className="space-y-2 text-body">
          <div>
            <div className="text-label font-medium text-muted-foreground">{t('tableContent')}</div>
            <div className="mt-1 whitespace-pre-wrap">{row.original.content || '-'}</div>
          </div>
          {row.original.tags && row.original.tags.length > 0 && (
            <div>
              <div className="text-label font-medium text-muted-foreground">{t('tableTags')}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {row.original.tags.map((tag) => (
                  <StatusPill
                    key={tag}
                    className="rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground"
                  >
                    {tag}
                  </StatusPill>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-4 text-label text-muted-foreground">
            <span>{t('tableViews', { count: row.original.viewCount })}</span>
            <span>{t('tableLikes', { count: row.original.likeCount })}</span>
            <span>{t('tableAnswers', { count: row.original.answerCount })}</span>
          </div>
        </div>
      )}
      labels={dtLabels}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
