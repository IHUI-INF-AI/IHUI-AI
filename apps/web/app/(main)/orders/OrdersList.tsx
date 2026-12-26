// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr, toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations, useLocale } from 'next-intl'
import { formatLocalDateTime } from '@/lib/date-utils'
import { ShoppingCart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DataTable, type Column } from '@/components/data'
import { Empty, Loading } from '@/components/common'
import { TruncatedText } from '@/components/common'
import { OrderItem } from '@/components/business'
import { AiAssistButton, AiDiagnosisCard } from '@/components/ai/ai-assist'
import { resolveOrderStatusView } from './helpers'
import type { OrderRow } from './types'
import { ErrorState } from '@/components/common/ErrorState'
import { createCurrencyFormatter } from '@/lib/format'
import { Badge } from '@ihui/ui-react'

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
  const router = useRouter()
  const currencyFmt = createCurrencyFormatter()
  const columns: Column<OrderRow>[] = [
    {
      key: 'orderNo',
      title: t('orderNo'),
      render: (o) => (
        <Link
          href={`/orders/${o.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-block max-w-[180px] align-middle text-primary hover:underline"
        >
          <TruncatedText value={o.orderNo} className="block font-mono text-label" />
        </Link>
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
        const sc = resolveOrderStatusView(o.status)
        const StatusIcon = sc.icon
        return (
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex shrink-0 flex-nowrap items-center gap-1 whitespace-nowrap ui-chip rounded-md px-2 py-0.5 text-label font-medium',
                sc.cls,
              ),
            )}
          >
            <StatusIcon className="h-3 w-3 shrink-0" />
            {t(sc.key)}
          </Badge>
        )
      },
    },
    {
      key: 'createdAt',
      title: t('createdAt'),
      render: (o) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {formatLocalDateTime(o.createdAt, locale)}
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
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
        <AiDiagnosisCard
          ctx={{
            channel: 'list',
            errorCode: 'orders_load_failed',
            errorText: toUserFriendlyMessage(error),
          }}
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
    return (
      <DataTable
        columns={columns}
        data={orders}
        rowKey={(o) => o.id}
        onRowClick={(o) => router.push(`/orders/${o.id}`)}
        rowClassName="cursor-pointer"
      />
    )
  }

  return (
    <div className="space-y-3">
      {orders.map((o) => {
        const statusView = resolveOrderStatusView(o.status)
        return (
          <OrderItem
            key={o.id}
            orderNo={o.orderNo}
            product={{ name: o.targetTitle ?? '-' }}
            amount={Number(o.payAmount)}
            status={o.status}
            statusLabel={t(statusView.key)}
            createdAt={formatLocalDateTime(o.createdAt, locale)}
            onClick={() => router.push(`/orders/${o.id}`)}
          />
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
