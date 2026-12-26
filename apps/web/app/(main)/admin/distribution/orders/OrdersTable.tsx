// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'
import { DataTable, type Column } from '@/components/data'
import { PAGE_SIZE, STATUS_CLS, STATUS_KEYS, fmtYuan } from './types'
import type { Order } from './types'
import { Tooltip } from '@/components/feedback'
import { Badge } from '@ihui/ui-react'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface Props {
  items: Order[]
  isLoading: boolean
  total: number
  page: number
  fmtDate: (v: string | null | undefined) => string
  onPageChange: (page: number) => void
}

export function OrdersTable({ items, isLoading, total, page, fmtDate, onPageChange }: Props) {
  const t = useTranslations('admin.ordersTable') as unknown as TFn
  const columns: Column<Order>[] = [
    {
      key: 'orderNo',
      title: t('orderNo'),
      render: (it) => <span className="font-medium">{it.orderNo ?? it.orderId ?? it.id}</span>,
    },
    {
      key: 'user',
      title: t('user'),
      render: (it) => {
        const name = it.userNickname ?? it.userId ?? '-'
        return (
          <Tooltip content={String(name)}>
            <span className="block max-w-[140px] truncate text-muted-foreground">{name}</span>
          </Tooltip>
        )
      },
    },
    {
      key: 'product',
      title: t('product'),
      render: (it) => (
        <Tooltip content={it.productName ?? ''}>
          <span className="block max-w-[160px] truncate text-muted-foreground">
            {it.productName ?? '-'}
          </span>
        </Tooltip>
      ),
    },
    {
      key: 'orderAmount',
      title: t('amount'),
      align: 'right',
      render: (it) => fmtYuan(it.orderAmount ?? it.amount ?? 0),
    },
    {
      key: 'commissionAmount',
      title: t('commission'),
      align: 'right',
      render: (it) => (
        <span
          className={cn(
            'font-medium',
            (it.commissionAmount ?? 0) >= 0
              ? 'text-emerald-600 dark:text-emerald-500'
              : 'text-red-600 dark:text-red-500',
          )}
        >
          {fmtYuan(it.commissionAmount ?? 0)}
        </span>
      ),
    },
    {
      key: 'status',
      title: t('status'),
      render: (it) => (
        <Badge
          variant="outline"
          className={cn(
            'h-auto border-transparent hover:bg-transparent',
            cn(
              'inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-label font-medium',
              STATUS_CLS[it.status] ?? 'bg-muted text-muted-foreground',
            ),
          )}
        >
          {STATUS_KEYS[it.status] ? t(STATUS_KEYS[it.status]!) : it.status}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      title: t('time'),
      render: (it) => <span className="text-muted-foreground">{fmtDate(it.createdAt)}</span>,
    },
  ]

  return (
    <DataTable
      columns={columns}
      data={items}
      rowKey={(it) => it.id}
      loading={isLoading}
      emptyState={<div className="py-3">{t('empty')}</div>}
      pagination={{ page, pageSize: PAGE_SIZE, total }}
      onPageChange={onPageChange}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
