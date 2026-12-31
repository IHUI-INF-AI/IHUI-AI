// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { QRCodeCanvas } from 'qrcode.react'
import { CheckCircle2, CircleAlert } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import {
  PAYMENT_RESULT_MAX_POLLS,
  PAYMENT_RESULT_POLL_INTERVAL_MS,
  normalizePaymentResultStatus,
} from '@ihui/shared/pay'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  formatOrderAmount,
  normalizePaymentMethod,
  readRechargeQr,
  type RechargeQrCredentials,
} from '@/lib/recharge-qr-session'
import { Loading, Button, Card, CardContent } from '@ihui/ui-react'
import { formatCny } from '@/lib/display-currency'

interface OrderDetail {
  order: {
    orderNo?: string
    status?: string
    amount?: number
    paymentMethod?: string | null
  }
}

const POLL_INTERVAL_MS = PAYMENT_RESULT_POLL_INTERVAL_MS
const MAX_POLLS = PAYMENT_RESULT_MAX_POLLS

function SuccessContent() {
  const t = useTranslations('wallet')
  const searchParams = useSearchParams()
  // W-07:URL 只接受 orderNo。金额/支付方式一律按服务端订单详情展示;
  // 二维码凭据来自下单页写入本标签页 sessionStorage 的同源数据(攻击者构造的链接没有这份记录)。
  const orderNo = searchParams.get('orderNo') ?? ''
  const isFiat = searchParams.get('scene') === 'fiat'

  const [status, setStatus] = React.useState<'pending' | 'paid' | 'timeout'>('pending')
  const [order, setOrder] = React.useState<OrderDetail['order'] | null>(null)
  const qr: RechargeQrCredentials | null = React.useMemo(
    () => (orderNo ? readRechargeQr(orderNo) : null),
    [orderNo],
  )

  // 2026-10-15 登录态门:/api/orders/:orderNo = 当前用户的订单,未就绪/未登录不发起轮询
  const { ready, allow } = useAuthGate()
  // 支付成功必须让钱包缓存失效:全局 staleTime=5min 且不随窗口焦点重取,
  // 否则回到钱包页看到的仍是充值前的余额与流水(用户以为钱没到账)。
  const qc = useQueryClient()
  // 充值页常被 App 内 WebView 打开：确认到账后把结果回传原生，原生据此刷新钱包/关闭页。
  // 普通浏览器里 post 返回 false，不影响原流程；ref 保证轮询重启也只发一次。
  const paidNotified = React.useRef(false)

  React.useEffect(() => {
    if (status !== 'paid' || !orderNo || paidNotified.current) return
    paidNotified.current = true
    postWebviewBridgeEvent(
      createWebviewBridgeEvent({
        type: 'payment',
        action: 'paid',
        status: 'ok',
        payload: { orderNo, scene: 'wallet_recharge' },
      }),
    )
  }, [status, orderNo])

  React.useEffect(() => {
    if (!ready || !allow) return
    if (!orderNo) return
    let stop = false
    let count = 0
    const poll = async () => {
      while (!stop && count < MAX_POLLS) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
        if (stop) break
        count++
        try {
          // I-08:三端统一走 /api/payment/orders/:orderNo（RN/小程序同源），
          // 不再由 Web 单独调 /api/orders/:orderNo。
          const r = await fetchApi<OrderDetail>(
            `/api/payment/orders/${encodeURIComponent(orderNo)}`,
          )
          if (!r.success) continue
          const next = r.data.order
          if (stop) break
          setOrder(next)
          const normalized = normalizePaymentResultStatus(next.status)
          if (normalized === 'paid') {
            setStatus('paid')
            void qc.invalidateQueries({ queryKey: ['wallet'] })
            return
          }
          if (normalized === 'failed') {
            setStatus('timeout')
            return
          }
        } catch {
          // 网络抖动忽略,下一轮继续
        }
      }
      if (!stop) setStatus('timeout')
    }
    poll()
    return () => {
      stop = true
    }
  }, [orderNo, ready, allow, qc])

  const amountText = formatOrderAmount(order?.amount)
  const method = normalizePaymentMethod(order?.paymentMethod)
  const qrValue = method === 'alipay' ? qr?.payUrl : method === 'wechat' ? qr?.codeUrl : undefined

  if (!ready) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (status === 'paid') {
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-md">
        <Card>
          <CardContent className="flex flex-col items-center gap-6 px-4 py-6 text-center">
            <CheckCircle2 className="h-16 w-16 text-emerald-500" />
            <div className="space-y-1">
              <h1 className="page-title">
                {isFiat ? t('fiatRechargeSuccessTitle') : t('rechargeSuccess')}
              </h1>
              <p className="text-body text-muted-foreground">
                {isFiat ? t('fiatRechargeSuccessDesc') : t('rechargeSuccessDesc')}
              </p>
            </div>
            {(orderNo || amountText) && (
              <div className="w-full space-y-1 rounded-md bg-muted-soft px-4 py-3 text-body">
                {orderNo && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">{t('rechargeOrderNo')}</span>
                    <span className="font-mono text-label">{orderNo}</span>
                  </div>
                )}
                {amountText && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">{t('rechargeAmount')}</span>
                    <span className="font-medium" suppressHydrationWarning>
                      {formatCny(Number(amountText), { digits: 2 })}
                    </span>
                  </div>
                )}
              </div>
            )}
            <Link
              href={isFiat ? '/assets?tab=fiat' : '/assets?tab=zhihui-value'}
              className="w-full"
            >
              <Button className="w-full">{isFiat ? t('fiatViewAccount') : t('viewRecords')}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!orderNo || !method || !qrValue) {
    // 无支付凭据(直接访问/构造链接):退化为只读状态页,绝不渲染来源不明的二维码
    return (
      <div className="px-4 py-4 mx-auto w-full max-w-md">
        <Card>
          <CardContent className="flex flex-col items-center gap-6 px-4 py-6 text-center">
            <CircleAlert className="h-12 w-12 text-muted-foreground" />
            <div className="space-y-1">
              <h1 className="text-heading font-bold tracking-tight">
                {orderNo ? t('rechargeSuccessQrUnavailable') : t('rechargeSuccessOrderMissing')}
              </h1>
              <p className="text-body text-muted-foreground">
                {status === 'timeout'
                  ? t('rechargeSuccessTimeoutHelp')
                  : orderNo
                    ? t('rechargeSuccessQrExpired')
                    : t('rechargeSuccessGoWallet')}
              </p>
              {orderNo && <p className="font-mono text-label text-muted-foreground">{orderNo}</p>}
            </div>
            <Link
              href={isFiat ? '/assets?tab=fiat' : '/assets?tab=zhihui-value'}
              className="w-full"
            >
              <Button variant="outline" className="w-full">
                {t('backToWallet')}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-md">
      <Card>
        <CardContent className="flex flex-col items-center gap-5 px-4 py-6 text-center">
          <h1 className="text-heading font-bold tracking-tight">
            {method === 'alipay'
              ? t('rechargeSuccessAlipayTitle')
              : t('rechargeSuccessWechatTitle')}
          </h1>
          {amountText && (
            <p className="text-body text-muted-foreground">
              {t('rechargeSuccessAmountLabel')}
              <span className="font-bold text-foreground" suppressHydrationWarning>
                {formatCny(Number(amountText), { digits: 2 })}
              </span>
            </p>
          )}
          <div className="flex justify-center rounded-lg bg-white p-3">
            <QRCodeCanvas value={qrValue} size={240} level="M" />
          </div>
          <p className="text-label text-muted-foreground">
            {method === 'alipay' ? t('rechargeSuccessAlipayScan') : t('rechargeSuccessWechatScan')}
          </p>
          <p className="flex items-center gap-1 text-label text-muted-foreground">
            {status === 'timeout' ? (
              <CircleAlert className="h-3 w-3" />
            ) : (
              <Loading iconOnly size="md" className="h-3 w-3" />
            )}
            {status === 'timeout' ? t('rechargeSuccessTimeoutHelp') : t('rechargeSuccessWaiting')}
          </p>
          {orderNo && (
            <p className="font-mono text-label text-muted-foreground">
              {t('rechargeSuccessOrderNo', { orderNo })}
            </p>
          )}
          <Link href={isFiat ? '/assets?tab=fiat' : '/assets?tab=zhihui-value'} className="w-full">
            <Button variant="outline" className="w-full">
              {t('backToWallet')}
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}

function RechargeSuccessFallback() {
  const t = useTranslations('wallet')
  return (
    <div className="empty-state-center">
      <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
      {t('loading')}
    </div>
  )
}

export default function RechargeSuccessPage() {
  return (
    <Suspense fallback={<RechargeSuccessFallback />}>
      <SuccessContent />
    </Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
