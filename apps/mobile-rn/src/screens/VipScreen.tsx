// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { QrCode } from 'lucide-react-native'
import { tokens } from '../theme/active-tokens'
import {
  checkPaymentStatus,
  fetchApi,
  getMembershipInfo,
  getVipLevels,
  type MembershipInfo,
  type VipLevel,
} from '@ihui/api-client'
import {
  CategoryMenu,
  VipScreen as SharedVipScreen,
  type VipLevelItem2,
  type VipMembershipInfo,
  scaleText,
} from '@ihui/rn-app'
import { resolveVipIndexFeatures } from '@ihui/rn-app/features/vip/view-model'
import { apiFailureToText } from '@ihui/shared/utils'
import { vipBenefitLabel } from '@ihui/shared/constants'
import { formatDateOnly } from '@ihui/shared/utils/date-utils'
import { BottomPopup } from '../components/BottomPopup'
import { appAlert, BottomPops } from '../components/BottomPops'
import { PurchaseNoticePopUp } from '../components/PurchaseNoticePopUp'
import { IntroducePopup } from '../components/IntroducePopup'
import { createVipWechatOrder, isWeChatInstalled, openVipWechatPayment } from '../lib/wechat-pay'
import { useI18n, t as tStatic } from '../i18n'
import { useRefreshOnFocus } from '../hooks'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { navigateAfterVipPay } from '../navigation/vip-pay-exit'
import { rpx } from '../utils/rpx'

import { rnType, FONT_WEIGHTS, rnRadius, taroSpacing, rnSpacing } from '@ihui/design-tokens'
import { useHostPorts } from '../host/use-host-ports'
import { Tappable, openExternal } from '@ihui/ui-native'
import { formatPrice, formatPriceCny } from '@ihui/shared/utils/format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 接口 benefits 实返数组(字符串或 { name } 对象);api-client 声明为 Record 属历史漂移,
 * 契约 VipLevelItem2.benefits 已同步收成 string[] ⇒ 端内在此归一。取不到/非数组一律返回空,
 * 共享屏按「无权益数据」处理,不造词。
 */
/**
 * BUG-64:后端 POST /api/orders 的 createOrderSchema 必填 `orderType`(z.string()),
 * 且 resolveOrderAmount 对 orderType='2' 反查 VIP 等级真实价格(不传金额时由服务端补齐)。
 * packages/api-client 的 createOrder 入参是 `type: OrderType` 且直接 JSON.stringify 成 body,
 * 字段名与值都与后端不符(旧调用 createOrder({type:'vip'}) 必 400)。
 * 该共享端点属本组范围外(见「范围外待转派」),故本屏按后端契约直接下单。
 */
function createVipOrder(targetId: string) {
  return fetchApi<{ orderNo: string; payAmount: number }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({ orderType: '2', targetId }),
  })
}

/** 余额支付：与小程序 /pay/balance 同一服务端事务（扣款 + 结清 + 激活 VIP） */
function payVipOrderWithBalance(orderNo: string) {
  return fetchApi<{ paid: boolean; orderNo: string; activated?: boolean; warning?: string }>(
    '/api/pay/balance',
    { method: 'POST', body: JSON.stringify({ orderNo }) },
  )
}

function normalizeBenefits(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const item of raw) {
    if (typeof item === 'string') {
      // 2026-11-26 修:数据库 vip_levels.benefits 存的是英文 key(unlimitedChat /
      // testPaymentFlow …),接口原样下发,此前直接当标题渲染 ⇒「权益详情」露出裸键名。
      // 中文标签统一走共享层 VIP_BENEFIT_LABELS;未知 key 原样返回,不造词。
      if (item.trim()) out.push(vipBenefitLabel(item))
      continue
    }
    if (item && typeof item === 'object') {
      const name = (item as { name?: unknown }).name
      if (typeof name === 'string' && name.trim()) out.push(vipBenefitLabel(name))
    }
  }
  return out
}

function toVipLevel(l: VipLevel): VipLevelItem2 {
  return {
    id: l.id,
    levelName: l.levelName,
    levelValue: l.levelValue,
    price: l.price,
    durationDays: l.durationDays,
    status: l.status,
    benefits: normalizeBenefits(l.benefits),
  }
}

function toVipMembership(m: MembershipInfo): VipMembershipInfo {
  return {
    isActive: m.isActive,
    level: m.level,
    levelName: m.levelName,
    expireTime: formatDateOnly(m.expireTime ?? ''),
    daysRemaining: m.daysRemaining,
  }
}

/** 价格档位 Tab(对齐 Uniapp introduce-popup/index.vue 行 26-35 tab-container) */
type PlanTab = 'continuous' | 'monthly'

/**
 * 价格档位(对齐 Uniapp productList 结构)。
 * amount/defAmount 单位:分(对齐 Uniapp amount/100 显示逻辑)。
 */
interface PricePlan {
  id: string
  tab: PlanTab
  cycle: string
  discount?: string
  trial?: string
  amount: number
  defAmount: number
  detail: string
  durationDays: number
  /** 后端 VIP 等级 id；小程序 JSAPI 下单 POST /vip/order 必传 */
  vipLevelId: string
}

/**
 * 连续包月折扣率：当前没有自动续费/免密代扣资质，POST /vip/order 只按原价收款，
 * 所以这里不做任何折扣（原来的 8 折是空壳价：页面显示 ¥55.2、实付 ¥69，属于虚假优惠）。
 * 等支付资质落地、折扣真正写进下单接口后，再调回小于 1 的值。
 */
const CONTINUOUS_DISCOUNT_RATE = 1

/**
 * 根据 durationDays 生成周期标签(对齐 Uniapp 周期命名)。
 */
function cycleLabel(days: number, t: (k: string) => string): string {
  if (days <= 31) return t('vip.month')
  if (days <= 93) return t('vip.quarter')
  if (days <= 186) return t('vip.halfYear')
  return t('vip.year')
}

/**
 * 根据 durationDays 生成详情文案。
 */
/**
 * 根据 durationDays 生成详情文案。
 * tr 由调用方注入:模块顶层函数不得直接吃 t(求值/调用虽在运行期,但该标识符在本作用域不存在)。
 */
function detailText(
  days: number,
  continuous: boolean,
  tr: (k: string, v?: Record<string, string | number>) => string,
): string {
  if (continuous) {
    if (days <= 31) return tr('vip.renewM')
    if (days <= 93) return tr('vip.renewQ')
    return tr('vip.renewY')
  }
  return tr('vip.onceN', { n: days })
}

/**
 * 从 getVipLevels() 返回数据动态生成价格档位(对齐 Uniapp getvipPrice 个性化定价)。
 * 每个 VipLevel 生成 2 条:连续(折扣价)+ 按月(原价)。
 */
function buildPricePlans(
  levels: readonly VipLevel[],
  t: (k: string, v?: Record<string, string | number>) => string,
): PricePlan[] {
  if (levels.length === 0) return []
  const plans: PricePlan[] = []
  for (const lv of levels) {
    if (lv.status !== 1) continue
    const baseAmount = lv.price
    const defAmount = baseAmount
    const contAmount = Math.round(baseAmount * CONTINUOUS_DISCOUNT_RATE)
    const cycle = cycleLabel(lv.durationDays, t)
    // 连续订阅档(折扣价)
    plans.push({
      id: `cont-${lv.id}`,
      tab: 'continuous',
      cycle: t('vip.continuous', { c: cycle }),
      discount:
        CONTINUOUS_DISCOUNT_RATE < 1
          ? t('vip.discountN', { n: Math.round(CONTINUOUS_DISCOUNT_RATE * 10) })
          : undefined,
      trial: lv.durationDays >= 365 ? t('vip.trial7') : undefined,
      amount: contAmount,
      defAmount,
      detail: detailText(lv.durationDays, true, t),
      durationDays: lv.durationDays,
      vipLevelId: lv.id,
    })
    // 按月购买档(原价)
    // 2026-12-11 真机:原来只按 durationDays 推断档名(30→月度会员/93→季度会员/其余→年度会员),
    // 后端 levelName(创作者版·年付 / 专业版·年付 / 操盘手·年付)被整个丢掉 —— 三个 365 天的档
    // 在价格表里全叫「年度会员」,¥699 / ¥1699 / ¥3980 差着两三倍价格却长得一模一样。
    // 档名以后端 levelName 为唯一真相源,取不到才回落天数推断。
    const backendName = lv.levelName?.trim()
    const monthlyCycle = backendName
      ? backendName
      : lv.durationDays <= 31
        ? t('vip.lvMonth')
        : lv.durationDays <= 93
          ? t('vip.lvQuarter')
          : t('vip.lvYear')
    plans.push({
      id: `month-${lv.id}`,
      tab: 'monthly',
      cycle: monthlyCycle,
      discount: lv.firstPurchaseDiscountBps
        ? `首单 ${((10000 - lv.firstPurchaseDiscountBps) / 1000).toFixed(1).replace('.0', '')} 折`
        : lv.renewalDiscountBps
          ? `续费 ${((10000 - lv.renewalDiscountBps) / 1000).toFixed(1).replace('.0', '')} 折`
          : undefined,
      amount: baseAmount,
      defAmount,
      detail: detailText(lv.durationDays, false, t),
      durationDays: lv.durationDays,
      vipLevelId: lv.id,
    })
  }
  return plans
}

const TABS: readonly { key: PlanTab; labelKey: string }[] = [
  // 「连续包月(8 折)」Tab 已撤：没有免密代扣资质，后端只按原价收款，留着就是虚假优惠。
  // 等自动续费资质落地再恢复(恢复时把 CONTINUOUS_DISCOUNT_RATE 与 POST /vip/order 一起改)。
  { key: 'monthly', labelKey: 'vipScreen.plans.monthly' },
]

export function VipScreen() {
  const { onNavigate, onToast } = useHostPorts()
  const { t } = useI18n()
  // i18n 缺失键回落(特权列表文案与小程序同源)
  const tt = useCallback(
    (key: string, fallback: string) => {
      const value = t(key as never) as string
      return value === key ? fallback : value
    },
    [t],
  )
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  // route.params.type 五分支驱动(对齐 Uniapp vip_info/index.vue onLoad 行 58-76)
  const route = useRoute<RouteProp<RootStackParamList, 'Vip'>>()
  const routeType = route.params?.type
  const [levels, setLevels] = useState<VipLevelItem2[]>([])
  // 体验档(¥19.9)单独存一份:不进正式价格卡,只供顶部新客入口直达(与 Web 端同口径)
  const [experienceLevel, setExperienceLevel] = useState<VipLevel | null>(null)
  const [membership, setMembership] = useState<VipMembershipInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [purchasingId, setPurchasingId] = useState<string | null>(null)
  // 余额支付与微信支付分开记在途档位：两枚按钮互斥，但状态不能互相污染
  const [balancePurchasingId, setBalancePurchasingId] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  // 动态价格档位(从 getVipLevels 生成,对齐 Uniapp getvipPrice 个性化定价)
  const [pricePlans, setPricePlans] = useState<PricePlan[]>([])
  // VIP 权益介绍弹窗(首次进入自动展示,关闭后本次会话不再弹出)
  const [introVisible, setIntroVisible] = useState(false)
  const [introShown, setIntroShown] = useState(false)
  // VIP 等级介绍弹窗(H18,复刻 Uniapp vip_info/index.vue 的 introduce-popup levelIndex 变体)
  const [levelIntroVisible, setLevelIntroVisible] = useState(false)
  // 3 个未触发变体(复刻 Uniapp vip_info/index.vue 行 59-71 触发入口)
  const [introIndexVisible, setIntroIndexVisible] = useState(false)
  const [introIndexsVisible, setIntroIndexsVisible] = useState(false)
  const [privateAdvisoryVisible, setPrivateAdvisoryVisible] = useState(false)
  // BottomPopup 支付弹窗(行 6/127 BottomPopup 组件)
  const [bottomPopupVisible, setBottomPopupVisible] = useState(false)
  // 价格档位 Tab(对齐 Uniapp introduce-popup/index.vue 行 26-35)
  const [planTab, setPlanTab] = useState<PlanTab>('monthly')
  // 私董会服务弹窗(对齐 Uniapp privateAdvisory.vue 行 100-114 名片二维码弹窗)
  const [servicePopupVisible, setServicePopupVisible] = useState(false)

  /**
   * 等级介绍弹层的数据必须来自真实等级接口，不能再用 10 条写死的 i18n 键：
   * 语言包删键后那 10 条会直接回显 `introducePopup.levelIndex.lv*`，而且数据库里
   * 实际有几档、每档叫什么、有哪些权益都无法从写死文案里反映出来。
   * 这里按 levelValue 升序拼成「Lv.N 名称：权益1、权益2」，空权益只显示等级名。
   */
  const levelIntroBenefits = useMemo(
    () =>
      [...levels]
        .sort((a, b) => a.levelValue - b.levelValue)
        .map((level) => {
          const title = `Lv.${level.levelValue} ${level.levelName || ''}`.trim()
          const benefits = level.benefits?.filter(Boolean) ?? []
          return benefits.length > 0 ? `${title}：${benefits.join('、')}` : title
        }),
    [levels],
  )

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true)
      else setLoading(true)
      setError('')
      const [levelsRes, membershipRes] = await Promise.all([getVipLevels(), getMembershipInfo()])
      if (levelsRes.success) {
        // 2026-12-10 与 Web 端同口径:体验档(¥19.9)只走顶部新客入口、0.01 测试档只供
        // 内部验收,两者都不进正式价格卡 —— 否则用户会在价格表里看到「1 分钱档」,
        // 直接怀疑整张价格表的诚意。
        const sellable = levelsRes.data.items.filter((l) => !/体验|测试/.test(l.levelName))
        const experience =
          levelsRes.data.items.find((l) => l.status === 1 && /体验/.test(l.levelName)) ?? null
        setExperienceLevel(experience)
        const mapped = sellable.map(toVipLevel)
        setLevels(mapped)
        // 从 VipLevel 动态生成价格档位(对齐 Uniapp getvipPrice 个性化定价)
        setPricePlans(buildPricePlans(sellable, t))
      } else {
        setError(apiFailureToText(levelsRes, t('vip.loadFailed')))
      }
      if (membershipRes.success && membershipRes.data)
        setMembership(toVipMembership(membershipRes.data))
      setLoading(false)
      setRefreshing(false)
    },
    [t],
  )

  // route.params.type 五分支(对齐 Uniapp vip_info/index.vue onLoad 行 58-76):
  // - 'IntroducePopups'  → 操盘手(IntroducePopups,indexs 变体,按 uuid 取价)
  // - 'IntroducePopups1' → 操盘手(IntroducePopups,indexs 变体,按 token 取价;RN 端取价逻辑合一,行为等价)
  // - 'IntroducePopup'   → 会员权益(IntroducePopup,index 变体)
  // - 'PrivateAdvisory'  → 私事会权益(PrivateAdvisory,privateAdvisory 变体)
  // - 'levelPopup'       → 会员等级介绍(levelPopup,levelIndex 变体)
  // 历史端各分支还会改导航栏标题(操盘手/会员权益/私事会权益/会员等级介绍),
  // RN 端 RootStack 全局 headerShown:false 无导航标题,故不做标题切换。
  useEffect(() => {
    void load()
    if (routeType === 'IntroducePopup') {
      setIntroIndexVisible(true)
      return undefined
    }
    if (routeType === 'IntroducePopups' || routeType === 'IntroducePopups1') {
      setIntroIndexsVisible(true)
      return undefined
    }
    if (routeType === 'PrivateAdvisory') {
      setPrivateAdvisoryVisible(true)
      return undefined
    }
    if (routeType === 'levelPopup') {
      setLevelIntroVisible(true)
      return undefined
    }
    // 无 type 参数:保留既有默认行为(首次进入自动展示 VIP 等级介绍弹窗)
    const timer = setTimeout(() => setLevelIntroVisible(true), 500)
    return () => clearTimeout(timer)
  }, [load, routeType])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新;首屏与弹窗分支由上面的 useEffect 负责)
  useRefreshOnFocus(load)

  const onPurchase = async (level: VipLevelItem2) => {
    setPurchasingId(level.id)
    setToast('')
    try {
      const res = await createVipOrder(level.id)
      if (res.success) {
        setToast(t('vip.orderCreated', { orderNo: res.data.orderNo }))
        // 订单创建成功后弹出购买须知,引导用户完成支付
        if (!introShown) {
          setIntroVisible(true)
          setIntroShown(true)
        }
      } else {
        setToast(res.error || t('vip.purchaseFailed'))
      }
    } catch {
      setToast(t('vip.purchaseFailed'))
    } finally {
      setPurchasingId(null)
    }
  }

  /** 余额支付：下单 → /pay/balance 单事务扣款并激活，不经过微信 SDK */
  const onBalancePurchase = async (level: VipLevelItem2) => {
    setBalancePurchasingId(level.id)
    setToast('')
    try {
      const created = await createVipOrder(level.id)
      if (!created.success) {
        setToast(created.error || t('vip.purchaseFailed'))
        return
      }
      const paid = await payVipOrderWithBalance(created.data.orderNo)
      if (!paid.success) {
        setToast(paid.error || t('vip.purchaseFailed'))
        return
      }
      if (paid.data.activated === false) {
        setToast(paid.data.warning || t('vip.purchaseFailed'))
      } else {
        setToast(t('vip.balancePaid', { orderNo: created.data.orderNo }))
      }
      await load(true)
    } catch {
      setToast(t('vip.purchaseFailed'))
    } finally {
      setBalancePurchasingId(null)
    }
  }

  // 从介绍弹窗(index/indexs/privateAdvisory)跳转到等级弹窗
  // 对齐 Uniapp vip_info/index.vue 行 112-120 handleOpenLevelPopup:
  // 隐藏当前介绍弹窗 → 显示会员等级介绍弹窗
  const openLevelFromIntro = useCallback(() => {
    setIntroIndexVisible(false)
    setIntroIndexsVisible(false)
    setPrivateAdvisoryVisible(false)
    setLevelIntroVisible(true)
  }, [])

  // 从等级弹窗跳转到支付弹窗
  // 对齐 Uniapp vip_info/index.vue 行 127-140 handleOpenPaymentPopup:
  // 关闭介绍/等级弹窗 → 显示 BottomPopup 支付弹窗
  const openPaymentFromLevel = useCallback(() => {
    setLevelIntroVisible(false)
    setBottomPopupVisible(true)
  }, [])

  // BottomPopup 确认 → 调 createVipOrder(后端 createOrderSchema 契约,见本文件 BUG-64 注)
  const onBottomPopupConfirm = useCallback(
    async (levelId: string) => {
      setBottomPopupVisible(false)
      setToast('')
      try {
        const res = await createVipOrder(levelId)
        if (res.success) {
          setToast(t('vip.orderCreated', { orderNo: res.data.orderNo }))
        } else {
          setToast(res.error || t('vip.purchaseFailed'))
        }
      } catch {
        setToast(t('vip.purchaseFailed'))
      }
    },
    [t],
  )

  // pay() 支付逻辑(对齐 Uniapp introduce-popup/index.vue 行 170 pay 函数)
  // P1: 接入微信 APP 支付 SDK(createWechatAppPayment → openWeChatPayment → checkPaymentStatus)
  const pay = useCallback(
    async (plan: PricePlan) => {
      const amountYuan = formatPrice(plan.amount)
      appAlert(
        t('vipScreen.pay.title'),
        t('vipScreen.pay.message', { amount: amountYuan, name: plan.cycle }),
        [
          { text: t('vipScreen.pay.cancel'), style: 'cancel' },
          {
            text: t('vipScreen.pay.confirm'),
            onPress: async () => {
              setToast('')
              setPurchasingId(plan.id)
              try {
                // 1. 检查微信客户端是否安装
                const installed = await isWeChatInstalled()
                if (!installed) {
                  setToast(t('payment.wechatNotInstalled'))
                  setPurchasingId(null)
                  return
                }

                // 2. 创建 VIP 支付订单：小程序走 JSAPI，RN 走 APP 支付
                const payRes = await createVipWechatOrder({
                  levelId: plan.vipLevelId,
                  amount: plan.amount,
                  description: plan.cycle,
                })
                if (!payRes.success || !payRes.data) {
                  setToast(payRes.error || t('vipScreen.pay.failed'))
                  setPurchasingId(null)
                  return
                }

                // 3. mock 模式(DEV 环境无微信支付配置):提示 native unavailable
                if (payRes.data.mock) {
                  setToast(t('payment.nativeUnavailable'))
                  setPurchasingId(null)
                  return
                }

                // 4. 调起支付：小程序 wx.requestPayment，RN 原生 SDK
                if (!payRes.data.prepayData && !payRes.data.payInfo) {
                  setToast(t('payment.nativeUnavailable'))
                  setPurchasingId(null)
                  return
                }
                const paySuccess = await openVipWechatPayment(payRes.data)
                if (!paySuccess) {
                  // 用户取消支付
                  setToast(t('payment.payCancelled'))
                  setPurchasingId(null)
                  return
                }

                // 5. 只有后端确认已支付才展示成功
                const orderNo = payRes.data.outTradeNo
                if (!orderNo) {
                  setToast(t('vipScreen.payFailed'))
                  return
                }
                const statusRes = await checkPaymentStatus(orderNo)
                if (!statusRes.success || !statusRes.data?.paid) {
                  setToast(t('vipScreen.payFailed'))
                  return
                }
                // nav-B:支付成功统一落支付结果页(replace:不可回退到已支付的待付页);
                // 取消/未确认支付留在本页,仅提示,不产生跳转
                navigateAfterVipPay(orderNo, onNavigate)
              } catch (err) {
                const errMsg = err instanceof Error ? err.message : String(err)
                if (errMsg === 'WECHAT_NOT_INSTALLED') {
                  setToast(t('payment.wechatNotInstalled'))
                } else if (errMsg === 'WECHAT_NATIVE_UNAVAILABLE') {
                  setToast(t('payment.nativeUnavailable'))
                } else {
                  setToast(t('payment.payFailed'))
                }
              } finally {
                setPurchasingId(null)
              }
            },
          },
        ],
      )
    },
    [t, onNavigate],
  )

  // indexs 变体「加入我们」:直接拉起支付
  // 对齐 Uniapp introduce-popup/indexs.vue 行 149-171 handleOpen →
  // pay("", dataInfo.amount, dataInfo.id, 1, 2)(操盘手个性化定价直接支付,不开等级弹窗);
  // RN 端暂以最高档位 plan 替代操盘手专属 SKU,待后端补 getvipPrice 接口后替换
  const payTopPlanFromIndexs = useCallback(() => {
    const topPlan = [...pricePlans].sort((a, b) => b.amount - a.amount)[0]
    if (topPlan) {
      setIntroIndexsVisible(false)
      void pay(topPlan)
    }
  }, [pay, pricePlans])

  // 私董会"加入我们" → 打开名片二维码服务弹窗
  // 对齐 Uniapp privateAdvisory.vue 行 84/180-182 showServicePopup
  const openServicePopup = useCallback(() => {
    setPrivateAdvisoryVisible(false)
    setServicePopupVisible(true)
  }, [])

  const filteredPlans = pricePlans.filter((p) => p.tab === planTab)

  /**
   * 权益卡条目:各等级 benefits 的并集去重(接口按等级下发,共享屏只收一份清单);
   * 标题即接口文案本身,不另造词。全部等级都没有 benefits ⇒ 空数组 ⇒ 共享屏不渲染该区。
   */
  const benefitItems = useMemo(() => {
    const seen = new Set<string>()
    const items: { key: string; title: string }[] = []
    for (const level of levels) {
      for (const title of level.benefits ?? []) {
        if (seen.has(title)) continue
        seen.add(title)
        items.push({ key: title, title })
      }
    }
    return items
  }, [levels])

  const extraSections = (
    <>
      {/* 新客体验入口(与 Web 顶部 ¥19.9 横幅同口径):不进正式价格卡,单条直达体验档。
          文案按本文件顶部的 i18n-content-exempt-file 豁免用中文单语常量。 */}
      {experienceLevel ? (
        <Tappable
          style={styles.experienceBanner}
          onPress={() => {
            void pay({
              id: `exp-${experienceLevel.id}`,
              tab: 'monthly',
              cycle: '新客首月体验',
              amount: experienceLevel.price,
              defAmount: experienceLevel.price,
              detail: `${formatPriceCny(experienceLevel.price)} 体验 ${experienceLevel.durationDays} 天，到期不自动续费`,
              durationDays: experienceLevel.durationDays,
              vipLevelId: experienceLevel.id,
            })
          }}
          accessibilityRole="button"
          accessibilityLabel="新客首月体验入口"
        >
          {({ pressed }) => (
            <View
              style={[styles.experienceBannerFace, pressed ? styles.traderBannerPressed : null]}
            >
              <Text style={styles.experienceBannerTitle}>
                {`新客首月 ${formatPriceCny(experienceLevel.price)} 体验`}
              </Text>
              <Text style={styles.experienceBannerHint}>
                先试一个月，产出不满意就走；老客请看下方正式方案
              </Text>
            </View>
          )}
        </Tappable>
      ) : null}

      {/* 权益介绍入口(对齐 Uniapp vip_info/index.vue 行 59-71 触发入口) */}
      <View style={styles.entryCard}>
        <Text style={styles.entryTitle}>{tStatic('uiText.benefitsIntro')}</Text>
        <View style={styles.entryRow}>
          {/* 守门 131 那一型:`style={({pressed}) => …}` 落在 cssInterop 注册过的 Pressable 上
              会被整份静默丢掉。改法 = 外层只承槽位(flex:1 决定行内等分),pressed 反馈与
              可视盒(entryButton:底色/圆角/padding/居中)一并落进内层 View 数组形态。
              外层无底色,淡出仍覆盖整颗可见按钮 ⇒ 观感逐像素同前。 */}
          <Tappable
            style={styles.entryButtonSlot}
            onPress={() => setIntroIndexVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('vip.benefitsA11y')}
          >
            {({ pressed }) => (
              <View style={[styles.entryButton, pressed ? styles.entryButtonPressed : null]}>
                <Text style={styles.entryButtonText}>{t('profile.membershipSection')}</Text>
              </View>
            )}
          </Tappable>
          <Tappable
            style={styles.entryButtonSlot}
            onPress={() => setIntroIndexsVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('vip.traderA11y')}
          >
            {({ pressed }) => (
              <View style={[styles.entryButton, pressed ? styles.entryButtonPressed : null]}>
                <Text style={styles.entryButtonText}>{tStatic('uiText.traderBenefits')}</Text>
              </View>
            )}
          </Tappable>
          <Tappable
            style={styles.entryButtonSlot}
            onPress={() => setPrivateAdvisoryVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('vip.advisorA11y')}
          >
            {({ pressed }) => (
              <View style={[styles.entryButton, pressed ? styles.entryButtonPressed : null]}>
                <Text style={styles.entryButtonText}>{tStatic('uiText.privateAdvisor')}</Text>
              </View>
            )}
          </Tappable>
        </View>
      </View>

      {/* 会员权益价格卡片 + 连续/按月 Tab(对齐 Uniapp introduce-popup/index.vue 行 26-119) */}
      <View style={styles.planCard}>
        {/* Tab 切换(连续包月 vs 按月) */}
        <CategoryMenu
          items={TABS.map((tabItem) => ({ id: tabItem.key, label: t(tabItem.labelKey) }))}
          selectedId={planTab}
          onSelect={(id) => setPlanTab(id as PlanTab)}
          colorScheme={resolvedTheme}

          testID="vip-plan-tab-bar"
        />

        {/* 价格卡片列表 */}
        <View style={styles.planList}>
          {filteredPlans.map((plan) => {
            const hasDiscount = plan.defAmount > plan.amount

            return (
              <View key={plan.id} style={styles.planItem}>
                <View style={styles.planHeader}>
                  <Text style={styles.planCycle} numberOfLines={1}>
                    {plan.cycle}
                  </Text>
                  <View style={styles.planTags}>
                    {plan.discount ? (
                      <View style={styles.discountTag}>
                        <Text style={styles.discountTagText}>{t('vipScreen.discount')}</Text>
                      </View>
                    ) : null}
                    {plan.trial ? (
                      <View style={styles.trialTag}>
                        <Text style={styles.trialTagText}>{t('vipScreen.trial')}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                <Text style={styles.planDetail}>{plan.detail}</Text>
                <View style={styles.priceRow}>
                  <Text
                    style={[styles.planAmount, scaleText(styles.planAmount)]}
                    allowFontScaling={false}
                  >
                    ¥{formatPrice(plan.amount)}
                  </Text>
                  {hasDiscount ? (
                    <Text
                      style={[styles.planDefAmount, scaleText(styles.planDefAmount)]}
                      allowFontScaling={false}
                    >
                      ¥{formatPrice(plan.defAmount)}
                    </Text>
                  ) : null}
                  <Text style={styles.planDuration}>
                    {plan.durationDays} {tStatic('uiText.daysSuffix')}
                  </Text>
                </View>
                {/* 立即开通按钮(对齐 Uniapp introduce-popup/index.vue 订阅 CTA,显式点击支付)
                    守门 131 改型:外层承槽位(marginTop+高度),可视盒与 pressed 淡出在内层。 */}
                <Tappable
                  style={styles.subscribeButtonSlot}
                  onPress={() => pay(plan)}
                  accessibilityRole="button"
                  accessibilityLabel={t('vipScreen.subscribe')}
                >
                  {({ pressed }) => (
                    <View style={[styles.subscribeButton, pressed ? styles.planItemPressed : null]}>
                      <Text style={styles.subscribeButtonText}>{t('vipScreen.subscribe')}</Text>
                    </View>
                  )}
                </Tappable>
              </View>
            )
          })}
        </View>

        {/* 协议提示(对齐 Uniapp 行 122-124 agreement-text) */}
        <Text style={styles.agreementText}>{t('vipScreen.agreement')}</Text>
      </View>

      {/* 等级升级机制装饰区(对齐 Uniapp levelIndex.vue 行 21-29 钻石装饰)
          守门 131 改型:外承 margin 槽位,行盒 + 底色 + pressed 淡出落内层。 */}
      <Tappable
        style={styles.levelBanner}
        onPress={() => {
          // nav-B:等级横幅走跨端逻辑名 VipUpgrade(落 VipLevel 同一壳,参数 id 一致)
          const firstLevel = levels[0]
          if (firstLevel) onNavigate('VipUpgrade', { id: firstLevel.id })
        }}
        accessibilityRole="button"
        accessibilityLabel={t('vipScreen.banner.level')}
      >
        {({ pressed }) => (
          <View style={[styles.levelBannerFace, pressed ? styles.traderBannerPressed : null]}>
            <Text style={styles.diamondIcon} allowFontScaling={false}>
              {'\u25C6'}
            </Text>
            <View style={styles.levelBannerText}>
              <Text style={styles.levelBannerTitle}>{t('vipScreen.banner.level')}</Text>
              <Text style={styles.levelBannerHint}>{t('vipScreen.banner.levelHint')}</Text>
            </View>
          </View>
        )}
      </Tappable>

      {/* 操盘手专属权益横幅(品牌色卡片,title + subtitle) */}
      <Tappable
        style={styles.traderBanner}
        onPress={() => {
          // 孤儿路由修复:VipTrader 注册无入口,点击操盘手横幅进入开通页
          onNavigate('VipTrader')
        }}
        accessibilityRole="button"
        accessibilityLabel={t('vipScreen.banner.trader')}
      >
        {({ pressed }) => (
          <View style={[styles.traderBannerFace, pressed ? styles.traderBannerPressed : null]}>
            <Text style={styles.traderBannerTitle}>{t('vipScreen.banner.trader')}</Text>
            <Text style={styles.traderBannerSubtitle}>{t('vipScreen.banner.traderSubtitle')}</Text>
          </View>
        )}
      </Tappable>
    </>
  )

  return (
    <>
      <SharedVipScreen
        t={t}
        levels={levels}
        membership={membership}
        loading={loading}
        refreshing={refreshing}
        error={error}
        toast={toast}
        purchasingId={purchasingId}
        balancePurchasingId={balancePurchasingId}
        benefitItems={benefitItems}
        onRefresh={() => load(true)}
        onPurchase={onPurchase}
        onBalancePurchase={onBalancePurchase}
        onBack={() => navigation.goBack()}
        onRetry={() => {
          void load()
        }}
        colorScheme={resolvedTheme}
        onToast={onToast}
        features={resolveVipIndexFeatures(tt)}
        viewBenefits={{
          label: tt('vip.viewAllBenefits', '查看全部权益'),
          onPress: () => onNavigate('VipBenefit'),
        }}
        onOpenEnterprise={() => {
          void openExternal('https://www.aizhs.top/vip/enterprise', () =>
            appAlert(t('common.cannotOpenLink')),
          )
        }}
      >
        {extraSections}
      </SharedVipScreen>
      <PurchaseNoticePopUp
        visible={introVisible}
        title={t('vip.popTitle')}
        subtitle={t('vip.popSub')}
        bullets={[
          '畅享全站 VIP 课程与直播',
          '专属客服优先响应',
          '每月赠送积分,可兑换礼品',
          '专享会员折扣与活动',
        ]}
        primaryLabel={t('vip.viewNow')}
        onClose={() => setIntroVisible(false)}
        onPrimary={() => setIntroVisible(false)}
      />
      {/* levelIndex 变体:会员等级介绍弹窗(行 72 options.type == 'levelPopup') */}
      <IntroducePopup
        visible={levelIntroVisible}
        onClose={() => setLevelIntroVisible(false)}
        variant="levelIndex"
        level={membership?.level ?? 0}
        benefits={levelIntroBenefits}
        onConfirm={openPaymentFromLevel}
      />
      {/* index 变体:会员权益介绍(行 65 options.type == 'IntroducePopup') */}
      <IntroducePopup
        visible={introIndexVisible}
        onClose={() => setIntroIndexVisible(false)}
        variant="index"
        onConfirm={openLevelFromIntro}
      />
      {/* indexs 变体:操盘手权益(行 59/62 options.type == 'IntroducePopups' / 'IntroducePopups1')
          「加入我们」直接拉起支付(对齐 Uniapp indexs.vue handleOpen → pay,不开等级弹窗) */}
      <IntroducePopup
        visible={introIndexsVisible}
        onClose={() => setIntroIndexsVisible(false)}
        variant="indexs"
        onConfirm={payTopPlanFromIndexs}
      />
      {/* privateAdvisory 变体:私人顾问(行 69 options.type == 'PrivateAdvisory')
          onConfirm 改为打开名片二维码服务弹窗(对齐 Uniapp privateAdvisory.vue 行 180-182) */}
      <IntroducePopup
        visible={privateAdvisoryVisible}
        onClose={() => setPrivateAdvisoryVisible(false)}
        variant="privateAdvisory"
        onConfirm={openServicePopup}
      />
      {/* BottomPopup 支付弹窗(行 6/127 BottomPopup 组件) */}
      <BottomPopup
        visible={bottomPopupVisible}
        onClose={() => setBottomPopupVisible(false)}
        levels={levels}
        onConfirm={onBottomPopupConfirm}
      />
      {/* 私董会名片二维码服务弹窗(对齐 Uniapp privateAdvisory.vue 行 100-114) */}
      <BottomPops visible={servicePopupVisible} onClose={() => setServicePopupVisible(false)}>
        {/* 名片区(对齐 Uniapp mingpian.png) */}
        <View style={styles.serviceCard}>
          <Text style={styles.serviceCardTitle}>{t('vipScreen.qr.card')}</Text>
          <Text style={styles.serviceCardDesc}>{t('vipScreen.banner.privateAdvisory')}</Text>
        </View>
        {/* 二维码区(对齐 Uniapp erweima.png,长按可保存) */}
        <View style={styles.qrCodeBox}>
          <QrCode size={200} color={tokens.text.primary} />
        </View>
        <Text style={styles.qrCodeTitle}>{t('vipScreen.qr.title')}</Text>
        <Text style={styles.qrCodeHint}>{t('vipScreen.qr.hint')}</Text>
        {/* 二维码弹层关闭按钮(守门 131 改型:槽位在外,可视盒 + pressed 淡出在内层) */}
        <Tappable
          style={styles.qrCloseButtonSlot}
          onPress={() => setServicePopupVisible(false)}
          accessibilityRole="button"
          accessibilityLabel={t('vipScreen.qr.close')}
        >
          {({ pressed }) => (
            <View style={[styles.qrCloseButton, pressed ? styles.qrCloseButtonPressed : null]}>
              <Text style={styles.qrCloseText}>{t('vipScreen.qr.close')}</Text>
            </View>
          )}
        </Tappable>
      </BottomPops>
    </>
  )
}

// ── 样式常量(圆角守门:仅 2/4/6/8/12/16,无 rounded-full) ──
const ENTRY_BUTTON_PADDING_V = 10
const ENTRY_TITLE_FONT_SIZE = rnType.bodySm.size
const ENTRY_BUTTON_FONT_SIZE = rnType.bodySm.size

// 对齐 Uniapp 20rpx(≈10px)价格卡片圆角
const PLAN_ITEM_RADIUS = rnRadius.lg
// 对齐 Uniapp 30rpx(≈15px)价格卡片内边距
const PLAN_ITEM_PADDING = 15
const PLAN_ITEM_GAP = 10
const PLAN_CYCLE_FONT_SIZE = rnType.strong.size
const PLAN_DETAIL_FONT_SIZE = rnType.label.size
const PLAN_AMOUNT_FONT_SIZE = rnType.headline.size
const PLAN_DEF_AMOUNT_FONT_SIZE = rnType.label.size
const PLAN_DURATION_FONT_SIZE = rnType.label.size
const TAG_FONT_SIZE = rnType.badge.size
const TAG_PADDING_H = rnSpacing['xs-loose']
const TAG_PADDING_V = 2
const AGREEMENT_FONT_SIZE = rnType.badge.size

const DIAMOND_FONT_SIZE = rnType.display.size
const LEVEL_BANNER_TITLE_FONT_SIZE = rnType.bodySm.size
const LEVEL_BANNER_HINT_FONT_SIZE = rnType.caption.size

const SERVICE_TITLE_FONT_SIZE = rnType.strong.size
const SERVICE_HINT_FONT_SIZE = rnType.label.size

const SUBSCRIBE_BUTTON_HEIGHT = 36
const SUBSCRIBE_BUTTON_FONT_SIZE = rnType.bodySm.size

const TRADER_TITLE_FONT_SIZE = rnType.strong.size
const TRADER_SUBTITLE_FONT_SIZE = rnType.label.size

const QR_CLOSE_BUTTON_HEIGHT = 40
const QR_CLOSE_FONT_SIZE = rnType.bodySm.size

// 底色统一走 CTA 档(原 Uniapp #5088fa 主题色已退役);文字成对取 ctaForeground
const ACCENT_COLOR = tokens.brand.cta

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  } as ViewStyle,
  // 新客体验横幅(与 Web 端顶部 ¥19.9 横幅同口径)
  experienceBanner: {
    marginHorizontal: rpx(taroSpacing.lg),
    marginTop: rpx(20),
  } as ViewStyle,
  experienceBannerFace: {
    width: '100%',
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius.lg,
    paddingHorizontal: rpx(taroSpacing['md-loose']),
    paddingVertical: rpx(20),
    borderWidth: 1,
    borderColor: tokens.brandAccent.deep,
  } as ViewStyle,
  experienceBannerTitle: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.size + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brandAccent.deep,
  } as TextStyle,
  experienceBannerHint: {
    marginTop: rpx(6),
    fontSize: rnType.label.size,
    lineHeight: rnType.label.size + 4,
    color: tokens.text.secondary,
  } as TextStyle,
  entryCard: {
    paddingHorizontal: rpx(taroSpacing.lg),
    paddingTop: rpx(24),
    paddingBottom: rpx(20),
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius.lg,
  } as ViewStyle,
  entryTitle: {
    fontSize: ENTRY_TITLE_FONT_SIZE,
    lineHeight: ENTRY_TITLE_FONT_SIZE + 4,
    color: tokens.text.secondary,
    marginBottom: rpx(16),
  } as TextStyle,
  entryRow: {
    flexDirection: 'row',
    gap: rpx(16),
  } as ViewStyle,
  // 守门 131 改型:外层只保留父容器槽位属性(flex:1 = entryRow 三等分),
  // 可视盒 entryButton 整体下移至内层 View,数值一字未动。
  entryButtonSlot: {
    flex: 1,
  } as ViewStyle,
  entryButton: {
    flex: 1,
    paddingVertical: ENTRY_BUTTON_PADDING_V,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  entryButtonPressed: {
    opacity: 0.6,
  } as ViewStyle,
  entryButtonText: {
    fontSize: ENTRY_BUTTON_FONT_SIZE,
    lineHeight: ENTRY_BUTTON_FONT_SIZE + 2,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.medium,
  } as TextStyle,
  // ── 价格卡片 Tab ──
  planCard: {
    marginTop: rpx(20),
    marginHorizontal: rpx(taroSpacing.lg),
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius.lg,
    padding: rpx(28),
  } as ViewStyle,
  // ── 价格卡片列表 ──
  planScroll: {
    marginTop: rpx(20),
  } as ViewStyle,
  planList: {
    gap: PLAN_ITEM_GAP,
    paddingBottom: rpx(8),
  } as ViewStyle,
  planItem: {
    backgroundColor: tokens.surface.muted,
    borderRadius: PLAN_ITEM_RADIUS,
    padding: PLAN_ITEM_PADDING,
  } as ViewStyle,
  planItemPressed: {
    opacity: 0.6,
  } as ViewStyle,
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  } as ViewStyle,
  planCycle: {
    flex: 1,
    fontSize: PLAN_CYCLE_FONT_SIZE,
    lineHeight: PLAN_CYCLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  planTags: {
    flexDirection: 'row',
    gap: rpx(8),
  } as ViewStyle,
  discountTag: {
    backgroundColor: tokens.danger.light,
    borderRadius: rnRadius.md,
    paddingHorizontal: TAG_PADDING_H,
    paddingVertical: TAG_PADDING_V,
  } as ViewStyle,
  discountTagText: {
    fontSize: TAG_FONT_SIZE,
    lineHeight: TAG_FONT_SIZE + 2,
    color: tokens.danger.deepText,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  trialTag: {
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
    paddingHorizontal: TAG_PADDING_H,
    paddingVertical: TAG_PADDING_V,
  } as ViewStyle,
  trialTagText: {
    fontSize: TAG_FONT_SIZE,
    lineHeight: TAG_FONT_SIZE + 2,
    color: tokens.brandAccent.deep,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  planDetail: {
    marginTop: rpx(8),
    fontSize: PLAN_DETAIL_FONT_SIZE,
    lineHeight: PLAN_DETAIL_FONT_SIZE + 4,
    color: tokens.text.secondary,
  } as TextStyle,
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: rpx(16),
    marginTop: rpx(16),
  } as ViewStyle,
  planAmount: {
    fontSize: PLAN_AMOUNT_FONT_SIZE,
    lineHeight: PLAN_AMOUNT_FONT_SIZE + 2,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.brandAccent.deep,
  } as TextStyle,
  planDefAmount: {
    fontSize: PLAN_DEF_AMOUNT_FONT_SIZE,
    lineHeight: PLAN_DEF_AMOUNT_FONT_SIZE + 2,
    color: tokens.text.medium,
    textDecorationLine: 'line-through',
  } as TextStyle,
  planDuration: {
    fontSize: PLAN_DURATION_FONT_SIZE,
    lineHeight: PLAN_DURATION_FONT_SIZE + 2,
    color: tokens.text.secondary,
  } as TextStyle,
  // 守门 131 改型:槽位(marginTop/高度,决定命中区与父容器占位)留外层,可视盒(底色/圆角/居中)
  // 挪内层承载 pressed 淡出 —— 数值全数保留,只换载体。
  subscribeButtonSlot: {
    marginTop: rpx(16),
    height: SUBSCRIBE_BUTTON_HEIGHT,
  } as ViewStyle,
  subscribeButton: {
    width: '100%',
    height: '100%',
    borderRadius: rnRadius.md,
    backgroundColor: ACCENT_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  subscribeButtonText: {
    fontSize: SUBSCRIBE_BUTTON_FONT_SIZE,
    lineHeight: SUBSCRIBE_BUTTON_FONT_SIZE + 2,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  agreementText: {
    marginTop: rpx(16),
    fontSize: AGREEMENT_FONT_SIZE,
    lineHeight: AGREEMENT_FONT_SIZE + 4,
    color: tokens.text.medium,
    textAlign: 'center',
  } as TextStyle,
  // ── 等级升级机制装饰区 ──
  // 守门 131 改型:margin 留外层槽位,行盒/底色/圆角/padding 移入 face 档(数值原样搬迁)。
  levelBanner: {
    marginHorizontal: rpx(taroSpacing.lg),
    marginTop: rpx(20),
  } as ViewStyle,
  levelBannerFace: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(20),
    paddingHorizontal: rpx(taroSpacing['md-loose']),
    paddingVertical: rpx(20),
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.lg,
  } as ViewStyle,
  diamondIcon: {
    fontSize: DIAMOND_FONT_SIZE,
    lineHeight: DIAMOND_FONT_SIZE + 2,
    color: tokens.brandAccent.deep,
  } as TextStyle,
  levelBannerText: {
    flex: 1,
  } as ViewStyle,
  levelBannerTitle: {
    fontSize: LEVEL_BANNER_TITLE_FONT_SIZE,
    lineHeight: LEVEL_BANNER_TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  levelBannerHint: {
    fontSize: LEVEL_BANNER_HINT_FONT_SIZE,
    lineHeight: LEVEL_BANNER_HINT_FONT_SIZE + 4,
    color: tokens.danger.deepText,
    marginTop: rpx(4),
  } as TextStyle,
  // ── 操盘手专属权益横幅 ──
  // 守门 131 改型:同上,margin 槽位在外,可视盒在 face。
  traderBanner: {
    marginHorizontal: rpx(taroSpacing.lg),
    marginTop: rpx(20),
  } as ViewStyle,
  traderBannerFace: {
    width: '100%',
    backgroundColor: ACCENT_COLOR,
    borderRadius: rnRadius.lg,
    paddingHorizontal: rpx(taroSpacing['md-loose']),
    paddingVertical: rpx(20),
  } as ViewStyle,
  traderBannerPressed: {
    opacity: 0.6,
  } as ViewStyle,
  traderBannerTitle: {
    fontSize: TRADER_TITLE_FONT_SIZE,
    lineHeight: TRADER_TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    // 2026-12-11 真机:底色是 brand.cta(暗档纯白 / 亮档纯黑),字必须取成对的 ctaForeground。
    // 原来取 text.primary,暗档是 #FAFAFA —— 白底白字,「操盘手专属权益」整行看不见。
    color: tokens.brand.ctaForeground,
  } as TextStyle,
  traderBannerSubtitle: {
    marginTop: rpx(6),
    fontSize: TRADER_SUBTITLE_FONT_SIZE,
    lineHeight: TRADER_SUBTITLE_FONT_SIZE + 4,
    color: tokens.brand.ctaForeground,
    opacity: 0.72,
  } as TextStyle,
  // ── 私董会服务弹窗(BottomPops 子内容样式) ──
  serviceCard: {
    width: '100%',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.lg,
    padding: rpx(28),
    alignItems: 'center',
  } as ViewStyle,
  serviceCardTitle: {
    fontSize: SERVICE_TITLE_FONT_SIZE,
    lineHeight: SERVICE_TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  serviceCardDesc: {
    fontSize: SERVICE_HINT_FONT_SIZE,
    lineHeight: SERVICE_HINT_FONT_SIZE + 4,
    color: tokens.text.secondary,
    marginTop: rpx(8),
  } as TextStyle,
  qrCodeBox: {
    marginTop: rpx(32),
    width: 220,
    height: 220,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  } as ViewStyle,
  qrCodeTitle: {
    marginTop: rpx(24),
    fontSize: SERVICE_TITLE_FONT_SIZE,
    lineHeight: SERVICE_TITLE_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    textAlign: 'center',
  } as TextStyle,
  qrCodeHint: {
    marginTop: rpx(12),
    fontSize: SERVICE_HINT_FONT_SIZE,
    lineHeight: SERVICE_HINT_FONT_SIZE + 4,
    color: tokens.text.secondary,
    textAlign: 'center',
  } as TextStyle,
  // 守门 131 改型:margin/高度槽位在外,底色/圆角/居中的可视盒在 qrCloseButton(值原样)。
  qrCloseButtonSlot: {
    marginTop: rpx(24),
    height: QR_CLOSE_BUTTON_HEIGHT,
  } as ViewStyle,
  qrCloseButton: {
    width: '100%',
    height: '100%',
    borderRadius: rnRadius.md,
    backgroundColor: ACCENT_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  qrCloseButtonPressed: {
    opacity: 0.6,
  } as ViewStyle,
  qrCloseText: {
    fontSize: QR_CLOSE_FONT_SIZE,
    lineHeight: QR_CLOSE_FONT_SIZE + 2,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
    textAlign: 'center',
  } as TextStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
