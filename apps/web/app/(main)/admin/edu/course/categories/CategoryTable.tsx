// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Edit, FolderTree } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Checkbox, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { PERM } from './helpers'
import type { Category } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Category[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  ids: string[]
  allChecked: boolean
  onToggleAll: () => void
  onToggleOne: (id: string) => void
  onEdit: (r: Category) => void
  onDelete: (r: Category) => void
  deletePending: boolean
}

export function CategoryTable({
  rows,
  isLoading,
  error,
  onRetry,
  ids,
  allChecked,
  onToggleAll,
  onToggleOne,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.course.categories')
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
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: <Checkbox checked={allChecked} onCheckedChange={onToggleAll} />,
      render: (r) => (
        <>
          <Checkbox checked={ids.includes(r.id)} onCheckedChange={() => onToggleOne(r.id)} />
        </>
      ),
    },
    {
      key: 'c2',
      title: 'ID',
      render: (r) => <>{r.id}</>,
    },
    {
      key: 'c3',
      title: t('column.code'),
      render: (r) => <>{r.code}</>,
    },
    {
      key: 'c4',
      title: t('column.name'),
      render: (r) => <>{r.name || '-'}</>,
    },
    {
      key: 'c5',
      title: t('column.prentId'),
      render: (r) => <>{r.prentId ?? '-'}</>,
    },
    {
      key: 'c6',
      title: t('column.typeId'),
      render: (r) => <>{r.typeId ?? '-'}</>,
    },
    {
      key: 'c7',
      title: t('column.status'),
      render: (r) => (
        <StatusPill
          className={cn(
            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
            r.isInvalid === 1
              ? 'bg-muted text-muted-foreground'
              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
          )}
        >
          {r.isInvalid === 1 ? t('dialog.invalid') : t('dialog.valid')}
        </StatusPill>
      ),
    },
    {
      key: 'c8',
      title: t('column.sort'),
      render: (r) => <>{r.sort ?? 0}</>,
    },
    {
      key: 'c9',
      title: t('column.actions'),
      align: 'right',
      render: (r) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <HasPermi code={`${PERM}edit`}>
              <Tooltip content={t('edit')}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onEdit(r)}
                  aria-label={`${t('edit')}：${r.name || r.code}`}
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code={`${PERM}remove`}>
              <Tooltip content={t('delete')}>
                <span className="inline-flex">
                  <RowDeleteButton
                    onClick={() => onDelete(r)}
                    disabled={deletePending}
                    aria-label={`${t('delete')}：${r.name || r.code}`}
                  />
                </span>
              </Tooltip>
            </HasPermi>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(r, index) => String(r.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <FolderTree className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
