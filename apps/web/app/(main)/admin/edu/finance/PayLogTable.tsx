// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Edit, Wallet } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Checkbox } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { Tooltip } from '@/components/feedback'
import { PERM } from './helpers'
import type { PayLog } from './types'
import { formatDate } from '@/lib/date-utils'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: PayLog[]
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  ids: string[]
  allChecked: boolean
  onToggleAll: () => void
  onToggleOne: (id: string) => void
  onEdit: (r: PayLog) => void
  onDelete: (r: PayLog) => void
  deletePending: boolean
}

export function PayLogTable({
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
  const t = useTranslations('admin.edu.finance.index')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: <Checkbox checked={allChecked} onCheckedChange={onToggleAll} />,
      render: (r) => (
        <>
          <Checkbox
            checked={ids.includes(String(r.id))}
            onCheckedChange={() => onToggleOne(String(r.id))}
          />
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
      title: t('colPayId'),
      render: (r) => <>{r.payId}</>,
    },
    {
      key: 'c4',
      title: t('colLogAction'),
      render: (r) => <>{r.action}</>,
    },
    {
      key: 'c5',
      title: t('colDetail'),
      render: (r) => (
        <Tooltip content={r.detail || undefined}>
          <span className="line-clamp-2 max-w-md">{r.detail || '-'}</span>
        </Tooltip>
      ),
    },
    {
      key: 'c6',
      title: t('colCreatedAt'),
      render: (r) => <>{r.createdAt ? formatDate(r.createdAt) : '-'}</>,
    },
    {
      key: 'c7',
      title: t('colAction'),
      align: 'right',
      render: (r) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <HasPermi code={`${PERM}edit`}>
              <Tooltip content={t('edit')}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('edit')}
                  onClick={() => onEdit(r)}
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code={`${PERM}remove`}>
              <Tooltip content={t('delete')}>
                <span className="inline-flex">
                  <RowDeleteButton
                    aria-label={t('delete')}
                    onClick={() => onDelete(r)}
                    disabled={deletePending}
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
        error ? (
          <ErrorState
            dense
            message={t('loadFailed')}
            hint={toUserFriendlyMessage(error)}
            onRetry={onRetry}
            retryLabel={t('retry')}
          />
        ) : (
          <>
            <Wallet className="empty-state-icon" />
            {t('empty')}
          </>
        )
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
