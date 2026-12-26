// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Edit, FolderTree, Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Badge, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { TYPE_MAP } from './helpers'
import type { Material } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Material[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  noEndpoint: boolean
  onEdit: (m: Material) => void
  onDelete: (m: Material) => void
  deletePending: boolean
}

export function MaterialsTable({
  rows,
  isLoading,
  error,
  onRetry,
  noEndpoint,
  onEdit,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.learn.materials')
  if (error && !noEndpoint) {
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
      title: t('colTitle'),
      render: (m) => (
        <>
          <div className="font-medium">{m.title}</div>
          {m.fileUrl && (
            <a
              href={m.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-label text-primary hover:underline"
            >
              {t('viewFile')}
            </a>
          )}
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colType'),
      render: (m) => (
        <>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium bg-sky-500/10 text-sky-600 dark:text-sky-400',
              ),
            )}
          >
            {TYPE_MAP[m.type] ? t(TYPE_MAP[m.type] as string) : m.type}
          </Badge>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colSize'),
      render: (m) => <>{m.fileSize > 0 ? `${(m.fileSize / 1024).toFixed(1)} KB` : '-'}</>,
    },
    {
      key: 'c4',
      title: t('colDownloads'),
      render: (m) => (
        <>
          <span className="inline-flex items-center gap-1">
            <Download className="h-3.5 w-3.5 text-muted-foreground" />
            {m.downloadCount}
          </span>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colActions'),
      align: 'right',
      render: (m) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('edit')}>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(m)}
                aria-label={`${t('edit')}：${m.title}`}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </Tooltip>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton
                  onClick={() => onDelete(m)}
                  disabled={deletePending}
                  aria-label={`${t('delete')}：${m.title}`}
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
      rowKey={(m, index) => String(m.id ?? index)}
      loading={isLoading}
      emptyState={
        noEndpoint ? (
          <>
            <FolderTree className="empty-state-icon" />
            {t('endpointNotConfigured')}
          </>
        ) : (
          <>
            <FolderTree className="empty-state-icon" />
            {t('empty')}
          </>
        )
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
