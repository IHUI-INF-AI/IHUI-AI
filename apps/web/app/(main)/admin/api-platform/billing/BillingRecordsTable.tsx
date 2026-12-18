// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { TYPE_LABEL_KEY, STATUS_LABEL_KEY, type BillingRecord } from './types'

interface Props {
  list: BillingRecord[]
  isLoading: boolean
  isError?: boolean
  onRetry?: () => void
}

export function BillingRecordsTable({ list, isLoading, isError = false, onRetry }: Props) {
  const t = useTranslations('adminApiBilling')
  const tc = useTranslations('common')
  const locale = useLocale()
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colApp'),
      render: (r) => <>{r.appName}</>,
    },
    {
      key: 'c2',
      title: t('colType'),
      render: (r) => (
        <>
          <span
            className={cn(
              'inline-flex rounded px-1.5 py-0.5 text-label',
              r.type === 'recharge' && 'bg-emerald-500/10 text-emerald-600',
              r.type === 'consume' && 'bg-amber-500/10 text-amber-600',
              r.type === 'refund' && 'bg-red-500/10 text-red-600',
            )}
          >
            {t(TYPE_LABEL_KEY[r.type])}
          </span>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colAmount'),
      render: (r) => (
        <span
          className={cn(
            'font-medium',
            r.type === 'consume'
              ? 'text-amber-600'
              : r.type === 'refund'
                ? 'text-red-600'
                : 'text-emerald-600',
          )}
        >
          {r.type === 'consume' ? '-' : '+'}¥{(r.amount / 100).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (r) => (
        <>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              r.status === 'success' && 'bg-emerald-500/10 text-emerald-600',
              r.status === 'pending' && 'bg-amber-500/10 text-amber-600',
              r.status === 'failed' && 'bg-red-500/10 text-red-600',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-md',
                r.status === 'success'
                  ? 'bg-emerald-500'
                  : r.status === 'pending'
                    ? 'bg-amber-500'
                    : 'bg-red-500',
              )}
            />
            {t(STATUS_LABEL_KEY[r.status])}
          </span>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colTime'),
      render: (r) => <>{new Intl.DateTimeFormat(locale).format(new Date(r.createdAt))}</>,
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(r, index) => String(r.id ?? index)}
      loading={isLoading}
      errorState={
        isError ? (
          <span className="inline-flex items-center gap-3">
            <span>{tc('loadFailed')}</span>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                {tc('retry')}
              </Button>
            ) : null}
          </span>
        ) : undefined
      }
      emptyState={<>{t('noData')}</>}
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
