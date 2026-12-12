// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useMutation } from '@tanstack/react-query'
import { Check, CheckCircle2, Loader2, Sparkles } from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { BackButton } from '@/components/common'
import { cn } from '@/lib/utils'
import { formatCnyCents } from '@/lib/display-currency'

interface CreditProduct {
  id: string
  name: string
  kind: string
  priceCents: number
  pointsIncluded?: number
  promise: string
  deliverables: string[]
  limits?: Record<string, string | number | boolean>
  badge?: string
  /** 首购折扣（基点），后端下单时按 hasPriorPurchase 真打折；这里只用于卡片上标"首购 8 折" */
  firstPurchaseDiscountBps?: number
}

interface PayInfo {
  mock: boolean
  method: 'jsapi' | 'native' | 'h5' | 'alipay'
  codeUrl?: string
  h5Url?: string
  payUrl?: string
  error?: string
}

interface OrderResult {
  orderId: string
  orderNo: string
  amount: number
  productId: string
  payInfo: PayInfo
}

interface PayStatusResult {
  status: 'pending' | 'paid' | string
  payInfo?: PayInfo
}

type PaymentMethod = 'wechat' | 'alipay'

const formatCNY = (cents: number) => formatCnyCents(cents, { digits: 2 })

export default function VipCreditsPage() {
  const t = useTranslations('vip')
  const tc = useTranslations('common')
  const tp = useTranslations('payment.checkout')
  const locale = useLocale()
  /** 商品名/承诺/交付项来自 DB 单语言字段：中文环境原样展示，其余语言用 i18n 模板兜底 */
  const isZh = locale.startsWith('zh')
  const [method, setMethod] = React.useState<PaymentMethod>('wechat')
  const [order, setOrder] = React.useState<OrderResult | null>(null)
  const [paid, setPaid] = React.useState(false)
  // 2026-12-12：此前只取 products[0]，四个算力包只有最小包买得到；现在选哪档买哪档
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  // 2026-12-13：与 /pricing、/vip 同族修复 —— useQuery 在本页（生产实测：工作区右侧视图内
  // 打开时）一次请求都不发出，算力包页永久「加载中」，等于把这条收钱路封死。
  // 改成组件自己 fetch + setState，数据一到就渲染；15 秒未返回给「重试」出口。
  const [creditsProducts, setCreditsProducts] = React.useState<CreditProduct[] | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<Error | null>(null)
  const [slow, setSlow] = React.useState(false)
  const loadProducts = React.useCallback(async () => {
    setIsLoading(true)
    setError(null)
    setSlow(false)
    try {
      const r = await apiOrThrow<{ products: CreditProduct[] }>('/api/monetization/catalog')
      setCreditsProducts((r.products ?? []).filter((p) => p.kind === 'credits'))
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)))
    } finally {
      setIsLoading(false)
    }
  }, [])
  React.useEffect(() => {
    void loadProducts()
  }, [loadProducts])
  React.useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setSlow(true), 15000)
    return () => clearTimeout(timer)
  }, [isLoading])

  const products = creditsProducts ?? []
  const product = products.find((p) => p.id === selectedId) ?? products[0]
  const pointsLabel = new Intl.NumberFormat(locale).format(product?.pointsIncluded ?? 0)
  const deliverables = !product
    ? []
    : isZh
      ? product.deliverables
      : [t('creditsDeliverableModels'), t('creditsDeliverableExpire')]

  const orderMut = useMutation({
    mutationFn: (productId: string) =>
      apiOrThrow<OrderResult>('/api/vip/credits/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          paymentMethod: method === 'alipay' ? 'alipay' : 'wechat_native',
        }),
      }),
    onSuccess: setOrder,
  })

  React.useEffect(() => {
    if (!order?.orderNo) return
    let stop = false
    const poll = async () => {
      while (!stop) {
        await new Promise((r) => setTimeout(r, 3000))
        if (stop) break
        try {
          const r = await apiOrThrow<PayStatusResult>(`/api/vip/order/${order.orderNo}/payinfo`)
          if (r.status === 'paid') {
            setPaid(true)
            return
          }
        } catch {
          // 轮询失败不打断等待，用户可刷新订单页
        }
      }
    }
    void poll()
    return () => {
      stop = true
    }
  }, [order?.orderNo])

  if (paid) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
        <h1 className="text-display font-bold tracking-tight">{t('creditsArrived')}</h1>
        <p className="text-body text-muted-foreground">{t('creditsArrivedHint')}</p>
        <Button asChild>
          <Link href="/vip">{t('backToVip')}</Link>
        </Button>
      </div>
    )
  }

  if (order && (order.payInfo?.codeUrl || order.payInfo?.payUrl)) {
    const isAlipay = Boolean(order.payInfo?.payUrl)
    const qrValue = order.payInfo?.payUrl ?? order.payInfo?.codeUrl ?? ''
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <h1 className="text-display font-bold tracking-tight">
          {isAlipay ? t('scanTitleAlipay') : t('scanTitleWechat')}
        </h1>
        <p className="text-body text-muted-foreground">
          {t('amountLabel')}
          <span className="font-bold text-foreground">{formatCNY(order.amount)}</span>
        </p>
        <div className="flex justify-center rounded-lg border border-stroke-subtle bg-white p-3">
          <QRCodeCanvas value={qrValue} size={240} level="M" />
        </div>
        <p className="text-label text-muted-foreground">
          {isAlipay ? t('scanHintAlipay') : t('scanHintWechat')}
        </p>
        <p className="flex items-center justify-center gap-1 text-label text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          {t('waitingPay')}
        </p>
        <p className="text-label text-muted-foreground">
          {tc('orderNoLabel')}: {order.orderNo}
        </p>
        <Button variant="outline" onClick={() => setOrder(null)}>
          {tc('back')}
        </Button>
      </div>
    )
  }

  if (order && order.payInfo?.mock) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-body text-amber-700">
          {t('payChannelUnavailable')} {tc('orderNoLabel')}: {order.orderNo}
        </div>
        <Button asChild>
          <Link href="/vip">返回会员页</Link>
        </Button>
      </div>
    )
  }

  if (order && order.payInfo?.error) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-body text-destructive">
          {t('orderFailed')}: {order.payInfo.error}
        </div>
        <Button variant="outline" onClick={() => setOrder(null)}>
          {tc('back')}
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <BackButton fallbackHref="/vip" />

      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight min-[768px]:text-display">
          <Sparkles className="h-6 w-6 text-amber-500" />
          {t('creditsTitle')}
        </h1>
        <p className="text-label text-muted-foreground">{t('creditsSubtitle')}</p>
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
          <span className="flex items-center">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {tc('loading')}
          </span>
          {slow && (
            <Button size="sm" variant="outline" onClick={() => void loadProducts()}>
              {tc('retry')}
            </Button>
          )}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
      ) : !product ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-body text-muted-foreground">
          {t('creditsNotListed')}
        </div>
      ) : (
        <div className="space-y-4">
          {products.length > 1 ? (
            <div className="grid grid-cols-2 gap-2 min-[768px]:grid-cols-4">
              {products.map((p) => {
                const active = p.id === product?.id
                const pointsText = new Intl.NumberFormat(locale).format(p.pointsIncluded ?? 0)
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(p.id)}
                    className={cn(
                      'rounded-md border p-3 text-left transition-colors',
                      active
                        ? 'border-stroke-selected bg-brand/5'
                        : 'border-stroke-default hover:border-stroke-strong',
                    )}
                  >
                    <div className="text-label text-muted-foreground">
                      {isZh ? p.name : t('creditsPackName', { points: pointsText })}
                    </div>
                    <div className="mt-1 text-heading font-bold">{formatCNY(p.priceCents)}</div>
                    {p.badge && isZh ? (
                      <div className="mt-1 text-label text-amber-700">{p.badge}</div>
                    ) : null}
                    {p.firstPurchaseDiscountBps ? (
                      <div className="mt-0.5 text-label text-emerald-600">
                        {t('creditsFirstBuy')}
                      </div>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-5">
            <div className="min-[1024px]:col-span-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2 text-heading">
                    <span>
                      {isZh ? product.name : t('creditsPackName', { points: pointsLabel })}
                    </span>
                    {product.badge ? (
                      <span className="rounded-md bg-amber-500/15 px-2 py-1 text-label text-amber-700">
                        {product.badge}
                      </span>
                    ) : null}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-display font-bold min-[768px]:text-3xl">
                      {formatCNY(product.priceCents)}
                    </span>
                    <span className="text-body text-muted-foreground">{t('creditsOneTime')}</span>
                  </div>
                  <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700">
                    {t('creditsPointsIncluded', {
                      points: new Intl.NumberFormat().format(product.pointsIncluded ?? 0),
                    })}
                  </div>
                  <p className="text-body text-muted-foreground">
                    {isZh ? product.promise : t('creditsPromise')}
                  </p>
                  {deliverables.length > 0 ? (
                    <ul className="space-y-2 text-body">
                      {deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </CardContent>
              </Card>
            </div>

            <div className="min-[1024px]:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t('choosePayment')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(
                    [
                      { id: 'wechat' as const, label: tp('wechat') },
                      { id: 'alipay' as const, label: tp('alipay') },
                    ] satisfies { id: PaymentMethod; label: string }[]
                  ).map((m) => (
                    <label
                      key={m.id}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-body transition-colors',
                        method === m.id
                          ? 'border-brand-accent-deep bg-primary/5'
                          : 'hover:bg-accent',
                      )}
                    >
                      <input
                        type="radio"
                        name="credit-method"
                        value={m.id}
                        checked={method === m.id}
                        onChange={() => setMethod(m.id)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="font-medium">{m.label}</span>
                      <Check
                        className={cn(
                          'ml-auto h-4 w-4 transition-opacity',
                          method === m.id ? 'opacity-100 text-primary' : 'opacity-0',
                        )}
                      />
                    </label>
                  ))}

                  {orderMut.isError ? (
                    <p className="pt-2 text-body text-destructive">
                      {t('orderFailed')}: {(orderMut.error as Error).message}
                    </p>
                  ) : null}

                  <Button
                    className="mt-4 w-full"
                    size="lg"
                    disabled={orderMut.isPending}
                    onClick={() => orderMut.mutate(product.id)}
                  >
                    {orderMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t('purchaseOnce')}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
