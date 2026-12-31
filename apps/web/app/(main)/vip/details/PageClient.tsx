// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useEffect } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Crown, Check, ArrowLeft, CheckCircle2 } from 'lucide-react'

/** 支付二维码只在创建订单后展示，二维码库延迟到扫码页出现时再加载。 */
const QRCodeCanvas = dynamic(() => import('qrcode.react').then((m) => m.QRCodeCanvas), {
  ssr: false,
  loading: () => null,
})

import { apiOrThrow } from '@/lib/api'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'
import { useAnalytics } from '@/hooks/use-analytics'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useWalletStore } from '@/stores/wallet'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@ihui/ui-react'
import { isPermanentVipDuration, MONETIZATION_PRODUCTS } from '@ihui/shared'
import { cn } from '@/lib/utils'
import { formatYuan as formatCNY } from '@/lib/display-currency'
import { trackFunnelStage } from '@/lib/funnel'
import { vipLevelLabel } from '@/lib/vip-level-label'
import { translateBenefitLabel } from '@/lib/vip-benefit-labels'
import { buildCatalogBenefitLines } from '@/lib/vip-catalog-benefits'
import { ErrorState } from '@/components/common/ErrorState'
import { Radio } from '@/components/form'

interface VipLevel {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  firstPurchaseDiscountBps?: number
  renewalDiscountBps?: number
  benefits: string[]
  status: number
  sortOrder: number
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
  vipLevelId: string
  payInfo: PayInfo
}

interface PayStatusResult {
  status: 'pending' | 'paid' | string
  payInfo?: PayInfo
}

type PaymentMethod = 'wechat' | 'alipay' | 'balance'

function DetailsContent() {
  const t = useTranslations('vip')
  const tc = useTranslations('common')
  const tp = useTranslations('payment')
  const tPrice = useTranslations('pricing')
  const locale = useLocale()
  const isZh = locale.startsWith('zh')
  // 2026-12-10:不用 useSearchParams —— 该页被 Next 当成静态预渲染页,useSearchParams 会触发
  // CSR bailout:线上 HTML 只带 Suspense 兜底(Loader),客户端不恢复渲染,表现为永久
  // 「加载中」且不发 /api/vip/levels 请求。改从 window.location.search 读,水合后一次
  // setState 即得真实档位 id,页面回到普通静态页形态(不再需要任何 Suspense 边界)。
  // SSR 阶段没有 window,返回 null;浏览器端首帧就同步读出真实档位 id,不再等一次 effect
  // —— 2026-12-10 生产验收实测:靠 effect 赋值会让详情页白等十几秒才出内容。
  const [levelId, setLevelId] = React.useState<string | null>(() =>
    typeof window === 'undefined'
      ? null
      : (new URLSearchParams(window.location.search).get('levelId') ?? ''),
  )
  React.useEffect(() => {
    // 兜底:SSR 首帧为 null 的极端路径,水合后补一次(正常浏览器端不会走到这里)
    if (levelId !== null) return
    setLevelId(new URLSearchParams(window.location.search).get('levelId') ?? '')
  }, [levelId])

  // 转化漏斗第二层：进到某一档的详情页即记一次详情（带档位 id，才能看出哪档被看没人买）
  useEffect(() => {
    trackFunnelStage('detail', levelId ? { productId: levelId } : {})
  }, [levelId])

  const [method, setMethod] = React.useState<PaymentMethod>('wechat')
  const [order, setOrder] = React.useState<OrderResult | null>(null)
  const [paid, setPaid] = React.useState(false)
  const [referralCode, setReferralCode] = React.useState('')
  // 从推广中心复制的链接(/vip/details?referralCode=xxxx)自动填入推广码，朋友不用再手抄。
  React.useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('referralCode')
    if (fromUrl?.trim()) setReferralCode((prev) => prev || fromUrl.trim().toUpperCase())
  }, [])
  const [balanceErr, setBalanceErr] = React.useState('')
  const [balancePending, setBalancePending] = React.useState(false)
  const paidNotified = React.useRef(false)
  const { track } = useAnalytics()
  // 2026-12-10 登录闸:未登录点「立即订阅」此前直接 POST /api/vip/order → 401 →
  // 只在按钮上方印一行 purchaseFail 红字,用户看到的是「报错」而不是「去登录」。
  // 正确行为:未登录先弹登录框(登录后回跳本页),已登录才下单。
  const { ready: authReady, allow: authed } = useAuthGate()

  // 2026-12-13：付款前补齐三件用户必须知道的事——应付多少、余额够不够、同意了哪两份文件。
  // 下单页此前只显示单价，余额支付不知道自己余额，也没有协议入口；钱出去之前必须讲清。
  const walletBalance = useWalletStore((s) => s.balance)
  const fetchWalletBalance = useWalletStore((s) => s.fetchBalance)
  useEffect(() => {
    if (authed) void fetchWalletBalance()
  }, [authed, fetchWalletBalance])

  const METHODS: { id: PaymentMethod; label: string }[] = [
    { id: 'wechat', label: tp('checkout.wechat') },
    { id: 'alipay', label: tp('checkout.alipay') },
    // 2026-12-10:余额支付此前只有 RN/小程序有,Web 详情页漏了这一档 ——
    // 后端 POST /vip/order 早已支持 paymentMethod='balance'(不预下单),
    // 由 POST /api/pay/balance 同一事务扣款+激活,零第三方跳转、即时到账。
    // 有余额的用户被逼去扫码,等于把最快的一条路关掉(端间能力不一致)。
    { id: 'balance', label: tp('checkout.balance') },
  ]

  // 2026-12-10:不用 useQuery —— 生产实测该页在「工作区右侧视图」里时,它的订阅更新
  // 不触发重渲染:数据 3 秒就到了,页面却要等 15 秒兜底计时器顶一下才出内容。
  // 改成组件自己 fetch + setState,数据一到就渲染。
  const [levels, setLevels] = React.useState<VipLevel[]>([])
  const [loadingLevels, setLoadingLevels] = React.useState(true)
  const [levelError, setLevelError] = React.useState<string | null>(null)
  const loadLevels = React.useCallback(async () => {
    setLoadingLevels(true)
    setLevelError(null)
    try {
      const res = await apiOrThrow<{ items: VipLevel[] }>('/api/vip/levels')
      setLevels(res.items ?? [])
    } catch (e) {
      setLevelError(toUserFriendlyMessage(e))
    } finally {
      setLoadingLevels(false)
    }
  }, [])

  React.useEffect(() => {
    void loadLevels()
  }, [loadLevels])

  // 15 秒仍未出结果就给「重试」出口 —— 用户永远不会看到一个不动的转圈。
  const [slow, setSlow] = React.useState(false)
  React.useEffect(() => {
    if (!loadingLevels && levelId !== null) return
    const timer = setTimeout(() => setSlow(true), 15000)
    return () => clearTimeout(timer)
  }, [loadingLevels, levelId])

  // 2026-12-11：列表页兜底卡用的是 catalog 稳定 id（DB 档位 id 要等接口返回才拿得到），
  // 这里按「价格 + 周期」把它对回真实档位，用户从兜底卡点进来也能正常下单，
  // 而不是看到「档位不存在」。只对在售（active/founding）货架生效，已下架档位不会因此复活。
  const level = React.useMemo(() => {
    const direct = levels.find((l) => l.id === levelId)
    if (direct) return direct
    const product = MONETIZATION_PRODUCTS.find(
      (p) => p.id === levelId && (p.status === 'active' || p.status === 'founding'),
    )
    if (!product) return undefined
    return levels.find(
      (l) => l.price === product.priceCents && l.durationDays === (product.durationDays ?? 30),
    )
  }, [levels, levelId])

  const orderMut = useMutation({
    mutationFn: (vipLevelId: string) =>
      apiOrThrow<OrderResult>('/api/vip/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vipLevelId,
          paymentMethod:
            method === 'balance' ? 'balance' : method === 'alipay' ? 'alipay' : 'wechat_native',
          // 推广码：选填，有值才带上去，服务端据此建立分销绑定
          ...(referralCode.trim() ? { referralCode: referralCode.trim() } : {}),
        }),
      }),
    onSuccess: (data) => {
      setOrder(data)
    },
  })

  /**
   * 统一订阅入口:先过登录闸,再按支付方式分流。
   * 余额支付 = 下单 + 同事务扣款激活(POST /api/pay/balance),即时到账、无第三方跳转。
   */
  const handleSubscribe = async (vipLevelId: string) => {
    if (!authReady) return
    if (!authed) {
      const returnTo =
        typeof window === 'undefined' ? '/vip' : window.location.pathname + window.location.search
      openLoginDialogOnce(returnTo)
      return
    }
    if (method !== 'balance') {
      orderMut.mutate(vipLevelId)
      return
    }
    setBalanceErr('')
    setBalancePending(true)
    try {
      const created = await orderMut.mutateAsync(vipLevelId)
      const res = await apiOrThrow<{
        paid: boolean
        orderNo: string
        activated?: boolean
        warning?: string
      }>('/api/pay/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNo: created.orderNo }),
      })
      if (res.activated === false) {
        // 钱已扣、发货失败:如实告知订单号,不谎报成功(后端同事务已保证钱与订单一致)
        setBalanceErr(res.warning || `${t('purchaseFail')}: ${created.orderNo}`)
        return
      }
      setOrder(null) // 已即时结清,不必再进扫码轮询
      setPaid(true)
      if (!paidNotified.current) {
        paidNotified.current = true
        postWebviewBridgeEvent(
          createWebviewBridgeEvent({
            type: 'payment',
            action: 'paid',
            status: 'ok',
            payload: { orderNo: created.orderNo, scene: 'vip' },
          }),
        )
      }
      track({ name: 'payment_success', category: 'commerce', label: 'vip', props: { method } })
    } catch (e) {
      // 失败不留在「余额订单」状态里:用户改选微信/支付宝时应从干净状态重新下单
      setOrder(null)
      setBalanceErr(toUserFriendlyMessage(e))
    } finally {
      setBalancePending(false)
    }
  }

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
            if (!paidNotified.current) {
              paidNotified.current = true
              postWebviewBridgeEvent(
                createWebviewBridgeEvent({
                  type: 'payment',
                  action: 'paid',
                  status: 'ok',
                  payload: { orderNo: order.orderNo, scene: 'vip' },
                }),
              )
            }
            // 埋点:VIP 支付成功
            track({
              name: 'payment_success',
              category: 'commerce',
              label: 'vip',
              props: { method },
            })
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
  }, [order?.orderNo, method, track])

  const benefits = level && Array.isArray(level.benefits) ? level.benefits : []
  // 2026-12-12：下单页权益优先走 catalog（货架单源），DB 旧文案只在 catalog 匹配不到时兜底
  const catalogBenefitLines = buildCatalogBenefitLines(level, tPrice, locale)
  const displayBenefits = catalogBenefitLines.length > 0 ? catalogBenefitLines : benefits

  if (loadingLevels || levelId === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {slow ? (
          <>
            <span>{t('slowHint')}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSlow(false)
                void loadLevels()
              }}
            >
              {tp('retry')}
            </Button>
          </>
        ) : (
          t('loading')
        )}
      </div>
    )
  }

  if (levelError) {
    return (
      <ErrorState
        className="mx-auto w-full max-w-md"
        message={levelError}
        onRetry={() => void loadLevels()}
        retryLabel={tc('retry')}
      />
    )
  }

  if (paid) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
        <h1 className="page-title">{t('purchaseSuccess')}</h1>
        <Button asChild>
          <Link href="/vip">{tc('back')}</Link>
        </Button>
      </div>
    )
  }

  if (order && (order.payInfo?.codeUrl || order.payInfo?.payUrl)) {
    const isAlipay = Boolean(order.payInfo?.payUrl)
    const qrValue = order.payInfo?.payUrl ?? order.payInfo?.codeUrl ?? ''
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <h1 className="page-title">{isAlipay ? t('scanTitleAlipay') : t('scanTitleWechat')}</h1>
        <p className="text-body text-muted-foreground">
          {tp('amount')}:{' '}
          <span className="font-bold text-foreground">{formatCNY(order.amount)}</span>
        </p>
        <div className="flex justify-center rounded-lg bg-white p-3">
          <QRCodeCanvas value={qrValue} size={240} level="M" />
        </div>
        <p className="text-label text-muted-foreground">
          {isAlipay ? t('scanHintAlipay') : t('scanHintWechat')}
        </p>
        <p className="flex items-center justify-center gap-1 text-label text-muted-foreground">
          <Loading iconOnly size="md" className="h-3 w-3" />
          {t('waitingPay')}
        </p>
        <p className="text-label text-muted-foreground">
          {tp('orderNo')}: {order.orderNo}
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
        <div className="rounded-lg bg-warning-tint p-4 text-body text-amber-700">
          {t('payChannelUnavailable')}
          <br />
          {tp('orderNo')}: {order.orderNo}
          <br />
          {t('contactAdmin')}
        </div>
        <Button asChild>
          <Link href="/vip">{tc('back')}</Link>
        </Button>
      </div>
    )
  }

  if (order && order.payInfo?.error) {
    return (
      <div className="mx-auto w-full max-w-md space-y-4 py-10 text-center">
        <div className="rounded-lg bg-destructive-soft p-4 text-body text-destructive">
          {t('orderFailed')}: {order.payInfo.error}
        </div>
        <Button variant="outline" onClick={() => setOrder(null)}>
          {tc('back')}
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

  // 钱包余额单位是元，档位价格单位是分；统一换算成分再比较，避免 69 元当成 69 分。
  const balanceCents = Math.max(0, Math.round((walletBalance ?? 0) * 100))
  const balanceInsufficient = method === 'balance' && balanceCents < level.price

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/vip"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Link>

      <h1 className="page-heading">{t('details')}</h1>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-5">
        <div className="min-[1024px]:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-heading">{vipLevelLabel(level, isZh, t)}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline gap-2">
                <span className="text-display min-[768px]:text-3xl font-bold">
                  {formatCNY(level.price)}
                </span>
                <span className="text-body text-muted-foreground">
                  {isPermanentVipDuration(level.durationDays)
                    ? t('permanentOnce')
                    : t('durationDays', { days: level.durationDays })}
                </span>
                {level.firstPurchaseDiscountBps ? (
                  <span className="text-label font-medium text-emerald-600">
                    {t('firstOrderDiscount', {
                      off: ((10000 - level.firstPurchaseDiscountBps) / 1000)
                        .toFixed(1)
                        .replace('.0', ''),
                      percent: Math.round(level.firstPurchaseDiscountBps / 100),
                    })}
                  </span>
                ) : null}
                {level.renewalDiscountBps ? (
                  <span className="text-label font-medium text-amber-600">
                    {t('renewalDiscount', {
                      off: ((10000 - level.renewalDiscountBps) / 1000).toFixed(1).replace('.0', ''),
                      percent: Math.round(level.renewalDiscountBps / 100),
                    })}
                  </span>
                ) : null}
              </div>

              <div>
                <p className="mb-2 text-body font-medium text-muted-foreground">{t('benefits')}</p>
                {displayBenefits.length > 0 ? (
                  <ul className="space-y-2 text-body">
                    {displayBenefits.map((b, i) => (
                      <li key={`benefit-${i}`} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        {/* 同列表页：权益是中文成品文案，原样显示；只有历史遗留的英文 key 才走翻译，
                            不再渲染成「文案暂不可用」占位符。 */}
                        <span>{translateBenefitLabel(b, t)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body text-muted-foreground">{t('empty')}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="min-[1024px]:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('choosePlan')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Radio
                options={METHODS.map((m) => ({
                  value: m.id,
                  className: cn(
                    'flex w-full items-center gap-3 rounded-md border border-line-container px-3 py-2.5 text-body transition-colors',
                    method === m.id ? 'border-line-selected bg-muted-soft' : 'hover:bg-accent',
                  ),
                  labelClassName: 'flex flex-1 items-center text-body',
                  label: (
                    <>
                      <span className="font-medium">{m.label}</span>
                      <Check
                        className={cn(
                          'ml-auto h-4 w-4 transition-opacity',
                          method === m.id ? 'opacity-100 text-primary' : 'opacity-0',
                        )}
                      />
                    </>
                  ),
                }))}
                value={method}
                onChange={(v) => setMethod(v as PaymentMethod)}
              />

              {/* 应付金额：付款前一眼看清要付多少；选余额支付时同步给出现余额与是否够付 */}
              <div className="mt-3 rounded-lg bg-muted-soft p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body text-muted-foreground">{t('payableAmount')}</span>
                  <span className="text-heading font-bold text-foreground">
                    {formatCNY(level.price)}
                  </span>
                </div>
                {method === 'balance' && (
                  <p
                    className={cn(
                      'mt-1 text-label',
                      balanceInsufficient ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    {balanceInsufficient
                      ? t('balanceInsufficient', { balance: formatCNY(balanceCents) })
                      : t('balanceAvailable', { balance: formatCNY(balanceCents) })}
                  </p>
                )}
              </div>

              <div className="pt-3">
                <label
                  htmlFor="referral-code"
                  className="font-[weight:inherit] text-body text-muted-foreground"
                >
                  {t('referralLabel')}
                </label>
                <Input
                  id="referral-code"
                  className="mt-1"
                  placeholder={t('referralPlaceholder')}
                  maxLength={8}
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                />
              </div>

              {orderMut.isError ? (
                <p className="pt-2 text-body text-destructive">
                  {t('purchaseFail')}: {toUserFriendlyMessage(orderMut.error)}
                </p>
              ) : balanceErr ? (
                <p className="pt-2 text-body text-destructive">
                  {t('purchaseFail')}: {balanceErr}
                </p>
              ) : null}

              {/* 协议同意：付费前把两份关键文件摆出来，点得开、看得见 */}
              <p className="mt-3 text-center text-label leading-relaxed text-muted-foreground">
                {t('termsPrefix')}{' '}
                <Link
                  href="/agreement/user-agreement"
                  className="underline underline-offset-2 transition-colors hover:text-foreground"
                >
                  {t('termsUserDoc')}
                </Link>{' '}
                {t('termsConjunction')}{' '}
                <Link
                  href="/vip/refund"
                  className="underline underline-offset-2 transition-colors hover:text-foreground"
                >
                  {t('termsRefundDoc')}
                </Link>
              </p>

              <Button
                className="mt-3 w-full"
                size="lg"
                disabled={orderMut.isPending || balancePending || balanceInsufficient}
                onClick={() => void handleSubscribe(level.id)}
              >
                {(orderMut.isPending || balancePending) && (
                  <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
                )}
                {authReady && !authed ? `${tc('login')} · ${t('subscribe')}` : t('subscribe')}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function VipDetailsPage() {
  // 2026-12-10:原先这里套了一层 <Suspense>。页内已不依赖 useSearchParams,该边界不再
  // 承担 CSR bailout 兜底,反而会让未恢复的兜底 HTML 一直留在页面上。直接渲染。
  return <DetailsContent />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
