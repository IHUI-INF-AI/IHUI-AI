// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Loader2, CheckCircle, XCircle, Clock, Wallet } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { syncPaymentStatus } from '@ihui/api-client'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'

type OrderStatus =
  'pending' | 'paid' | 'cancelled' | 'refunding' | 'refunded' | 'completed' | 'failed'

interface Order {
  id: string
  orderNo: string
  orderType: string
  targetTitle?: string | null
  quantity: number
  originalPrice: string
  discountAmount: string
  payAmount: string
  payType?: string | null
  status: OrderStatus
  payTime?: string | null
  cancelTime?: string | null
  refundTime?: string | null
  remark?: string | null
  createdAt: string
}

interface OrderDetailData {
  order: Order
}

type StatusView = { icon: React.ComponentType<{ className?: string }>; cls: string; key: string }

const STATUS_CONFIG: Record<
  OrderStatus,
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  pending: { icon: Clock, cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  paid: { icon: CheckCircle, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  cancelled: { icon: XCircle, cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
  refunding: { icon: Clock, cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500' },
  refunded: { icon: Wallet, cls: 'bg-primary/10 text-primary' },
  completed: { icon: CheckCircle, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  failed: { icon: XCircle, cls: 'bg-red-500/10 text-red-600 dark:text-red-500' },
}

const STATUS_FALLBACK: StatusView = {
  icon: Clock,
  cls: 'bg-muted text-muted-foreground',
  key: 'status.unknown',
}

const TYPE_KEY: Record<string, string> = {
  course: 'type.course',
  card: 'type.card',
}

const ORDER_STATUS_KEYS: Record<OrderStatus, string> = {
  pending: 'status.pending',
  paid: 'status.paid',
  cancelled: 'status.cancelled',
  refunding: 'status.refunding',
  refunded: 'status.refunded',
  completed: 'status.completed',
  failed: 'status.failed',
}

/** 状态展示的唯一出口:未知/历史状态一律落到 fallback,绝不因取值缺失抛异常。 */
export function resolveOrderStatusView(status: string): StatusView {
  const view = STATUS_CONFIG[status as OrderStatus] ?? STATUS_FALLBACK
  const key = ORDER_STATUS_KEYS[status as OrderStatus] ?? STATUS_FALLBACK.key
  return { icon: view.icon, cls: view.cls, key }
}

async function fetchOrder(id: string): Promise<Order> {
  const res = await fetchApi<OrderDetailData>(`/api/orders/${id}`)
  if (!res.success) throw new Error(res.error)
  return res.data.order
}

export default function OrderDetailPage() {
  const t = useTranslations('orders')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()
  // 登录态门:未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()

  const {
    data: order,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['order', params.id],
    queryFn: () => fetchOrder(params.id),
    enabled: allow && !!params.id,
  })

  const cancelMut = useMutation({
    mutationFn: async () => {
      const res = await fetchApi(`/api/orders/${params.id}/cancel`, { method: 'POST' })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['order', params.id] }),
  })

  const tr = useTranslations('orderRefund')
  const [refundOpen, setRefundOpen] = React.useState(false)
  const [reason, setReason] = React.useState('')
  const [refundErr, setRefundErr] = React.useState<string | null>(null)
  const refundMut = useMutation({
    mutationFn: async (input: { amount: string; reason: string }) => {
      const res = await fetchApi(`/api/orders/${params.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          reason: input.reason.trim() || null,
          refundAmount: Number(input.amount),
          refundType: 'original',
        }),
      })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => {
      setRefundOpen(false)
      setReason('')
      qc.invalidateQueries({ queryKey: ['order', params.id] })
      qc.invalidateQueries({ queryKey: ['orders'] })
      router.push('/refund')
    },
    onError: (e: Error) => setRefundErr(e.message),
  })

  const currencyFmt = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  if (!allow) {
    return <AuthGatePrompt message={tGate('loginRequired')} />
  }

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Button
          variant="ghost"
          size="sm"
          className="whitespace-nowrap"
          onClick={() => router.back()}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
          {tc('back')}
        </Button>
        <div className="form-error-box">
          {(error as Error)?.message ?? t('empty')}
        </div>
        <AiDiagnosisCard
          ctx={{
            channel: 'list',
            errorCode: 'order.detail_load_failed',
            errorText: (error as Error)?.message,
          }}
          plan={{
            id: 'order-detail-reload',
            title: '订单详情加载失败',
            steps: [
              {
                id: 'reload-order',
                label: '重新加载订单',
                kind: 'read',
                run: () => refetch().then(() => undefined),
              },
              {
                id: 'sync-payment',
                label: '主动同步支付状态',
                kind: 'write',
                // 幂等对账:只向支付渠道核对结果并回写订单状态,没有可逆状态需要回滚
                run: async () => {
                  const res = await syncPaymentStatus(params.id)
                  if (!res.success) throw new Error(res.error || '同步失败')
                },
              },
              {
                id: 'reload-order-after-sync',
                label: '刷新订单状态',
                kind: 'read',
                run: () => refetch().then(() => undefined),
              },
            ],
          }}
        />
      </div>
    )
  }

  const { icon: StatusIcon, cls: statusCls, key: statusKey } = resolveOrderStatusView(order.status)

  return (
    <div className="px-4 py-4 mx-auto max-w-2xl space-y-4">
      <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => router.back()}>
        <ArrowLeft className="mr-1.5 h-4 w-4 shrink-0" />
        {tc('back')}
      </Button>

      <div className="space-y-1">
        <h1 className="page-title">{t('title')}</h1>
        <TruncatedText
          value={order.orderNo}
          className="max-w-full font-mono text-body text-muted-foreground"
        />
      </div>

      <div
        className={cn(
          'inline-flex shrink-0 flex-nowrap items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1 text-body font-medium',
          statusCls,
        )}
      >
        <StatusIcon className="h-4 w-4 shrink-0" />
        {t(statusKey)}
      </div>

      <dl className="space-y-2 rounded-lg border p-2">
        <div className="flex justify-between gap-3 px-4 py-3 text-body">
          <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{t('orderNo')}</dt>
          <dd className="min-w-0 flex-1 text-right font-mono">
            <TruncatedText value={order.orderNo} />
          </dd>
        </div>
        <div className="flex justify-between gap-3 px-4 py-3 text-body">
          <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{t('target')}</dt>
          <dd className="min-w-0 flex-1 text-right font-medium">
            <TruncatedText value={order.targetTitle ?? '-'} />
          </dd>
        </div>
        <div className="flex justify-between gap-3 px-4 py-3 text-body">
          <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{t('orderType')}</dt>
          <dd className="min-w-0 flex-1 truncate text-right">
            {t(TYPE_KEY[order.orderType] ?? `type.${order.orderType}`, {
              default: order.orderType,
            })}
          </dd>
        </div>
        <div className="flex justify-between gap-3 px-4 py-3 text-body">
          <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{t('createdAt')}</dt>
          <dd className="whitespace-nowrap tabular-nums">
            {dateFmt.format(new Date(order.createdAt))}
          </dd>
        </div>
        {order.payTime && (
          <div className="flex justify-between gap-3 px-4 py-3 text-body">
            <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{tc('payTime')}</dt>
            <dd className="whitespace-nowrap tabular-nums">
              {dateFmt.format(new Date(order.payTime))}
            </dd>
          </div>
        )}
        {order.cancelTime && (
          <div className="flex justify-between gap-3 px-4 py-3 text-body">
            <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{tc('cancelTime')}</dt>
            <dd className="whitespace-nowrap tabular-nums">
              {dateFmt.format(new Date(order.cancelTime))}
            </dd>
          </div>
        )}
        {order.refundTime && (
          <div className="flex justify-between gap-3 px-4 py-3 text-body">
            <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{tc('refundTime')}</dt>
            <dd className="whitespace-nowrap tabular-nums">
              {dateFmt.format(new Date(order.refundTime))}
            </dd>
          </div>
        )}
        {order.remark && (
          <div className="flex justify-between gap-3 px-4 py-3 text-body">
            <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{tc('remark')}</dt>
            <dd className="min-w-0 flex-1 truncate text-right">{order.remark}</dd>
          </div>
        )}
      </dl>

      <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
        <div className="flex justify-between text-body">
          <span className="text-muted-foreground">{tc('originalPrice')}</span>
          <span className="tabular-nums">{currencyFmt.format(Number(order.originalPrice))}</span>
        </div>
        <div className="flex justify-between text-body">
          <span className="text-muted-foreground">{tc('discountAmount')}</span>
          <span className="tabular-nums text-emerald-600 dark:text-emerald-500">
            -{currencyFmt.format(Number(order.discountAmount))}
          </span>
        </div>
        <div className="flex justify-between mt-2 pt-2 text-base font-bold">
          <span>{t('amount')}</span>
          <span className="tabular-nums">{currencyFmt.format(Number(order.payAmount))}</span>
        </div>
      </div>

      {order.status === 'pending' && (
        <div className="flex shrink-0 flex-nowrap gap-3">
          <Button
            variant="ghost"
            onClick={() => cancelMut.mutate()}
            disabled={cancelMut.isPending}
            className="shrink-0 whitespace-nowrap text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            {cancelMut.isPending && <Loader2 className="mr-1.5 h-4 w-4 shrink-0 animate-spin" />}
            {tc('cancel')}
          </Button>
        </div>
      )}

      {order.status === 'paid' && (
        <div className="flex shrink-0 flex-nowrap gap-3">
          <Button
            variant="outline"
            className="shrink-0 whitespace-nowrap"
            onClick={() => {
              setRefundErr(null)
              setRefundOpen(true)
            }}
          >
            {tr('applyRefund')}
          </Button>
        </div>
      )}

      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setRefundErr(null)
              refundMut.mutate({ amount: order.payAmount, reason })
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle>{tr('title')}</DialogTitle>
              <DialogDescription>{tr('subtitle')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-1 text-body">
              <span className="text-muted-foreground">{tr('orderNo')}</span>
              <span className="ml-2 font-mono">{order.orderNo}</span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="order-refund-reason">{tr('reasonLabel')}</Label>
              <Textarea
                id="order-refund-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={tr('reasonPlaceholder')}
              />
            </div>
            {refundErr && <div className="form-error">{refundErr}</div>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRefundOpen(false)}>
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={refundMut.isPending}>
                {refundMut.isPending && (
                  <Loader2 className="mr-1.5 h-4 w-4 shrink-0 animate-spin" />
                )}
                {tr('submit')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
