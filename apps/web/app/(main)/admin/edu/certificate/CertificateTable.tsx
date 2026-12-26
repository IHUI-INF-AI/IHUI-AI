// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Award } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Badge,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { ErrorState } from '@/components/common/ErrorState'
import { useTranslations } from 'next-intl'
import { SOURCE_LABEL_KEY } from './helpers'
import { Tooltip } from '@/components/feedback'
import { formatDateOnly } from '@/lib/date-utils'
import type { Certificate } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Certificate[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  onStatusChange: (c: Certificate, next: number) => void
  onDelete: (c: Certificate) => void
  deletePending: boolean
}

export function CertificateTable({
  rows,
  isLoading,
  error,
  onRetry,
  onStatusChange,
  onDelete,
  deletePending,
}: Props) {
  const t = useTranslations('admin.edu.certificate')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('colNo'),
      render: (c) => <>{c.certificateNo}</>,
    },
    {
      key: 'c2',
      title: t('colTitle'),
      render: (c) => (
        <>
          <div className="font-medium">{c.title}</div>
          {c.templateName && (
            <div className="text-label text-muted-foreground">{c.templateName}</div>
          )}
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colRecipient'),
      render: (c) => <>{c.recipientName ?? c.nickname ?? '-'}</>,
    },
    {
      key: 'c4',
      title: t('colSource'),
      render: (c) => (
        <>
          {SOURCE_LABEL_KEY[c.source ?? '']
            ? t(SOURCE_LABEL_KEY[c.source ?? ''] ?? 'sourceLabel.unknown')
            : (c.source ?? '-')}
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colIssuedAt'),
      render: (c) => <>{c.issuedAt ? formatDateOnly(c.issuedAt) : '-'}</>,
    },
    {
      key: 'c6',
      title: t('status'),
      render: (c) => {
        const valid = c.status === 1
        return (
          <>
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                  valid
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-500',
                ),
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', valid ? 'bg-emerald-500' : 'bg-rose-500')}
              />
              {valid ? t('statusValid') : t('statusRevoked')}
            </Badge>
          </>
        )
      },
    },
    {
      key: 'c7',
      title: t('colAction'),
      align: 'right',
      render: (c) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Select value={String(c.status)} onValueChange={(v) => onStatusChange(c, Number(v))}>
              <SelectTrigger className="h-8 w-[90px]" aria-label={t('status')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">{t('statusValid')}</SelectItem>
                <SelectItem value="0">{t('statusRevoke')}</SelectItem>
              </SelectContent>
            </Select>
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton aria-label={t('delete')} onClick={() => onDelete(c)} disabled={deletePending} />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  if (error) {
    return (
      <ErrorState
        dense
        message={t('issuedLoadFailed')}
        hint={toUserFriendlyMessage(error)}
        onRetry={onRetry}
        retryLabel={t('retry')}
      />
    )
  }

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(c, index) => String(c.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <Award className="empty-state-icon" />
          {t('noCertificates')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
