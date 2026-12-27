// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Tag, Pencil } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { formatLocalDateTime } from '@/lib/date-utils'
import { confirmDeleteAction } from '@/components/feedback'
import { useTranslations, useLocale } from 'next-intl'

import { cn } from '@/lib/utils'
import { Badge, Button, Switch } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import type { Category } from './types'

interface CategoryTableProps {
  list: Category[]
  isLoading: boolean
  error: Error | null
  togglePaidPending: boolean
  deletePending: boolean
  onEdit: (cat: Category) => void
  onDelete: (cat: Category) => void
  onTogglePaid: (cat: Category, enable: boolean) => void
}

export function CategoryTable({
  list,
  isLoading,
  error,
  togglePaidPending,
  deletePending,
  onEdit,
  onDelete,
  onTogglePaid,
}: CategoryTableProps) {
  const t = useTranslations('admin.agents.categories')
  const tc = useTranslations('common')
  const locale = useLocale()
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (c) => <>{c.name}</>,
    },
    {
      key: 'c2',
      title: t('colDescription'),
      render: (c) => (
        <>
          <span className="break-words">{c.description || '-'}</span>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colIcon'),
      render: (c) => <>{c.icon || '-'}</>,
    },
    {
      key: 'c4',
      title: t('colSort'),
      render: (c) => <>{c.sort}</>,
    },
    {
      key: 'c5',
      title: t('colStatus'),
      render: (c) => {
        const enabled = c.status === '1'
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
                  'h-1.5 w-1.5 rounded-md',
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
      key: 'c6',
      title: t('colPaid'),
      render: (c) => (
        <>
          <Switch
            checked={c.isPaid}
            disabled={togglePaidPending}
            onCheckedChange={(v: boolean) => onTogglePaid(c, v)}
            aria-label={t('colPaid')}
          />
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colCreatedAt'),
      render: (c) => <>{formatLocalDateTime(c.createdAt, locale)}</>,
    },
    {
      key: 'c8',
      title: t('colActions'),
      align: 'right',
      render: (c) => (
        <>
          <div className="flex justify-end gap-1">
            <Tooltip content={tc('edit')}>
              <Button size="icon-sm" variant="ghost" onClick={() => onEdit(c)}>
                <Pencil className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={tc('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    confirmDeleteAction(t('deleteConfirm'), () => onDelete(c))
                  }}
                  disabled={deletePending}
                  tone="default"
                  iconClassName="h-4 w-4"
                />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(c, index) => String(c.categoryId ?? index)}
      loading={isLoading}
      errorState={error ? <>{toUserFriendlyMessage(error)}</> : undefined}
      emptyState={
        <>
          <Tag className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
