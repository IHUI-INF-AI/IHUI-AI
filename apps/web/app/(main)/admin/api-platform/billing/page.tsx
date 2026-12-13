// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Receipt, TrendingUp, TrendingDown, Wallet } from 'lucide-react'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue, Button } from '@ihui/ui-react'

import { BillingSummaryCards } from './BillingSummaryCards'
import { BillingRecordsTable } from './BillingRecordsTable'
import { selectClass, api } from './helpers'
import type { BillingRecord, BillingSummary } from './types'
import { BackButton } from '@/components/common'

export default function AdminApiPlatformBillingPage() {
  const t = useTranslations('adminApiBilling')
  const tc = useTranslations('common')
  const [type, setType] = React.useState('all')
  const [status, setStatus] = React.useState('all')

  const {
    data: summary,
    isLoading: summaryLoading,
    isError: summaryError,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['admin', 'api-platform', 'billing', 'summary'],
    queryFn: () => api<BillingSummary>('/api/admin/api-platform/billing/summary'),
  })

  const {
    data: records = [],
    isLoading,
    isError: recordsError,
    refetch: refetchRecords,
  } = useQuery({
    queryKey: ['admin', 'api-platform', 'billing', type, status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (type !== 'all') qs.set('type', type)
      if (status !== 'all') qs.set('status', status)
      return api<{ list: BillingRecord[] }>(
        `/api/admin/api-platform/billing?${qs.toString()}`,
      ).then((d) => d.list ?? [])
    },
  })

  const summaryValue = (value: number): number | null =>
    summaryLoading || summaryError || !summary ? null : value

  const cards = [
    {
      label: t('totalRecharge'),
      value: summaryValue(summary?.totalRecharge ?? 0),
      icon: TrendingUp,
      cls: 'text-emerald-600',
    },
    {
      label: t('totalConsume'),
      value: summaryValue(summary?.totalConsume ?? 0),
      icon: TrendingDown,
      cls: 'text-amber-600',
    },
    {
      label: t('totalRefund'),
      value: summaryValue(summary?.totalRefund ?? 0),
      icon: Receipt,
      cls: 'text-red-600',
    },
    {
      label: t('balance'),
      value: summaryValue(summary?.balance ?? 0),
      icon: Wallet,
      cls: 'text-primary',
    },
  ]

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <Receipt className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {summaryError ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700">
          <span>{tc('loadFailed')}</span>
          <Button variant="outline" size="sm" onClick={() => void refetchSummary()}>
            {tc('retry')}
          </Button>
        </div>
      ) : null}

      <BillingSummaryCards cards={cards} />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className={selectClass} aria-label={t('ariaType')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('typeAll')}</SelectItem>
            <SelectItem value="recharge">{t('typeRecharge')}</SelectItem>
            <SelectItem value="consume">{t('typeConsume')}</SelectItem>
            <SelectItem value="refund">{t('typeRefund')}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className={selectClass} aria-label={t('ariaStatus')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('statusAll')}</SelectItem>
            <SelectItem value="pending">{t('statusPending')}</SelectItem>
            <SelectItem value="success">{t('statusSuccess')}</SelectItem>
            <SelectItem value="failed">{t('statusFailed')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <BillingRecordsTable
        list={records}
        isLoading={isLoading}
        isError={recordsError}
        onRetry={() => void refetchRecords()}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
