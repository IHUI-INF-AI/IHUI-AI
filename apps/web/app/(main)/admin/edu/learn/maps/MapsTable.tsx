// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Edit, MapIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Image from 'next/image'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { isNotFound } from '@/lib/api-error'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import { STATUS_MAP } from './helpers'
import type { Map } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Map[]
  isLoading: boolean
  error: unknown
  onEdit: (m: Map) => void
  onDelete: (id: string) => void
  deletePending: boolean
  onRetry: () => void
}

export function MapsTable({
  rows,
  isLoading,
  error,
  onEdit,
  onDelete,
  deletePending,
  onRetry,
}: Props) {
  const t = useTranslations('admin.edu.learn.maps')
  const noEndpoint = isNotFound(error)
  const showError = !!error && !noEndpoint
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (m) => <>{m.title}</>,
    },
    {
      key: 'c2',
      title: t('colCover'),
      render: (m) => (
        <>
          {m.cover ? (
            <Image
              src={m.cover}
              alt={m.title}
              width={40}
              height={40}
              className="h-10 w-10 rounded object-cover"
            />
          ) : (
            <span className="text-label text-muted-foreground">—</span>
          )}
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colSort'),
      render: (m) => <>{m.sort}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (m) => {
        const status = m.isPublished ? 'published' : 'draft'
        const st = STATUS_MAP[status] ?? {
          label: status,
          cls: 'bg-muted text-muted-foreground',
        }
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                  st.cls,
                ),
              )}
            >
              {t(st.label)}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (m) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button variant="ghost" size="sm" onClick={() => onEdit(m)}>
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => onDelete(m.id)} disabled={deletePending} />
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
      rowKey={(m, index) => String(m.id ?? index)}
      loading={isLoading}
      emptyState={
        showError ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
          />
        ) : noEndpoint ? (
          <>
            <MapIcon className="empty-state-icon" />
            {t('noEndpoint')}
          </>
        ) : rows.length === 0 ? (
          <>
            <MapIcon className="empty-state-icon" />
            {t('noData')}
          </>
        ) : null
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
