// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { Loading } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import type { RefundStats } from './types'

interface RefundStatsCardsProps {
  currencyFmt: Intl.NumberFormat
}

export function RefundStatsCards({ currencyFmt }: RefundStatsCardsProps) {
  const t = useTranslations('admin.refund')
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'refund', 'stats'],
    queryFn: () => apiOrThrow<RefundStats>('/api/admin/refunds/stats'),
  })

  const cards = [
    {
      label: t('statsTotal'),
      value: isError ? '—' : (data?.totalCount ?? 0),
      cls: 'text-foreground',
    },
    {
      label: t('statsAmount'),
      value: isError ? '—' : currencyFmt.format(Number(data?.totalAmount ?? 0)),
      cls: 'text-foreground',
    },
    {
      label: t('statsPending'),
      value: isError ? '—' : (data?.pendingCount ?? 0),
      cls: 'text-amber-600 dark:text-amber-500',
    },
    {
      label: t('statsApproved'),
      value: isError ? '—' : (data?.approvedCount ?? 0),
      cls: 'text-emerald-600 dark:text-emerald-500',
    },
    {
      label: t('statsRejected'),
      value: isError ? '—' : (data?.rejectedCount ?? 0),
      cls: 'text-red-600 dark:text-red-500',
    },
    {
      label: t('statsCompleted'),
      value: isError ? '—' : (data?.completedCount ?? 0),
      cls: 'text-emerald-600 dark:text-emerald-500',
    },
  ]

  return (
    <div className="space-y-3">
      {isError && (
        <p className="flex items-center gap-1.5 text-label text-amber-600 dark:text-amber-500">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t('statsUnavailable')}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-3 min-[1024px]:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className="rounded-lg p-3">
            <div className="text-label text-muted-foreground">{c.label}</div>
            <div className={cn('mt-1 text-heading font-bold tabular-nums', c.cls)}>
              {isLoading ? <Loading iconOnly size="md" className="h-4 w-4" /> : c.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠