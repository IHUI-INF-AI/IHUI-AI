// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Loader2, CheckCircle2, XCircle, Clock, ArrowLeft } from 'lucide-react'

import { fetchApi, apiOrThrow } from '@/lib/api'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { usePaymentStatusPoll } from '@/hooks/use-payment-status-poll'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface OrderInfo {
  orderNo: string
  type: string
  targetTitle: string
  payAmount: number
  status: string
  payMethod: string | null
  paidAt: string | null
  createdAt: string
}

interface PayStatus {
  status?: string
  paid?: boolean
}

function PaymentConfirmContent() {
  const tCommon = useTranslations('common')
  const t = useTranslations('learnPaymentConfirmPage')
  const locale = useLocale()
  const router = useRouter()
  const sp = useSearchParams()
  const orderNo = sp.get('orderNo') ?? ''
  const { allow } = useAuthGate()

  const {
    data: order,
    isLoading: orderLoading,
    error: orderError,
    refetch: refetchOrder,
  } = useQuery({
    queryKey: ['order', orderNo],
    queryFn: () => apiOrThrow<OrderInfo>(`/api/orders/${orderNo}`),
    enabled: allow && !!orderNo,
    retry: false,
  })

  const [payState, setPayState] = React.useState<'pending' | 'paid' | 'failed' | 'cancelled'>(
    'pending',
  )
  const [polling, setPolling] = React.useState(true)
  // App 内 WebView 打开时，确认到账后回传原生；普通浏览器 post 返回 false 无副作用。
  const paidNotified = React.useRef(false)

  React.useEffect(() => {
    if (payState !== 'paid' || !orderNo || paidNotified.current) return
    paidNotified.current = true
    postWebviewBridgeEvent(
      createWebviewBridgeEvent({
        type: 'payment',
        action: 'paid',
        status: 'ok',
        payload: { orderNo, scene: 'learn_course' },
      }),
    )
  }, [payState, orderNo])

  // 已完成订单(从订单列表跳过来)直接进入终态,跳过轮询
  const initialOrderStatus = order?.status
  React.useEffect(() => {
    if (!order) return
    if (initialOrderStatus === 'paid' || initialOrderStatus === 'completed') {
      setPayState('paid')
      setPolling(false)
    } else if (initialOrderStatus === 'failed') {
      setPayState('failed')
      setPolling(false)
    } else if (initialOrderStatus === 'cancelled') {
      setPayState('cancelled')
      setPolling(false)
    }
  }, [order, initialOrderStatus])

  // W-06:setTimeout 链 + in-flight 闸门 + 指数退避 + 次数上限 + 后台暂停,替代无界 setInterval
  const fetchPayStatus = React.useCallback(async (no: string) => {
    const r = await fetchApi<PayStatus>(`/api/payments/wechat/status/${no}`)
    if (!r.success || !r.data) throw new Error(r.error || 'poll failed')
    return r.data
  }, [])
  const handlePollSettled = React.useCallback((s: 'paid' | 'failed' | 'cancelled') => {
    setPayState(s)
    setPolling(false)
  }, [])
  const { exhausted: pollExhausted } = usePaymentStatusPoll({
    enabled: allow && !!orderNo && polling,
    orderNo,
    fetcher: fetchPayStatus,
    onSettled: handlePollSettled,
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const fmt = (v?: string | null) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  if (!orderNo)
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        <Link
          href="/learn"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tCommon('back')}
        </Link>
        <Empty icon={XCircle} title={t('missingOrderNo')} />
      </div>
    )

  if (!allow)
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        <Link
          href="/learn"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tCommon('back')}
        </Link>
        <AuthGatePrompt message={tCommon('loginRequired')} />
      </div>
    )

  if (orderLoading)
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loadingOrder')}
      </div>
    )

  if (orderError)
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        <Link
          href="/learn"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {tCommon('back')}
        </Link>
        <ErrorState
          message={(orderError as Error).message || tCommon('loadFailed')}
          onRetry={() => void refetchOrder()}
          retryLabel={tCommon('retry')}
        />
      </div>
    )

  const isPaid = payState === 'paid' || order?.status === 'paid' || order?.status === 'completed'
  const isFailed = payState === 'failed' || order?.status === 'failed'
  const isCancelled = payState === 'cancelled' || order?.status === 'cancelled'
  const isPending = !isPaid && !isFailed && !isCancelled

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-2xl space-y-5">
      <Link
        href="/learn"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tCommon('back')}
      </Link>

      <Card>
        <CardHeader className="text-center">
          <div
            className={cn(
              'mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl',
              isPaid
                ? 'bg-emerald-500/10 text-emerald-600'
                : isPending
                  ? 'bg-primary/10 text-primary'
                  : 'bg-destructive/10 text-destructive',
            )}
          >
            {isPaid ? (
              <CheckCircle2 className="h-7 w-7" />
            ) : isPending ? (
              <Clock className="h-7 w-7 animate-pulse" />
            ) : (
              <XCircle className="h-7 w-7" />
            )}
          </div>
          <CardTitle className="text-heading">
            {isPaid
              ? t('statusPaid')
              : isFailed
                ? t('statusFailed')
                : isCancelled
                  ? t('statusCancelled')
                  : t('statusPending')}
          </CardTitle>
          <p className="text-body text-muted-foreground">
            {isPaid ? t('descPaid') : isPending ? t('descPending') : t('descFailed')}
          </p>
        </CardHeader>

        {order && (
          <CardContent className="space-y-2 text-body">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t('fields.orderNo')}</span>
              <span className="font-mono text-label">{order.orderNo}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t('fields.product')}</span>
              <span className="max-w-[60%] truncate text-right">{order.targetTitle || '-'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t('fields.payMethod')}</span>
              <span>{order.payMethod ?? '-'}</span>
            </div>
            <div className="flex items-center justify-between mt-2 pt-2">
              <span className="font-medium">{t('fields.payAmount')}</span>
              <span className="section-title text-primary">¥{order.payAmount}</span>
            </div>
            <div className="flex items-center justify-between text-label">
              <span className="text-muted-foreground">{t('fields.createdAt')}</span>
              <span>{fmt(order.createdAt)}</span>
            </div>
            {order.paidAt && (
              <div className="flex items-center justify-between text-label">
                <span className="text-muted-foreground">{t('fields.paidAt')}</span>
                <span>{fmt(order.paidAt)}</span>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {pollExhausted && isPending && (
        <p className="text-center text-label text-muted-foreground">
          {t('pollExhausted')}
        </p>
      )}

      <div className="flex items-center justify-center gap-3">
        {isPaid ? (
          <>
            <Button onClick={() => router.push('/learn')}>{t('actions.backToLearn')}</Button>
            <Button variant="outline" onClick={() => router.push('/orders')}>
              {t('actions.viewOrders')}
            </Button>
          </>
        ) : isPending ? (
          <Button variant="outline" onClick={() => setPolling(false)}>
            {t('actions.cancelPolling')}
          </Button>
        ) : (
          <>
            <Button onClick={() => router.push('/learn')}>{t('actions.repurchase')}</Button>
            <Button variant="outline" onClick={() => router.push('/orders')}>
              {t('actions.viewOrders')}
            </Button>
          </>
        )}
      </div>

      {/* O37:支付失败/取消不是死胡同 —— 页内 AI 诊断给「原因 + 下一步」;已登录自动发起 */}
      {!isPaid && !isPending && (
        <AiDiagnosisCard
          ctx={{
            channel: 'payment',
            errorCode: isCancelled ? 'cancelled' : 'failed',
            errorText: isCancelled ? t('statusCancelled') : t('statusFailed'),
          }}
        />
      )}
    </div>
  )
}

export default function PaymentConfirmPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" />
        </div>
      }
    >
      <PaymentConfirmContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
