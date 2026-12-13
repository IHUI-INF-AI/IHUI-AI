// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'

import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatPrice } from '@ihui/shared/utils/format'
import { AiAlert } from '@/components/ai/ai-assist'
import { DataTable, type Column } from '@/components/data'
import { AdminPageContainer } from '@/components/common/AdminPageContainer'
import { AdminPageTitle } from '@/components/common'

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

const STATUS_LABEL: Record<string, string> = {
  pending: '待结算',
  processing: '结算中',
  settled: '已结算',
  approved: '已通过',
  failed: '结算失败',
  rejected: '已拒绝',
}

async function safeFetch<T>(url: string, fallback: T): Promise<T> {
  try {
    const r = await fetchApi<T>(url)
    return r.success ? r.data : fallback
  } catch {
    return fallback
  }
}

const fmtYuan = (n: number) => `¥${formatPrice(n)}`

export default function AdminDistributionSettlementsPage() {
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

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const fmtDate = (v: string | null | undefined) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const fmtPeriod = (it: Settlement) => {
    if (it.period) return it.period
    const parts = [fmtDate(it.startDate), fmtDate(it.endDate)].filter((p) => p !== '-')
    return parts.length ? parts.join(' ~ ') : '-'
  }

  const columns: Column<Settlement>[] = [
    {
      key: 'settleNo',
      title: '结算单号',
      render: (it) => <span className="font-medium">{it.settleNo ?? it.id}</span>,
    },
    {
      key: 'period',
      title: '周期',
      render: (it) => <span className="text-muted-foreground">{fmtPeriod(it)}</span>,
    },
    {
      key: 'amount',
      title: '金额',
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
      title: '状态',
      render: (it) => (
        <span
          className={cn(
            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
            STATUS_CLS[it.status] ?? 'bg-muted text-muted-foreground',
          )}
        >
          {STATUS_LABEL[it.status] ?? it.status}
        </span>
      ),
    },
    {
      key: 'processedAt',
      title: '操作时间',
      render: (it) => (
        <span className="text-muted-foreground">{fmtDate(it.processedAt ?? it.createdAt)}</span>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <Link
        href="/admin/distribution"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        返回分销中心
      </Link>

      <div>
        <AdminPageTitle className="page-title">结算记录</AdminPageTitle>
        <p className="page-subtitle">佣金结算单与周期记录</p>
      </div>

      {listQ.isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.distribution.settlements.error' }}
          variant="danger"
          title="加载失败"
          description="无法获取结算记录列表"
        />
      )}

      <DataTable
        columns={columns}
        data={items}
        rowKey={(it) => it.id}
        loading={listQ.isLoading}
        emptyState={<div className="py-3">暂无结算记录</div>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
