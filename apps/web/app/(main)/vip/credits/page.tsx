// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from '@tanstack/react-query'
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
  const [method, setMethod] = React.useState<PaymentMethod>('wechat')
  const [order, setOrder] = React.useState<OrderResult | null>(null)
  const [paid, setPaid] = React.useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['monetization-catalog'],
    queryFn: () =>
      apiOrThrow<{ products: CreditProduct[] }>('/api/monetization/catalog').then((r) => ({
        products: (r.products ?? []).filter((p) => p.kind === 'credits'),
      })),
  })
  const product = data?.products?.[0]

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
        <h1 className="text-display font-bold tracking-tight">点数已到账</h1>
        <p className="text-body text-muted-foreground">现在可以继续创作，点数不过期。</p>
        <Button asChild>
          <Link href="/vip">返回会员页</Link>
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
          {isAlipay ? '支付宝扫码支付' : '微信扫码支付'}
        </h1>
        <p className="text-body text-muted-foreground">
          金额：<span className="font-bold text-foreground">{formatCNY(order.amount)}</span>
        </p>
        <div className="flex justify-center rounded-lg border border-stroke-subtle bg-white p-3">
          <QRCodeCanvas value={qrValue} size={240} level="M" />
        </div>
        <p className="text-label text-muted-foreground">
          {isAlipay ? '请用支付宝扫描二维码完成支付' : '请用微信扫描二维码完成支付'}
        </p>
        <p className="flex items-center justify-center gap-1 text-label text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          等待支付确认中，支付完成后本页自动更新
        </p>
        <p className="text-label text-muted-foreground">订单号：{order.orderNo}</p>
        <Button variant="outline" onClick={() => setOrder(null)}>
          返回
        </Button>
      </div>
    )
  }

  if (order && order.payInfo?.mock) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-body text-amber-700">
          支付通道暂未开通，订单已创建但无法支付。订单号：{order.orderNo}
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
          下单失败：{order.payInfo.error}
        </div>
        <Button variant="outline" onClick={() => setOrder(null)}>
          返回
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
          算力包
        </h1>
        <p className="text-label text-muted-foreground">点数用完随时续购，不绑会员档位，不过期。</p>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
      ) : !product ? (
        <div className="rounded-lg border border-dashed p-6 text-center text-body text-muted-foreground">
          算力包暂未上架
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-5">
          <div className="min-[1024px]:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2 text-heading">
                  <span>{product.name}</span>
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
                  <span className="text-body text-muted-foreground">一次购买</span>
                </div>
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700">
                  含 {new Intl.NumberFormat().format(product.pointsIncluded ?? 0)} 点，点数不过期
                </div>
                <p className="text-body text-muted-foreground">{product.promise}</p>
                {product.deliverables.length > 0 ? (
                  <ul className="space-y-2 text-body">
                    {product.deliverables.map((item) => (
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
                <CardTitle className="text-base">选择支付方式</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(
                  [
                    { id: 'wechat' as const, label: '微信支付' },
                    { id: 'alipay' as const, label: '支付宝' },
                  ] satisfies { id: PaymentMethod; label: string }[]
                ).map((m) => (
                  <label
                    key={m.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-body transition-colors',
                      method === m.id ? 'border-brand-accent-deep bg-primary/5' : 'hover:bg-accent',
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
                    下单失败：{(orderMut.error as Error).message}
                  </p>
                ) : null}

                <Button
                  className="mt-4 w-full"
                  size="lg"
                  disabled={orderMut.isPending}
                  onClick={() => orderMut.mutate(product.id)}
                >
                  {orderMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  立即购买
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
