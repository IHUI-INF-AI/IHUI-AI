// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { Edit, Tag } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import type { TagItem } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: TagItem[]
  tags: TagItem[]
  isLoading: boolean
  error: Error | null
  deletePending: boolean
  onEdit: (item: TagItem) => void
  onDelete: (item: TagItem) => void
}

export function ResourceTagTable({
  list,
  tags,
  isLoading,
  error,
  deletePending,
  onEdit,
  onDelete,
}: Props) {
  const t = useTranslations('admin.resources')
  const parentMap = React.useMemo(() => {
    const m = new Map<string, string>()
    tags.forEach((tg) => m.set(tg.id, tg.name))
    return m
  }, [tags])
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (tag) => <>{tag.name}</>,
    },
    {
      key: 'c2',
      title: t('colParent'),
      render: (tag) => {
        const parentName = tag.pid ? parentMap.get(tag.pid) : undefined
        return <>{parentName ?? '-'}</>
      },
    },
    {
      key: 'c3',
      title: t('colSort'),
      render: (tag) => <>{tag.sort}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (tag) => {
        const enabled = tag.status === 1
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
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (tag) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="icon-sm" onClick={() => onEdit(tag)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => onDelete(tag)} disabled={deletePending} />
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
      rowKey={(tag, index) => String(tag.id ?? index)}
      loading={isLoading}
      errorState={error ? <>{toUserFriendlyMessage(error)}</> : undefined}
      emptyState={
        <>
          <Tag className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
