// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ai-entry-exempt: 优惠券为空是选择器内联占位,不是整页空态,不需要独立 AI 入口 until 2027-03-08
import { useTt, useI18n } from '@/i18n'
import { View, Text } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import Taro, { useRouter } from '@tarojs/taro'
import { useState, useEffect, useRef } from 'react'
import { getVipOrderPayInfo, type VipPayInfo } from '@ihui/api-client'
import { unwrapApi } from '@/utils/api-bridge'
import { createAlipayMiniappPayment, getWalletBalance, get, post } from '@/api'
import { requestWxPayment, requestAliPayment, type AnyPayParams } from '@/utils/pay'
import ThemeRoot from '@/components/ThemeRoot'
import { onToast } from '@/host/on-toast'
import { createNumberFormatter } from '@ihui/shared/utils/number-format'
import { pad2 } from '@ihui/shared/utils/pad'
import { Button as SharedButton } from '@ihui/ui-native'

type PayMethod = 'wechat' | 'alipay' | 'balance'

interface CouponItem {
  id: string
  title: string
  /** 本单可折减金额（分）。服务端按与核销同一份算法算出，前端只显示 */
  amount: number
  threshold: number
  /** 是否本单可用（门槛不足/不适用范围/已过期都会列出但标 false） */
  usable?: boolean
  /** 不可用原因（服务端已转成中文） */
  reason?: string
}

interface OrderDetailInfo {
  goodsName?: string
  createTime?: string
}

/** GET /orders/:orderNo 回 success({ order })，order 即 orders 原始行；金额字段单位是**分**。 */
interface OrderRow {
  status?: string
  amount?: number
  originalPrice?: number
  discountAmount?: number
  targetTitle?: string | null
  createdAt?: string
  expiresAt?: string | null
}

/** 支付窗口：订单没有落 expires_at 时按"下单后 15 分钟"算（与页面文案一致）。 */
const COUNTDOWN_TOTAL = 15 * 60
const COUNTDOWN_WINDOW_MS = COUNTDOWN_TOTAL * 1000
const priceFmt = createNumberFormatter('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * 金额显示：本页内部一律用**分**运算（orders.amount、券折扣都是分），只有显示时折成元。
 * 改前把分当元直接 format，订单入口（order.amount=3990）会显示成 ¥3,990.00。
 */
const yuan = (fen: number): string => priceFmt.format(fen / 100)

/** ISO 时间 → 「YYYY-MM-DD HH:mm」，取设备本地时区；无值或非法返回空串（调用方渲染 '—'）。 */
function fmtDateTime(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/**
 * 支付截止时刻（毫秒）。优先订单真实 expiresAt，其次 createdAt + 支付窗口；
 * 都取不到（详情还没回来 / 该单不在 orders 表里）才退回"现在 + 窗口"，保证倒计时不会静止。
 */
function resolveDeadline(order?: OrderRow): number {
  const exp = order?.expiresAt ? Date.parse(order.expiresAt) : NaN
  if (Number.isFinite(exp)) return exp
  const created = order?.createdAt ? Date.parse(order.createdAt) : NaN
  if (Number.isFinite(created)) return created + COUNTDOWN_WINDOW_MS
  return Date.now() + COUNTDOWN_WINDOW_MS
}

const METHOD_ICON_COLOR: Record<PayMethod, string> = {
  wechat: 'text-success',
  alipay: 'text-primary',
  balance: 'text-warning',
}

function formatTime(sec: number): string {
  const m = String(Math.max(0, Math.floor(sec / 60))).padStart(2, '0')
  const s = String(Math.max(0, sec % 60)).padStart(2, '0')
  return `${m}:${s}`
}

export default function PayIndex() {
  const { t } = useI18n()
  const tt = useTt()
  const router = useRouter()

  const [orderNo, setOrderNo] = useState('')
  // 应付金额(分)。选券后由 apply-coupon 回填服务端 orders.amount —— 前端不再自己减:
  // 券的门槛、取整、封顶规则都在服务端,本地减出来的数与实际扣款必然分叉。
  const [amount, setAmount] = useState(0)
  // 券前原价(分),用于展示"已优惠 N 元"
  const [originalAmount, setOriginalAmount] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [payMethod, setPayMethod] = useState<PayMethod>('wechat')
  const [balance, setBalance] = useState(0)
  const [coupons, setCoupons] = useState<CouponItem[]>([])
  const [selectedCouponId, setSelectedCouponId] = useState('')
  // 选券落库防重复提交:applyCoupon 是本页唯一的裸异步落库动作(改价 + 核销券),
  // 无守卫时连点券卡片会并发多次 POST,后到的失败响应可能覆盖先到的成功 setAmount。
  const [couponApplying, setCouponApplying] = useState(false)
  const [orderDetail, setOrderDetail] = useState<OrderDetailInfo>({})
  const [remaining, setRemaining] = useState(COUNTDOWN_TOTAL)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  // 截止时刻（毫秒）。倒计时每秒按它重算，而不是"进页面就从 15:00 往下减"——
  // 后者对一张 10 分钟前下的单同样从 15:00 开始，等于把已过的时间还回去。
  const deadlineRef = useRef<number | null>(null)

  const expired = remaining <= 0
  const selectedCoupon = coupons.find((c) => c.id === selectedCouponId)
  // 应付与优惠都以服务端口径为准:amount 是 orders.amount(已是折后),
  // couponDiscount 只是"原价 - 应付"的展示差额,不参与任何金额计算。
  const finalAmount = amount
  const couponDiscount = Math.max(0, originalAmount - amount)
  const balanceInsufficient = balance < finalAmount
  // G-933 冷启动门控用就绪位（见下方 effect 内的 return 说明）
  const { ready } = useAuthReadyGate()

  useEffect(() => {
    const no = router.params.orderNo || ''
    const amt = Number(router.params.amount) || 0
    setOrderNo(no)
    // 入口传参单位不统一（订单行是分、课程购买返回的是元），先按分记着，
    // 详情一到就以服务端 orders.amount（分）覆盖 —— 显示与支付都以它为准。
    setAmount(amt)
    setOriginalAmount(amt)
    if (!no) return
    // G-933：这一支的余额查询需鉴权（miniapp-compat-routes.ts:2247 checkAuth 同一鉴权面），
    // 与 /orders/:no、/pay/coupons/available 三支共用同一个 Promise.all 与同一次状态事务，
    // 拆支会改该页的加载/回填语义 ⇒ 未落定时整支不出门，ready 翻真后本 effect 重跑一次。
    // waitUntilReady 语义等价：只等「判定落定」，不等登录 ⇒ 游客仍会在落定后走一次，终态与改前一致。
    if (!ready) return

    // 先按"进页面起算"兜底，详情回来后再用订单真实时间覆盖（避免详情前倒计时静止）
    deadlineRef.current = Date.now() + COUNTDOWN_WINDOW_MS
    setRemaining(COUNTDOWN_TOTAL)

    Promise.all([
      // 余额：原实现读 `getProfile().balance`，而 GET /user/profile 根本不返回该字段
      // ⇒ balance 恒 0、余额支付永远被判"余额不足"。改走真正的钱包余额端点（单位：元）。
      getWalletBalance().catch(() => null),
      // 订单详情：原路径 `/vip/order/:no` 后端不存在（只有 `/vip/order/:no/payinfo`）
      // ⇒ 商品名、下单时间永远为空，倒计时也拿不到真实时间。改用通用订单详情（仅本人或管理员可读）。
      get<{ order: OrderRow }>(`/orders/${no}`).catch(() => null),
      get<{ items: CouponItem[] } | CouponItem[]>('/pay/coupons/available', { amount: amt }).catch(
        () => null,
      ),
    ])
      .then(([wallet, orderRes, couponRes]) => {
        // 钱包余额 getBalance → user_margins.token_quantity，单位就是**分**
        // （充值回调 rechargeToken(order.amount) 落的是订单分金额、赠送按分入账，
        //  见 services/order-service.ts 的 rechargeIfTokenOrder / creditTopupBonus），
        // 与本页订单金额同尺度，直接比较，不要再乘 100。
        if (wallet && typeof wallet.availableCents === 'number') {
          setBalance(wallet.availableCents)
        }
        const order = orderRes?.order
        if (order) {
          if (typeof order.amount === 'number' && order.amount > 0) setAmount(order.amount)
          // 原价基准：有 original_price 用它，否则用「现价 + 已折减」还原存量单（下单时该列落 0）
          const base =
            typeof order.originalPrice === 'number' && order.originalPrice > 0
              ? order.originalPrice
              : (order.amount ?? 0) + Math.max(0, order.discountAmount ?? 0)
          if (base > 0) setOriginalAmount(base)
          setOrderDetail({
            goodsName: order.targetTitle ?? undefined,
            createTime: fmtDateTime(order.createdAt),
          })
        }
        if (couponRes) {
          const list = Array.isArray(couponRes) ? couponRes : couponRes.items || []
          setCoupons(list)
        }
        deadlineRef.current = resolveDeadline(order)
        setRemaining(Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000)))
      })
      .catch(() => {
        /* 三个子请求已各自兜底;渲染回调异常不应产生未处理的拒绝 */
      })

    timerRef.current = setInterval(() => {
      const deadline = deadlineRef.current
      // 截止时刻还没定（详情未到）就保持初值，别把"还没取到"显示成已超时
      if (deadline === null) return
      setRemaining(Math.max(0, Math.round((deadline - Date.now()) / 1000)))
    }, 1000)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [router.params.orderNo, router.params.amount, ready])

  const onSelectMethod = (m: PayMethod) => {
    if (m === 'balance' && balanceInsufficient) {
      onToast(tt('pay.balanceInsufficient', '余额不足,请充值'), { kind: 'info' })
      return
    }
    setPayMethod(m)
  }

  /**
   * 选券必须落到订单上：服务端改价 + 核销券，返回的 amount 才是真正要付的钱。
   * 改前只 setSelectedCouponId，实付金额一分没变（券形同虚设）。
   */
  const applyCoupon = async (id: string) => {
    if (!orderNo) {
      onToast(t('pay.orderAbnormal'), { kind: 'info' })
      return
    }
    // in-flight 守卫:请求未返回前忽略重复选券,避免并发改价相互覆盖
    if (couponApplying) return
    setCouponApplying(true)
    try {
      const res = await post<{ amount: number; originalPrice: number; discountAmount: number }>(
        `/orders/${encodeURIComponent(orderNo)}/apply-coupon`,
        { userCouponId: id || null },
      )
      setAmount(res.amount)
      if (res.originalPrice > 0) setOriginalAmount(res.originalPrice)
      setSelectedCouponId(id)
    } catch {
      // 失败原因已由 unwrapApi 统一 toast（门槛不足/已使用/已过期…），不再叠一条通用文案
    } finally {
      setCouponApplying(false)
    }
  }

  const onSelectCoupon = () => {
    // 只列本单可用的券：门槛不足/不适用的券选下去必然报错，列出来只会误导
    const usable = coupons.filter((c) => c.usable !== false)
    if (usable.length === 0) {
      onToast(tt('pay.noCoupon', '暂无可用优惠券'), { kind: 'info' })
      return
    }
    const items = [
      { name: tt('pay.couponNone', '不使用优惠券'), id: '' },
      ...usable.map((c) => ({ name: `${c.title} (-¥${yuan(c.amount)})`, id: c.id })),
    ]
    Taro.showActionSheet({
      itemList: items.map((i) => i.name),
      success: (res) => {
        void applyCoupon(items[res.tapIndex]?.id ?? '')
      },
    })
  }

  const goRecharge = () => Taro.navigateTo({ url: '/pkg-shop/purchase/index' })

  const onPay = async () => {
    if (!orderNo) {
      onToast(t('pay.orderAbnormal'), { kind: 'info' })
      return
    }
    if (expired) {
      onToast(tt('pay.orderExpired', '订单已超时,请重新下单'), { kind: 'error' })
      return
    }
    if (submitting) return
    setSubmitting(true)
    try {
      if (payMethod === 'balance') {
        const res = await post<{ paid?: boolean; activated?: boolean; warning?: string }>(
          '/pay/balance',
          { orderNo },
        )
        // 余额已扣、订单已结清，但权益发放失败：如实告知而不是谎报成功。
        // 钱已付出不可回滚，所以仍跳结果页（订单确实已支付），只是提示用户联系客服。
        if (res?.activated === false) {
          onToast(res.warning || tt('pay.activateDelayed', '权益发放延迟，请联系客服'), {
            kind: 'info',
          })
        }
        Taro.redirectTo({ url: `/pkg-shop/pay/result/index?orderNo=${orderNo}&status=paid` })
        return
      }
      if (payMethod === 'alipay') {
        const res = await createAlipayMiniappPayment({
          // 服务端 /payments/alipay/miniapp/create 收「元」（payment-gateway.ts 内 round(元*100)），
          // 而 finalAmount 是 orders.amount（分），此处必须转元，否则实付放大 100 倍。
          amount: finalAmount / 100,
          subject: orderDetail.goodsName || tt('pay.vipSubscription', '会员订阅'),
        })
        if (!res.tradeNo) {
          onToast(tt('pay.configNotReady', '支付宝支付配置未就绪'), { kind: 'error' })
          return
        }
        try {
          await requestAliPayment({ tradeNO: res.tradeNo } as AnyPayParams)
          Taro.redirectTo({
            url: `/pkg-shop/pay/result/index?orderNo=${res.outTradeNo}&status=paid`,
          })
        } catch {
          Taro.redirectTo({
            url: `/pkg-shop/pay/result/index?orderNo=${res.outTradeNo}&status=failed`,
          })
        }
        return
      }
      const res = await unwrapApi(getVipOrderPayInfo(orderNo))
      if (res.status === 'paid') {
        Taro.redirectTo({ url: `/pkg-shop/pay/result/index?orderNo=${orderNo}&status=paid` })
        return
      }
      if (!res.payInfo) {
        onToast(t('pay.missingParams'), { kind: 'error' })
        return
      }
      await dispatchPay(res.payInfo, orderNo)
    } catch (err) {
      // unwrapApi 已 toast 过后端给的具体原因（余额不足 / 订单已超时 / 状态已变更），
      // 这里再弹一条"操作失败"只会把它盖掉；只有拿不到原因的异常才兜一条通用文案。
      const msg = err instanceof Error ? err.message : ''
      if (!msg) onToast(t('common.failed'), { kind: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  async function dispatchPay(payInfo: VipPayInfo, no: string) {
    if (
      payInfo.method === 'jsapi' &&
      payInfo.timeStamp &&
      payInfo.nonceStr &&
      payInfo.package &&
      payInfo.signType &&
      payInfo.paySign
    ) {
      // 必须等微信收银台回来再复位 submitting:原实现 fire-and-forget,
      // onPay 的 finally 在支付弹窗还开着时就把按钮放回去 ⇒ 连点会重复拉起支付。
      await requestWxPayment(payInfo as AnyPayParams)
        .then(() =>
          Taro.redirectTo({ url: `/pkg-shop/pay/result/index?orderNo=${no}&status=paid` }),
        )
        .catch(() =>
          Taro.redirectTo({ url: `/pkg-shop/pay/result/index?orderNo=${no}&status=failed` }),
        )
      return
    }
    if (payInfo.method === 'h5' && payInfo.h5Url && process.env.TARO_ENV === 'h5') {
      window.location.href = payInfo.h5Url
      return
    }
    if (payInfo.method === 'native') {
      onToast(t('pay.useWechatScan'), { kind: 'info' })
      return
    }
    if (payInfo.mock && payInfo.error) {
      onToast(t('pay.configNotReady'), { kind: 'error' })
    }
    Taro.redirectTo({ url: `/pkg-shop/pay/result/index?orderNo=${no}` })
  }

  // 无单号必须一起禁用:从某些入口(如学习页的支付弹窗)进来时没有 orderNo,
  // 原实现按钮照常可点,用户点下去才得到一句"订单异常",且页面照常渲染金额与订单卡片。
  const payDisabled =
    submitting || expired || !orderNo || (payMethod === 'balance' && balanceInsufficient)

  const methodBase = 'py-method'
  const methodActive = 'py-method--active'
  const radioBase = 'py-radio'
  const radioOn = 'py-radio--on'

  return (
    <ThemeRoot>
      <View className="py-page">
        <View className={`py-countdown${expired ? ' py-countdown--expired' : ''}`}>
          <Text className="py-countdown-text">
            {!orderNo
              ? tt('pay.orderAbnormal', '订单异常')
              : expired
                ? tt('pay.orderExpired', '订单已超时')
                : t('pay.countdownTip', { time: formatTime(remaining) })}
          </Text>
        </View>

        <View className="py-amount-card">
          <Text className="py-amount-label">{t('pay.orderAmount')}</Text>
          <Text className="py-amount-value">¥{yuan(finalAmount)}</Text>
          {couponDiscount > 0 && (
            <Text className="py-amount-discount">
              {t('pay.couponSaved', { n: yuan(couponDiscount) })}
            </Text>
          )}
        </View>

        <View className="py-order-card">
          <View className="py-order-row">
            <Text className="py-order-label">{tt('pay.orderNo', '订单号')}</Text>
            <Text className="py-order-value">{orderNo || '—'}</Text>
          </View>
          <View className="py-order-row">
            <Text className="py-order-label">{tt('pay.goodsName', '商品名称')}</Text>
            <Text className="py-order-value">
              {orderDetail.goodsName || tt('pay.vipSubscription', '会员订阅')}
            </Text>
          </View>
          <View className="py-order-row">
            <Text className="py-order-label">{tt('pay.createTime', '下单时间')}</Text>
            <Text className="py-order-value">{orderDetail.createTime || '—'}</Text>
          </View>
        </View>

        <View className="py-method-card">
          <Text className="py-section-title">{t('pay.selectMethod')}</Text>

          <SharedButton
            variant="bare"
            className={`${methodBase}${payMethod === 'wechat' ? ` ${methodActive}` : ''}`}
            hoverClass="opacity-60"
            onClick={() => onSelectMethod('wechat')}
          >
            <View className={`py-method-icon ${METHOD_ICON_COLOR.wechat}`}>
              {tt('pay.wechat', '微')}
            </View>
            <View className="py-method-body">
              <Text className="py-method-name">{t('pay.wechat')}</Text>
            </View>
            <View className={`${radioBase}${payMethod === 'wechat' ? ` ${radioOn}` : ''}`}>
              {payMethod === 'wechat' && (
                <LineIcon name="check" size={24} color="var(--color-cta-foreground)" />
              )}
            </View>
          </SharedButton>

          <SharedButton
            variant="bare"
            className={`${methodBase}${payMethod === 'alipay' ? ` ${methodActive}` : ''}`}
            hoverClass="opacity-60"
            onClick={() => onSelectMethod('alipay')}
          >
            <View className={`py-method-icon ${METHOD_ICON_COLOR.alipay}`}>
              {tt('pay.alipay', '支')}
            </View>
            <View className="py-method-body">
              <Text className="py-method-name">{tt('pay.alipay', '支付宝')}</Text>
            </View>
            <View className={`${radioBase}${payMethod === 'alipay' ? ` ${radioOn}` : ''}`}>
              {payMethod === 'alipay' && (
                <LineIcon name="check" size={24} color="var(--color-cta-foreground)" />
              )}
            </View>
          </SharedButton>

          <SharedButton
            variant="bare"
            className={`${methodBase}${payMethod === 'balance' ? ` ${methodActive}` : ''}`}
            hoverClass="opacity-60"
            onClick={() => onSelectMethod('balance')}
          >
            <View className={`py-method-icon ${METHOD_ICON_COLOR.balance}`}>
              {tt('pay.balance', '余')}
            </View>
            <View className="py-method-body">
              <Text className="py-method-name">{tt('pay.balance', '余额支付')}</Text>
              <Text className="py-method-sub">
                {t('pay.balanceAmount', { n: yuan(balance) })}
                {balanceInsufficient
                  ? ` · ${tt('pay.balanceInsufficient', '余额不足,请充值')}`
                  : ''}
              </Text>
            </View>
            {balanceInsufficient ? (
              <SharedButton
                variant="bare"
                className="py-recharge-link"
                hoverClass="opacity-60"
                onClick={(e) => {
                  e.stopPropagation()
                  goRecharge()
                }}
              >
                {tt('pay.recharge', '充值')}
              </SharedButton>
            ) : (
              <View className={`${radioBase}${payMethod === 'balance' ? ` ${radioOn}` : ''}`}>
                {payMethod === 'balance' && (
                  <LineIcon name="check" size={24} color="var(--color-cta-foreground)" />
                )}
              </View>
            )}
          </SharedButton>
        </View>

        <SharedButton
          variant="bare"
          className="py-coupon-card"
          hoverClass="opacity-60"
          onClick={onSelectCoupon}
        >
          <Text className="py-coupon-label">{tt('pay.coupon', '优惠券')}</Text>
          <View className="py-coupon-right">
            {selectedCoupon ? (
              <Text className="py-coupon-value">-¥{yuan(selectedCoupon.amount)}</Text>
            ) : (
              <Text className="py-coupon-placeholder">
                {coupons.length > 0
                  ? t('pay.couponAvailable', { n: coupons.length })
                  : tt('pay.noCoupon', '暂无可用优惠券')}
              </Text>
            )}
            <LineIcon
              name="chevron-right"
              size={24}
              color="var(--color-muted-foreground)"
              className="py-coupon-arrow"
            />
          </View>
        </SharedButton>

        <SharedButton
          variant="bare"
          hoverClass="opacity-60"
          className={`py-submit${payDisabled ? ' py-submit--disabled' : ''}`}
          loading={submitting}
          disabled={payDisabled}
          onClick={onPay}
        >
          {expired
            ? tt('pay.orderExpired', '订单已超时')
            : `${t('pay.confirm')} ¥${yuan(finalAmount)}`}
        </SharedButton>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
