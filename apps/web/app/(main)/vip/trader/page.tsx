// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { QRCodeCanvas } from 'qrcode.react'
import { Crown, Check, Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatCnyCents } from '@/lib/display-currency'

interface VipLevel {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  benefits: string[]
  status: number
  sortOrder: number
  aiBudgetDefaults?: { includedPoints?: number } | null
}

interface PayInfo {
  mock: boolean
  method: 'jsapi' | 'native' | 'h5'
  codeUrl?: string
  h5Url?: string
  error?: string
}

interface OrderResult {
  orderId: string
  orderNo: string
  amount: number
  vipLevelId: string
  payInfo: PayInfo
}

interface PayStatusResult {
  status: 'pending' | 'paid' | string
  payInfo?: PayInfo
}

const formatCNY = (cents: number) => formatCnyCents(cents, { digits: 2 })

function includedPointsOf(level: VipLevel): number {
  const raw = level.aiBudgetDefaults?.includedPoints
  const value = typeof raw === 'number' ? Math.floor(raw) : Number(raw)
  return Number.isFinite(value) && value > 0 ? value : 0
}

export default function VipTraderPage() {
  const t = useTranslations('vip')
  const tc = useTranslations('common')

  const { data, isLoading, error } = useQuery({
    queryKey: ['vip-levels'],
    queryFn: () => apiOrThrow<{ items: VipLevel[] }>('/api/vip/levels'),
  })

  const levels = data?.items ?? []
  // 明确选操盘手档(level_value=2 且在售),不按"最大 levelValue"猜:
  // 生产库存在 level_value=99 的 ¥0.01 测试档(已停售),按最大值会把测试档当操盘手卖。
  const level: VipLevel | undefined = levels.find((l) => l.levelValue === 2 && l.status === 1)

  const [order, setOrder] = React.useState<OrderResult | null>(null)
  const [paid, setPaid] = React.useState(false)

  const orderMut = useMutation({
    mutationFn: (vipLevelId: string) =>
      apiOrThrow<OrderResult>('/api/vip/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vipLevelId, paymentMethod: 'wechat_native' }),
      }),
    onSuccess: (data) => {
      setOrder(data)
    },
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
          // 忽略轮询错误
        }
      }
    }
    poll()
    return () => {
      stop = true
    }
  }, [order?.orderNo])

  if (isLoading) {
    return (
      <div className="px-4 flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (error) {
    return (
      <div className="ui-card rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
        {(error as Error).message}
      </div>
    )
  }

  if (paid) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
        <h1 className="text-display font-bold tracking-tight">{t('purchaseSuccess')}</h1>
        <Button asChild>
          <Link href="/vip">{tc('back')}</Link>
        </Button>
      </div>
    )
  }

  if (order && order.payInfo?.codeUrl) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <h1 className="text-display font-bold tracking-tight">微信扫码支付</h1>
        <p className="text-body text-muted-foreground">
          金额：<span className="font-bold text-foreground">{formatCNY(order.amount)}</span>
        </p>
        <div className="flex justify-center rounded-lg border border-border bg-white p-3">
          <QRCodeCanvas value={order.payInfo.codeUrl} size={240} level="M" />
        </div>
        <p className="text-label text-muted-foreground">请用微信扫描二维码完成支付</p>
        <p className="text-label text-muted-foreground">订单号：{order.orderNo}</p>
        <Button variant="outline" onClick={() => setOrder(null)}>
          {tc('back')}
        </Button>
      </div>
    )
  }

  if (order && order.payInfo?.mock) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
        <h1 className="text-display font-bold tracking-tight">{t('purchaseSuccess')}</h1>
        <p className="text-body text-muted-foreground">
          微信支付未配置，开发模式直接激活（订单号：{order.orderNo}）
        </p>
        <Button asChild>
          <Link href="/vip">{tc('back')}</Link>
        </Button>
      </div>
    )
  }

  if (!level) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <Crown className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('empty')}</p>
        <Button asChild variant="outline">
          <Link href="/vip">{tc('back')}</Link>
        </Button>
      </div>
    )
  }

  const benefits = Array.isArray(level.benefits) ? level.benefits : []
  const includedPoints = includedPointsOf(level)

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/vip"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Link>

      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight min-[768px]:text-display">
          <Crown className="h-7 w-7 text-amber-500" />
          {t('traderPlan')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <Card className="border-amber-500/40">
        <CardHeader>
          <CardTitle className="text-heading">{level.levelName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-baseline gap-2">
            <span className="text-display min-[768px]:text-3xl font-bold">
              {formatCNY(level.price)}
            </span>
            <span className="text-body text-muted-foreground">
              {t('durationDays', { days: level.durationDays })}
            </span>
          </div>

          {includedPoints > 0 && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-body text-amber-700">
              {t('includedPoints', {
                points: new Intl.NumberFormat(undefined).format(includedPoints),
              })}
            </div>
          )}

          <div>
            <p className="mb-2 text-body font-medium text-muted-foreground">{t('benefits')}</p>
            {benefits.length > 0 ? (
              <ul className="space-y-2 text-body">
                {benefits.map((b, i) => (
                  <li key={`benefit-${i}`} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{t(`benefitList.${b}`)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body text-muted-foreground">{t('empty')}</p>
            )}
          </div>

          {orderMut.isError ? (
            <p className="text-body text-destructive">
              {t('purchaseFail')}: {(orderMut.error as Error).message}
            </p>
          ) : null}

          <Button
            className="w-full"
            size="lg"
            disabled={orderMut.isPending}
            onClick={() => orderMut.mutate(level.id)}
          >
            {orderMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('subscribe')}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
