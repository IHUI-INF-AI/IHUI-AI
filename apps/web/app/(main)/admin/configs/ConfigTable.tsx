// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Edit } from 'lucide-react'
import { Badge, Button } from '@ihui/ui-react'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { CATEGORY_KEY } from './helpers'
import type { Config } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: Config[]
  isLoading: boolean
  isError: boolean
  delPending: boolean
  onEdit: (c: Config) => void
  onDelete: (c: Config) => void
}

export function ConfigTable({ list, isLoading, isError, delPending, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.configs')

  const columns: Column<Config>[] = [
    {
      key: 'key',
      title: t('colKey'),
      render: (c) => (
        <div>
          <div className="font-medium">{c.key}</div>
          {c.description && <div className="text-label text-muted-foreground">{c.description}</div>}
        </div>
      ),
    },
    {
      key: 'value',
      title: t('colValue'),
      render: (c) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={c.value || '-'} className="max-w-[240px]" mono />
        </span>
      ),
    },
    {
      key: 'type',
      title: t('colType'),
      render: (c) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            'inline-flex rounded-md bg-muted px-2 py-0.5 text-label font-medium',
          )}
        >
          {c.type}
        </Badge>
      ),
    },
    {
      key: 'category',
      title: t('colCategory'),
      render: (c) => (
        <span className="text-muted-foreground">
          {t(CATEGORY_KEY[c.category] ?? 'categories.unknown')}
        </span>
      ),
    },
    {
      key: 'public',
      title: t('colPublic'),
      render: (c) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
              c.isPublic
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                : 'bg-muted text-muted-foreground',
            ),
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-md',
              c.isPublic ? 'bg-emerald-500' : 'bg-muted-foreground/50',
            )}
          />
          {c.isPublic ? t('public') : t('private')}
        </Badge>
      ),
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
          <RowDeleteButton disabled={delPending} onClick={() => onDelete(c)}>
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
      emptyState={isError ? undefined : t('noData')}
      errorState={isError ? t('noData') : undefined}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
