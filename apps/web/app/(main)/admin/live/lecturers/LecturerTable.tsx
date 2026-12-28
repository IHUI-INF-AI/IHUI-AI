// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Edit, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Avatar } from '@/components/data/Avatar'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import type { Lecturer } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  list: Lecturer[]
  isLoading: boolean
  error: Error | null
  onEdit: (l: Lecturer) => void
  onDelete: (l: Lecturer) => void
  deletePending: boolean
}

export function LecturerTable({ list, isLoading, error, onEdit, onDelete, deletePending }: Props) {
  const t = useTranslations('admin.live')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (l) => (
        <>
          <div className="flex items-center gap-2">
            <Avatar src={l.avatar ?? undefined} name={l.name} size="sm" />
            <span className="font-medium">{l.name}</span>
          </div>
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colTitle'),
      render: (l) => <>{l.title ?? <span className="text-muted-foreground">—</span>}</>,
    },
    {
      key: 'c3',
      title: t('colSort'),
      render: (l) => <>{l.sort}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (l) => {
        const enabled = l.status === 1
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
      render: (l) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="icon-sm" onClick={() => onEdit(l)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => onDelete(l)} disabled={deletePending} />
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
      rowKey={(l, index) => String(l.id ?? index)}
      loading={isLoading}
      errorState={error ? <>{toUserFriendlyMessage(error)}</> : undefined}
      emptyState={
        <>
          <Users className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
