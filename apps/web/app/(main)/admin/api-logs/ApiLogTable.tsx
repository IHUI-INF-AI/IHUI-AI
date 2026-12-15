// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'

import { METHOD_COLOR } from './helpers'
import type { ApiLog } from './types'

interface Props {
  paged: ApiLog[]
  isLoading: boolean
}

export function ApiLogTable({ paged, isLoading }: Props) {
  const t = useTranslations('adminTools')
  const tc = useTranslations('common')

  const columns: Column<ApiLog>[] = [
    {
      key: 'time',
      title: t('apiLogs.colTime'),
      render: (l) => (
        <span className="whitespace-nowrap text-label text-muted-foreground">{l.time}</span>
      ),
    },
    {
      key: 'endpoint',
      title: t('apiLogs.colEndpoint'),
      render: (l) => (
        <span className="font-mono text-label">
          <TruncatedText value={l.endpoint} />
        </span>
      ),
    },
    {
      key: 'method',
      title: t('apiLogs.colMethod'),
      render: (l) => (
        <span
          className={cn(
            'inline-flex rounded px-2 py-0.5 text-label font-medium',
            METHOD_COLOR[l.method] ?? 'bg-muted text-muted-foreground',
          )}
        >
          {l.method}
        </span>
      ),
    },
    {
      key: 'statusCode',
      title: t('apiLogs.colStatus'),
      render: (l) => (
        <span
          className={cn(
            'font-medium',
            l.statusCode >= 500
              ? 'text-red-600'
              : l.statusCode >= 400
                ? 'text-amber-600'
                : 'text-emerald-600',
          )}
        >
          {l.statusCode}
        </span>
      ),
    },
    {
      key: 'latency',
      title: t('apiLogs.colLatency'),
      render: (l) => (
        <span
          className={cn(
            'text-label',
            l.latency > 500
              ? 'text-red-600'
              : l.latency > 200
                ? 'text-amber-600'
                : 'text-muted-foreground',
          )}
        >
          {l.latency}ms
        </span>
      ),
    },
    {
      key: 'ip',
      title: t('apiLogs.colIp'),
      render: (l) => (
        <span className="font-mono text-label text-muted-foreground">
          <TruncatedText value={l.ip} />
        </span>
      ),
    },
    {
      key: 'user',
      title: t('apiLogs.colUser'),
      render: (l) => (
        <span className="text-muted-foreground">
          <TruncatedText value={l.user} />
        </span>
      ),
    },
  ]

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {tc('search')}
      </div>
    )
  }

  return (
    <DataTable
      columns={columns}
      data={paged}
      rowKey={(l) => l.id}
      emptyState={<span className="text-muted-foreground">{t('apiLogs.noData')}</span>}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
