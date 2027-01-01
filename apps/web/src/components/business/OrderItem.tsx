// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { formatCny } from '@/lib/display-currency'
import { Badge } from '@/components/data'
import { TapTarget } from '@ihui/ui-react'

type OrderStatus =
  'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled' | 'refunding' | 'refunded' | 'failed'

const ORDER_STATUS_KEYS: Record<OrderStatus, string> = {
  pending: 'status.pending',
  paid: 'status.paid',
  shipped: 'status.shipped',
  completed: 'status.completed',
  cancelled: 'status.cancelled',
  refunding: 'status.refunding',
  refunded: 'status.refunded',
  failed: 'status.failed',
}

interface OrderItemProps {
  orderNo: string
  product: { name: string; image?: string; spec?: string; quantity?: number }
  amount: number | string
  status: OrderStatus
  /** 父级已按统一 resolver 算出的状态文案；不传则按订单状态词条兜底 */
  statusLabel?: string
  createdAt?: string
  actions?: React.ReactNode
  onClick?: () => void
  className?: string
}

const statusVariantMap: Record<
  OrderStatus,
  { variant: 'default' | 'primary' | 'success' | 'warning' | 'danger' }
> = {
  pending: { variant: 'warning' },
  paid: { variant: 'primary' },
  shipped: { variant: 'primary' },
  completed: { variant: 'success' },
  cancelled: { variant: 'default' },
  refunding: { variant: 'warning' },
  refunded: { variant: 'danger' },
  failed: { variant: 'danger' },
}

function OrderItemImpl({
  orderNo,
  product,
  amount,
  status,
  statusLabel,
  createdAt,
  actions,
  onClick,
  className,
}: OrderItemProps) {
  const t = useTranslations('common')
  const tOrder = useTranslations('orders')
  const statusInfo = statusVariantMap[status]
  return (
    <TapTarget asChild><div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      className={cn(
        'rounded-xl bg-card p-3 text-card-foreground shadow',
        onClick && 'cursor-pointer',
        className,
      )}
    >
      <div className="flex items-center justify-between pb-2 text-body text-muted-foreground">
        <span>
          {t('orderNoLabel')}: {orderNo}
        </span>
        <div className="flex items-center gap-2">
          {createdAt && <span className="text-label">{createdAt}</span>}
          <Badge variant={statusInfo.variant}>
            {statusLabel ?? tOrder(ORDER_STATUS_KEYS[status])}
          </Badge>
        </div>
      </div>
      <div className="flex items-center gap-3 py-3">
        {product.image && (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
            <Image
              src={toMediaImageUrl(product.image)}
              alt={product.name}
              fill
              className="object-cover"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium">{product.name}</p>
          {product.spec && <p className="text-body text-muted-foreground">{product.spec}</p>}
          {product.quantity && (
            <p className="text-body text-muted-foreground">x{product.quantity}</p>
          )}
        </div>
        <div className="text-right">
          <p className="font-bold text-primary">
            {typeof amount === 'number' ? formatCny(amount, { digits: 2 }) : amount}
          </p>
        </div>
      </div>
      {actions && <div className="flex justify-end gap-2 mt-2 pt-2">{actions}</div>}
    </div></TapTarget>
  )
}

export const OrderItem = React.memo(OrderItemImpl)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
