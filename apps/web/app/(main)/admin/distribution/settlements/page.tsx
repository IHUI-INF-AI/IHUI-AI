// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDateTimeYmdHm } from '@/lib/format'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'

import { fetchApiOrThrow as safeFetch } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatPriceCny as fmtYuan } from '@ihui/shared/utils/format'
import { DataTable, type Column } from '@/components/data'
import { AdminPageContainer, Empty } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { Badge } from '@ihui/ui-react'

interface Settlement {
  id: string
  settleNo?: string
  period?: string
  startDate?: string
  endDate?: string
  amount: number
  status: string
  processedAt?: string | null
  createdAt?: string
}

interface ListData {
  items?: Settlement[]
  list?: Settlement[]
  total?: number
}

const PAGE_SIZE = 20

const STATUS_CLS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  processing: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  settled: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  failed: 'bg-red-500/10 text-red-600 dark:text-red-500',
  rejected: 'bg-red-500/10 text-red-600 dark:text-red-500',
}

export default function AdminDistributionSettlementsPage() {
  const t = useTranslations('admin.distributionSettlementsPage')
  const statusLabels: Record<string, string> = {
    pending: t('stPending'),
    processing: t('stProcessing'),
    settled: t('stSettled'),
    approved: t('stApproved'),
    failed: t('stFailed'),
    rejected: t('stRejected'),
  }
  const locale = useLocale()
  const [page, setPage] = React.useState(1)

  const listQ = useQuery({
    queryKey: ['admin', 'distribution', 'settlements', page],
    queryFn: () =>
      safeFetch<ListData>(`/distribution/settlements?page=${page}&pageSize=${PAGE_SIZE}`, {
        items: [],
        total: 0,
      }),
  })

  const items = listQ.data?.items ?? listQ.data?.list ?? []
  const total = listQ.data?.total ?? 0

  const fmtPeriod = (it: Settlement) => {
    if (it.period) return it.period
    const parts = [
      formatDateTimeYmdHm(it.startDate, locale),
      formatDateTimeYmdHm(it.endDate, locale),
    ].filter((p) => p !== '-')
    return parts.length ? parts.join(' ~ ') : '-'
  }

  const columns: Column<Settlement>[] = [
    {
      key: 'settleNo',
      title: t('colSettleNo'),
      render: (it) => <span className="font-medium">{it.settleNo ?? it.id}</span>,
    },
    {
      key: 'period',
      title: t('colPeriod'),
      render: (it) => <span className="text-muted-foreground">{fmtPeriod(it)}</span>,
    },
    {
      key: 'amount',
      title: t('colAmount'),
      align: 'right',
      render: (it) => (
        <span
          className={cn(
            'font-medium',
            it.amount >= 0
              ? 'text-emerald-600 dark:text-emerald-500'
              : 'text-red-600 dark:text-red-500',
          )}
        >
          {fmtYuan(it.amount)}
        </span>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (it) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
              STATUS_CLS[it.status] ?? 'bg-muted text-muted-foreground',
            ),
          )}
        >
          {statusLabels[it.status] ?? it.status}
        </Badge>
      ),
    },
    {
      key: 'processedAt',
      title: t('colProcessedAt'),
      render: (it) => (
        <span className="text-muted-foreground">
          {formatDateTimeYmdHm(it.processedAt ?? it.createdAt, locale)}
        </span>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <Link
        href="/admin/distribution"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        {t('back')}
      </Link>

      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />

      {listQ.isError && (
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(listQ.error, '')}
          onRetry={() => void listQ.refetch()}
          retryLabel={t('retry')}
        />
      )}

      <DataTable
        columns={columns}
        data={items}
        rowKey={(it) => it.id}
        loading={listQ.isLoading}
        emptyState={<Empty title={t('empty')} variant="dense" />}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
