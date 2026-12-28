// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { OssDriver } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: OssDriver[]
  isLoading: boolean
  deletePending: boolean
  onEdit: (c: OssDriver) => void
  onDelete: (c: OssDriver) => void
}

export function OssConfigTable({ list, isLoading, deletePending, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.oss')
  const columns: Column<OssDriver>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (c) => (
        <>
          <div className="font-medium">{c.name}</div>
          {c.description && <div className="text-label text-muted-foreground">{c.description}</div>}
        </>
      ),
    },
    {
      key: 'driver',
      title: t('colDriver'),
      render: (c) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            'inline-flex rounded-md bg-muted px-2 py-0.5 text-label font-medium',
          )}
        >
          {c.driver}
        </Badge>
      ),
    },
    {
      key: 'isEnabled',
      title: t('colEnabled'),
      render: (c) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              c.isEnabled
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                : 'bg-muted text-muted-foreground',
            ),
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              c.isEnabled ? 'bg-emerald-500' : 'bg-muted-foreground/50',
            )}
          />
          {c.isEnabled ? t('enabled') : t('disabled')}
        </Badge>
      ),
    },
    {
      key: 'isDefault',
      title: t('colDefault'),
      render: (c) => c.isDefault && <Star className="h-4 w-4 fill-amber-400 text-amber-400" />,
    },
    {
      key: 'sort',
      title: t('colSort'),
      render: (c) => <span className="text-muted-foreground">{c.sort}</span>,
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => onEdit(c)}>
            <Edit className="h-4 w-4" />
            {t('edit')}
          </Button>
          <RowDeleteButton disabled={deletePending} onClick={() => onDelete(c)}>
            {t('delete')}
          </RowDeleteButton>
        </div>
      ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(c) => c.id}
      loading={isLoading}
      emptyState={t('noData')}
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
