// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Bell } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { maskUserId, STATUS_BADGE } from './helpers'
import type { NotificationLog } from './types'

interface Props {
  list: NotificationLog[]
  isLoading: boolean
  isError?: boolean
  onRetry?: () => void
  onDetail: (item: NotificationLog) => void
}

export function NotificationLogTable({
  list,
  isLoading,
  isError = false,
  onRetry,
  onDetail,
}: Props) {
  const t = useTranslations('admin.notificationLogs')
  const tc = useTranslations('common')
  const locale = useLocale()
  const dtf = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  function fmt(v?: string): string {
    if (!v) return '-'
    const d = new Date(v)
    if (isNaN(d.getTime())) return v
    return dtf.format(d)
  }

  function statusLabel(s?: string): string {
    if (s === 'sent') return t('sent')
    if (s === 'failed') return t('failed')
    if (s === 'pending') return t('pending')
    return s ?? '-'
  }

  const columns: Column<NotificationLog>[] = [
    {
      key: 'id',
      title: t('colId'),
      render: (item) => <span className="text-label text-muted-foreground">{item.id}</span>,
    },
    {
      key: 'user',
      title: t('userId'),
      render: (item) => <span className="font-medium">{maskUserId(item.user_id)}</span>,
    },
    { key: 'channel', title: t('channel'), render: (item) => item.channel ?? '-' },
    { key: 'type', title: t('type'), render: (item) => item.type ?? '-' },
    {
      key: 'status',
      title: t('status'),
      render: (item) => (
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-label ${
            STATUS_BADGE[item.status ?? ''] ?? 'bg-muted text-muted-foreground'
          }`}
        >
          {statusLabel(item.status)}
        </span>
      ),
    },
    {
      key: 'content',
      title: t('content'),
      render: (item) => (
        <span className="block text-label text-muted-foreground">
          <TruncatedText value={item.content ?? '-'} className="max-w-48" />
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (item) => <span className="text-muted-foreground">{fmt(item.created_at)}</span>,
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <button className="text-primary hover:underline" onClick={() => onDetail(item)}>
          {t('viewDetail')}
        </button>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(item) => item.id}
      loading={isLoading}
      errorState={
        isError ? (
          <span className="inline-flex items-center gap-2">
            {tc('loadFailed')}
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                {tc('retry')}
              </Button>
            ) : null}
          </span>
        ) : undefined
      }
      emptyState={
        <span className="inline-flex items-center gap-2">
          <Bell className="h-4 w-4 opacity-60" />
          {t('empty')}
        </span>
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
