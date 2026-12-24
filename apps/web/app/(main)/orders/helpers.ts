// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type * as React from 'react'
import { Clock, CheckCircle, XCircle, Wallet } from 'lucide-react'
import { apiOrThrow as api } from '@/lib/api'
import type { OrderStatus, OrdersData } from './types'

export const PAGE_SIZE = 20

export function fetchOrders(params: {
  page: number
  status: string
  orderType: string
}): Promise<OrdersData> {
  const qs = new URLSearchParams({ page: String(params.page), pageSize: String(PAGE_SIZE) })
  if (params.status !== 'all') qs.set('status', params.status)
  if (params.orderType !== 'all') qs.set('orderType', params.orderType)
  return api<OrdersData>(`/api/orders/me?${qs.toString()}`)
}

export interface OrderStatusView {
  icon: React.ComponentType<{ className?: string }>
  cls: string
  key: string
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  pending: { icon: Clock, cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  paid: { icon: CheckCircle, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  shipped: { icon: CheckCircle, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  completed: { icon: CheckCircle, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  cancelled: { icon: XCircle, cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
  refunding: { icon: Clock, cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  refunded: { icon: Wallet, cls: 'bg-primary/10 text-primary' },
  failed: { icon: XCircle, cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
}

const STATUS_FALLBACK: OrderStatusView = {
  icon: Clock,
  cls: 'bg-muted text-muted-foreground',
  key: 'status.unknown',
}

export const ORDER_STATUS_KEYS: Record<OrderStatus, string> = {
  pending: 'status.pending',
  paid: 'status.paid',
  shipped: 'status.shipped',
  completed: 'status.completed',
  cancelled: 'status.cancelled',
  refunding: 'status.refunding',
  refunded: 'status.refunded',
  failed: 'status.failed',
}

/** 订单状态展示的唯一出口：未知/历史状态一律落到 fallback，绝不因取值缺失抛异常。 */
export function resolveOrderStatusView(status: string): OrderStatusView {
  const view = STATUS_CONFIG[status as OrderStatus] ?? STATUS_FALLBACK
  const key = ORDER_STATUS_KEYS[status as OrderStatus] ?? STATUS_FALLBACK.key
  return { icon: view.icon, cls: view.cls, key }
}

export const STATUS_TABS: {
  value: string
  labelKey: 'all' | 'pending' | 'paid' | 'cancelled' | 'refunded'
}[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'pending', labelKey: 'pending' },
  { value: 'paid', labelKey: 'paid' },
  { value: 'cancelled', labelKey: 'cancelled' },
  { value: 'refunded', labelKey: 'refunded' },
]

export const TYPE_TABS: { value: string; labelKey: 'all' | 'course' | 'card' }[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'course', labelKey: 'course' },
  { value: 'card', labelKey: 'card' },
]

export { selectClassNarrow as selectClass } from '@/lib/form-styles'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
