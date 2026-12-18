// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations, useLocale } from 'next-intl'
import { ShoppingCart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data'
import { Empty, Loading } from '@/components/common'
import { TruncatedText } from '@/components/common'
import { OrderItem } from '@/components/business'
import { AiAssistButton, AiDiagnosisCard } from '@/components/ai/ai-assist'
import { STATUS_CONFIG } from './helpers'
import type { OrderRow, OrderStatus } from './types'
import { ErrorState } from '@/components/common/ErrorState'

const STATUS_KEY: Record<OrderStatus, string> = {
  pending: 'status.pending',
  paid: 'status.paid',
  cancelled: 'status.cancelled',
  refunded: 'status.refunded',
}

const TYPE_KEY: Record<string, string> = {
  course: 'type.course',
  card: 'type.card',
}

interface Props {
  orders: OrderRow[]
  isLoading: boolean
  error: unknown
  view: 'table' | 'card'
  onRetry?: () => void
}

export function OrdersList({ orders, isLoading, error, view, onRetry }: Props) {
  const t = useTranslations('orders')
  const tc = useTranslations('common')
  const locale = useLocale()
  const currencyFmt = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const columns: Column<OrderRow>[] = [
    {
      key: 'orderNo',
      title: t('orderNo'),
      render: (o) => (
        <TruncatedText value={o.orderNo} className="block max-w-[180px] font-mono text-label" />
      ),
    },
    {
      key: 'targetTitle',
      title: t('target'),
      render: (o) => (
        <div className="min-w-0">
          <TruncatedText value={o.targetTitle ?? '-'} className="max-w-[200px] font-medium" />
          <div className="text-label text-muted-foreground">
            {t(TYPE_KEY[o.orderType === 'course' ? 'course' : 'card'] ?? 'type.card')}
          </div>
        </div>
      ),
    },
    {
      key: 'payAmount',
      title: t('amount'),
      render: (o) => (
        <span className="font-medium tabular-nums">{currencyFmt.format(Number(o.payAmount))}</span>
      ),
    },
    {
      key: 'status',
      title: t('statusLabel'),
      render: (o) => {
        const sc = STATUS_CONFIG[o.status]
        const StatusIcon = sc.icon
        return (
          <span
            className={cn(
              'inline-flex shrink-0 flex-nowrap items-center gap-1 whitespace-nowrap ui-chip rounded-md px-2 py-0.5 text-label font-medium',
              sc.cls,
            )}
          >
            <StatusIcon className="h-3 w-3 shrink-0" />
            {t(STATUS_KEY[o.status] ?? 'status.unknown')}
          </span>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (o) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {dateFmt.format(new Date(o.createdAt))}
        </span>
      ),
    },
  ]

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loading size="sm" text={t('loading')} />
      </div>
    )
  }

  // O37/O38:订单加载失败给页内 AI 诊断;空态给「交给 AI」接力
  if (error) {
    return (
      <div className="space-y-2">
        <ErrorState
          message={(error as Error).message || tc('loadFailed')}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
        <AiDiagnosisCard
          ctx={{ channel: 'list', errorCode: 'orders_load_failed', errorText: (error as Error).message }}
        />
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <Empty
        icon={ShoppingCart}
        title={t('empty')}
        action={<AiAssistButton ctx={{ channel: 'list', errorCode: 'orders_empty' }} />}
      />
    )
  }

  if (view === 'table') {
    return <DataTable columns={columns} data={orders} rowKey={(o) => o.id} />
  }

  return (
    <div className="space-y-3">
      {orders.map((o) => (
        <OrderItem
          key={o.id}
          orderNo={o.orderNo}
          product={{ name: o.targetTitle ?? '-' }}
          amount={Number(o.payAmount)}
          status={o.status}
          createdAt={dateFmt.format(new Date(o.createdAt))}
        />
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
