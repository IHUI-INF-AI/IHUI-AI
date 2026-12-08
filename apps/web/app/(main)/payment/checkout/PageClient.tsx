// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Suspense, useEffect, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { QRCodeCanvas } from 'qrcode.react'
import { Check, Loader2, ArrowLeft } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useVipPayment } from '@/hooks/use-vip-payment'
import { useToast } from '@/hooks/use-toast'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { fetchApi } from '@/lib/api'
import { resolveCheckoutLevel, type CheckoutLevel } from '@/lib/checkout-plan-levels'
import { formatCny } from '@/lib/display-currency'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'

const formatCNY = (n: number) => formatCny(n, { digits: 2 })

const PLAN_PRICES: Record<string, { price: number }> = {
  free: { price: 0 },
  pro: { price: 99 },
  enterprise: { price: 499 },
}

const DEFAULT_PRICE = 99

/** i18n 静态映射表 — 用于消除 plans.{planId}.name 形式的动态拼接 */
const PLAN_NAME_KEY: Record<string, string> = {
  free: 'plans.free.name',
  pro: 'plans.pro.name',
  enterprise: 'plans.enterprise.name',
}

// 2026-09-18 修复:移除 usdc 假选项(后端 /vip/order 仅实现微信+支付宝,
// 选择后会被静默当微信处理),仅保留真实可用的两种支付方式
const METHODS: ReadonlyArray<{ id: string; labelKey?: string; label?: string }> = [
  { id: 'wechat_native', labelKey: 'checkout.wechat' },
  { id: 'alipay', labelKey: 'checkout.alipay' },
  // 余额支付：与小程序 /pay/balance 同一服务端事务，不经过第三方预下单
  { id: 'balance', labelKey: 'checkout.balance' },
]

function CheckoutContent() {
  const t = useTranslations('payment')
  const router = useRouter()
  const searchParams = useSearchParams()
  const rawPlanId = searchParams.get('plan') ?? 'pro'
  const planId = PLAN_PRICES[rawPlanId] ? rawPlanId : 'pro'
  const plan = PLAN_PRICES[planId] ?? { price: DEFAULT_PRICE }

  const { createOrder, queryOrder, paying, payMethod, setPayMethod } = useVipPayment()
  const toast = useToast()
  const [polling, setPolling] = React.useState(false)
  const [balanceSubmitting, setBalanceSubmitting] = React.useState(false)
  const [qrCodeUrl, setQrCodeUrl] = React.useState('')
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  // 2026-11-08(W-08):档位与金额以服务端 /vip/levels 为准。
  // plan id 是前端语义名('free'|'pro'|'enterprise'),不是 vip_levels.id(uuid),
  // 直接当 vipLevelId 传会让 POST /vip/order 按 uuid 查库 404。
  const [levels, setLevels] = React.useState<CheckoutLevel[] | null>(null)
  const [levelsError, setLevelsError] = React.useState('')
  const [chargedAmount, setChargedAmount] = React.useState<number | null>(null)

  // 2026-09-18 修复:移除假优惠码(IHUI20 仅前端减价展示,下单金额不含折扣,
  // UI 显示折后价、实际支付原价)——折扣展示必须以服务端计价为准

  // 服务端价目(元);下单后以订单实付金额(分→元)校准,不再只信前端硬编码价
  const level = resolveCheckoutLevel(levels ?? [], planId)
  const total = chargedAmount ?? (level ? level.price / 100 : plan.price)
  const subtotal = total

  const stopPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    setPolling(false)
  }

  useEffect(() => () => stopPoll(), [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const r = await fetchApi<{ items: CheckoutLevel[] }>('/api/vip/levels')
      if (cancelled) return
      if (r.success && r.data?.items) {
        setLevels(r.data.items)
        setLevelsError('')
      } else {
        setLevelsError(r.error || '加载 VIP 档位失败')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const startPolling = (orderNo: string) => {
    setPolling(true)
    let count = 0
    const MAX = 30
    pollRef.current = setInterval(async () => {
      count++
      try {
        const status = await queryOrder(orderNo)
        if (status === 'paid') {
          stopPoll()
          setQrCodeUrl('')
          // H5 在 App 内时把支付结果回传原生；普通浏览器里 post 返回 false，不影响原流程
          postWebviewBridgeEvent(
            createWebviewBridgeEvent({
              type: 'payment',
              action: 'paid',
              status: 'ok',
              payload: { orderNo },
            }),
          )
          toast.success(t('checkout.paySuccess'))
          router.push('/vip')
          return
        }
        if (
          status === 'cancelled' ||
          status === 'closed' ||
          status === 'refunded' ||
          count >= MAX
        ) {
          stopPoll()
          toast.error(
            t('checkout.payIncomplete'),
            count >= MAX ? t('checkout.payTimeout') : t('checkout.orderClosed'),
          )
        }
      } catch {
        // 轮询异常忽略,下一轮继续
      }
    }, 2000)
  }

  const submitting = paying || polling || balanceSubmitting

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (!level) {
        toast.error(t('checkout.payIncomplete'), levelsError || t('checkout.payTimeout'))
        return
      }
      const order = await createOrder(level.id)
      if (!order) return
      // 以订单实付金额(分)校准展示,避免前端价与下单价双源
      setChargedAmount(order.amount / 100)
      if (payMethod === 'balance') {
        setBalanceSubmitting(true)
        try {
          const paid = await fetchApi<{
            paid: boolean
            orderNo: string
            balance: number
            activated?: boolean
            warning?: string
          }>('/pay/balance', {
            method: 'POST',
            body: JSON.stringify({ orderNo: order.orderNo }),
          })
          if (!paid.success) {
            toast.error(t('checkout.payIncomplete'), paid.error)
            return
          }
          // 钱已扣、权益延迟：如实告知，但仍按已支付处理
          if (paid.data.activated === false) {
            toast.error(t('checkout.paySuccess'), paid.data.warning || t('checkout.contactAdmin'))
          } else {
            toast.success(t('checkout.paySuccess'))
          }
          postWebviewBridgeEvent(
            createWebviewBridgeEvent({
              type: 'payment',
              action: 'paid',
              status: 'ok',
              payload: {
                orderNo: order.orderNo,
                method: 'balance',
                activated: paid.data.activated !== false,
              },
            }),
          )
          router.push('/vip')
          return
        } finally {
          setBalanceSubmitting(false)
        }
      }
      const info = order.payInfo
      if (info.mock && info.error) {
        toast.error(t('checkout.payConfigNotReady'), t('checkout.contactAdmin'))
      } else if (info.mock) {
        toast.error(t('checkout.payConfigNotReady'), t('checkout.contactAdmin'))
      } else if (info.method === 'native' && info.codeUrl) {
        setQrCodeUrl(info.codeUrl)
      } else if (info.method === 'alipay' && info.payUrl) {
        setQrCodeUrl(info.payUrl)
      } else if (info.method === 'h5' && info.h5Url) {
        window.location.href = info.h5Url
        return
      } else {
        toast.error(t('checkout.methodNotSupported'))
      }
      startPolling(order.orderNo)
    } catch (err) {
      // 2026-09-18 修复:createOrder 网络异常此前成为未捕获 rejection
      toast.error(err instanceof Error ? err.message : t('checkout.payIncomplete'))
    }
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/payment"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('checkout.back')}
      </Link>

      <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
        {t('checkout.title')}
      </h1>

      <form onSubmit={handlePay} className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-5">
        <div className="space-y-4 min-[1024px]:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('checkout.orderSummary')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-body">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t('checkout.plan')}</span>
                <span className="font-medium">
                  {t(PLAN_NAME_KEY[planId] ?? 'plans.unknown.name')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t('checkout.subtotal')}</span>
                <span>{formatCNY(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 text-base font-semibold">
                <span>{t('checkout.total')}</span>
                <span>{formatCNY(total)}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="min-[1024px]:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('checkout.paymentMethod')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {METHODS.map((m) => (
                <label
                  key={m.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-body transition-colors',
                    payMethod === m.id
                      ? 'border-brand-accent-deep bg-primary/5'
                      : 'hover:bg-accent',
                  )}
                >
                  <input
                    type="radio"
                    name="method"
                    value={m.id}
                    checked={payMethod === m.id}
                    onChange={() => setPayMethod(m.id)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="font-medium">
                    {m.labelKey ? t(m.labelKey) : (m.label ?? '')}
                  </span>
                  <Check
                    className={cn(
                      'ml-auto h-4 w-4 transition-opacity',
                      payMethod === m.id ? 'opacity-100 text-primary' : 'opacity-0',
                    )}
                  />
                </label>
              ))}
              <Button type="submit" className="mt-4 w-full" size="lg" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {submitting
                  ? t('checkout.processing')
                  : `${t('checkout.payNow')} · ${formatCNY(total)}`}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>

      <Dialog open={!!qrCodeUrl} onOpenChange={(o) => !o && setQrCodeUrl('')}>
        <DialogContent className="min-[640px]:max-w-md">
          <DialogHeader>
            <DialogTitle>扫码支付</DialogTitle>
            <DialogDescription>请使用微信或支付宝扫描二维码完成支付</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-2 rounded-lg border border-border bg-white">
            <QRCodeCanvas value={qrCodeUrl} size={240} level="M" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/**
 * 已有订单支付模式(2026-10-10):URL 带 orderNo 时直接对该订单取支付参数并轮询,
 * 不再新建订单 —— 订阅接口返回的 checkoutUrl 即此形态(此前被忽略,导致重复下单)。
 */
function ExistingOrderCheckout({ orderNo }: { orderNo: string }) {
  const t = useTranslations('payment')
  const router = useRouter()
  const { queryOrder, fetchPayInfo } = useVipPayment()
  const toast = useToast()
  // 登录态门:未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [amount, setAmount] = React.useState<number | null>(null)
  const [qrCodeUrl, setQrCodeUrl] = React.useState('')
  const [mockError, setMockError] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)
  const [polling, setPolling] = React.useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopPoll = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    setPolling(false)
  }

  useEffect(() => () => stopPoll(), [])

  useEffect(() => {
    if (!allow) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetchApi<{
          order: { amount: number; status: string; paymentMethod: string | null }
        }>(`/api/payment/orders/${encodeURIComponent(orderNo)}`)
        if (cancelled) return
        if (res.success && res.data.order) {
          setAmount(res.data.order.amount)
          if (res.data.order.status === 'paid') {
            toast.success(t('checkout.paySuccess'))
            router.push('/vip')
            return
          }
          if (res.data.order.status !== 'pending') {
            toast.error(t('checkout.orderClosed'))
            return
          }
        }
        const info = await fetchPayInfo(orderNo)
        if (cancelled || !info) return
        if (info.status === 'paid') {
          toast.success(t('checkout.paySuccess'))
          router.push('/vip')
          return
        }
        const pi = info.payInfo
        if (!pi) return
        if (pi.mock) {
          setMockError(true)
        } else if (pi.method === 'native' && pi.codeUrl) {
          setQrCodeUrl(pi.codeUrl)
        } else if (pi.method === 'alipay' && pi.payUrl) {
          setQrCodeUrl(pi.payUrl)
        } else if (pi.method === 'h5' && pi.h5Url) {
          window.location.href = pi.h5Url
          return
        } else {
          toast.error(t('checkout.methodNotSupported'))
        }
      } catch {
        if (!cancelled) toast.error(t('checkout.payIncomplete'))
      } finally {
        if (!cancelled) setLoaded(true)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNo, allow])

  const startPolling = () => {
    setPolling(true)
    let count = 0
    const MAX = 60
    pollRef.current = setInterval(async () => {
      count++
      try {
        const status = await queryOrder(orderNo)
        if (status === 'paid') {
          stopPoll()
          setQrCodeUrl('')
          // H5 在 App 内时把支付结果回传原生；普通浏览器里 post 返回 false，不影响原流程
          postWebviewBridgeEvent(
            createWebviewBridgeEvent({
              type: 'payment',
              action: 'paid',
              status: 'ok',
              payload: { orderNo },
            }),
          )
          toast.success(t('checkout.paySuccess'))
          router.push('/vip')
          return
        }
        if (
          status === 'cancelled' ||
          status === 'closed' ||
          status === 'refunded' ||
          count >= MAX
        ) {
          stopPoll()
          toast.error(
            t('checkout.payIncomplete'),
            count >= MAX ? t('checkout.payTimeout') : t('checkout.orderClosed'),
          )
        }
      } catch {
        // 轮询异常忽略,下一轮继续
      }
    }, 2000)
  }

  useEffect(() => {
    if (qrCodeUrl) startPolling()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qrCodeUrl])

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/payment"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('checkout.back')}
      </Link>
      <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
        {t('checkout.title')}
      </h1>
      <Card>
        <CardContent className="min-[640px]:p-6 space-y-4 p-6 text-center">
          {!allow ? (
            <AuthGatePrompt message={tGate('loginRequired')} />
          ) : mockError ? (
            <>
              <p className="text-body text-destructive">{t('checkout.payConfigNotReady')}</p>
              <p className="text-label text-muted-foreground">{t('checkout.contactAdmin')}</p>
            </>
          ) : qrCodeUrl ? (
            <>
              <p className="text-body text-muted-foreground">{t('checkout.wechatScanDesc')}</p>
              {amount !== null && (
                <p className="text-lg font-semibold tabular-nums">{formatCNY(amount / 100)}</p>
              )}
              <div className="flex justify-center py-2 rounded-lg border border-border bg-white">
                <QRCodeCanvas value={qrCodeUrl} size={240} level="M" />
              </div>
              {polling && (
                <p className="flex items-center justify-center gap-2 text-label text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {t('checkout.processing')}
                </p>
              )}
            </>
          ) : loaded ? (
            <p className="text-body text-muted-foreground">{t('checkout.payIncomplete')}</p>
          ) : (
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function CheckoutPage() {
  const t = useTranslations('payment')
  const searchParams = useSearchParams()
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('checkout.loading')}
        </div>
      }
    >
      {searchParams.get('orderNo') ? (
        <ExistingOrderCheckout orderNo={searchParams.get('orderNo') as string} />
      ) : (
        <CheckoutContent />
      )}
    </Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
