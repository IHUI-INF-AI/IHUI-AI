// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getOverview, getInviteInfo, getVipLevels, checkPaymentStatus } from '@ihui/api-client'
import type { CommissionOverview, InviteInfo, VipLevel } from '@ihui/api-client'
import { findMonetizationProduct, vipBenefitLabel } from '@ihui/shared'
import { formatPriceGrouped } from '@ihui/shared/utils/format'
import {
  VipTraderScreen as SharedVipTraderScreen,
  type VipTraderStat,
  type VipTraderBenefit,
} from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { createVipWechatOrder, createVipAlipayOrder, openVipWechatPayment } from '../lib/wechat-pay'
import { openAlipayPayment } from '../lib/alipay'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useRefreshOnFocus } from '../hooks'
import { useHostPorts } from '../host/use-host-ports'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 操盘手档位在 vip_levels 的 level_value(生产真值 2,¥3,980/365 天/144,000 点)。
 * 价格/权益/有效期一律从档位取,不再写死 —— 旧常量 ¥9,980 是历史错价。
 */
const TRADER_LEVEL_VALUE = 2
const TRADER_FALLBACK = findMonetizationProduct('operator_annual')
const TRADER_PRODUCT_NAME_KEY = 'vipTrader.productName'

/** 取档失败时的兜底权益:用共享目录的交付清单(中文),至少不显示裸键 */
const FALLBACK_BENEFITS: VipTraderBenefit[] = (TRADER_FALLBACK?.deliverables ?? []).map(
  (title, i) => ({ id: `deliverable_${i}`, title }),
)

function formatYuan(n: number): string {
  return `¥${n.toLocaleString()}`
}

/**
 * 统计区的空值基线。非分销账号在 /distribution/overview 拿到的是全 0 数据(实测 200),
 * 不该把它当"加载失败";只有 overview 与 invite-info 双双在网络层拒绝时才判失败。
 */
const EMPTY_OVERVIEW: CommissionOverview = {
  totalCommission: 0,
  availableCommission: 0,
  frozenCommission: 0,
  withdrawnCommission: 0,
  pendingCommission: 0,
  invitedCount: 0,
  activeCount: 0,
  rank: 0,
  orderCount: null,
} as CommissionOverview

function buildStats(
  o: CommissionOverview,
  invite: InviteInfo | undefined,
  t: (k: string, v?: Record<string, string | number>) => string,
): VipTraderStat[] {
  const base: VipTraderStat[] = [
    {
      label: t('vipTrader.teamCount'),
      value: String(o.invitedCount),
      trend: t('vipTrader.activeTrend', { n: o.activeCount }),
    },
    {
      label: t('vipTrader.totalCommission'),
      value: formatYuan(o.totalCommission),
      trend: t('vipTrader.rankTrend', { n: o.rank }),
    },
    {
      label: t('vipTrader.monthIncome'),
      value: formatYuan(o.availableCommission),
      trend: t('vipTrader.withdrawnTrend', { v: formatYuan(o.withdrawnCommission) }),
    },
    {
      label: t('vipTrader.pendingIncome'),
      value: formatYuan(o.pendingCommission),
      trend: t('vipTrader.frozenTrend', { v: formatYuan(o.frozenCommission) }),
    },
  ]
  // 邀请码 / 佣金比例 / 分销等级(对齐 Uniapp trader 页邀请信息展示)
  if (invite) {
    base.push(
      {
        label: t('vipTrader.myInviteCode'),
        value: invite.inviteCode || '—',
        trend: t('vipTrader.invitedTrend', { n: invite.inviteCount }),
      },
      {
        label: t('vipTrader.distLevel'),
        value: invite.level || '—',
        trend: t('vipTrader.rateTrend', { n: invite.commissionRate }),
      },
    )
  }
  return base
}

export default function VipTraderScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [opened, setOpened] = useState(false)
  const [stats, setStats] = useState<VipTraderStat[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  // 档位真值(从 /vip/levels 取;取不到时回落到共享目录)
  const [levelId, setLevelId] = useState('')
  const [priceCents, setPriceCents] = useState(TRADER_FALLBACK?.priceCents ?? 0)
  const [pointsIncluded, setPointsIncluded] = useState(TRADER_FALLBACK?.pointsIncluded ?? 0)
  const [termDays, setTermDays] = useState(TRADER_FALLBACK?.durationDays ?? 365)
  const [benefits, setBenefits] = useState<VipTraderBenefit[]>(FALLBACK_BENEFITS)
  // 防重复点击:一次支付流程没结束前不允许再发起第二单
  const payingRef = useRef(false)

  const load = useCallback(async () => {
    setError('')
    try {
      // /trader/me 只接受 UUID,传 'me' 必 400(2026-12-08 生产实测),而本页统计已由
      // overview+invite 覆盖 ⇒ 不再发这个死请求。
      const [overviewRes, inviteRes, levelsRes] = await Promise.allSettled([
        getOverview(),
        getInviteInfo(),
        getVipLevels(),
      ])
      // 档位真值:levelValue=2 且在售(status=1)。生产库另有 level_value=99 的 ¥0.01
      // 测试档(停售),不加 status 过滤会把它当操盘手档展示。
      // 2026-12-08 实测:同一 /vip/levels 桌面 curl 200,无头模拟器首轮却整批被判 rejected;
      // 只放弃一次就把"立即开通"永久锁在档位加载失败上,这里补一次重试,仍失败才按失败处理。
      const levelsOutcome =
        levelsRes.status === 'fulfilled' && levelsRes.value.success
          ? levelsRes
          : (await Promise.allSettled([getVipLevels()]))[0]
      if (levelsOutcome.status === 'fulfilled' && levelsOutcome.value.success) {
        const lv = levelsOutcome.value.data.items.find(
          (x) => x.levelValue === TRADER_LEVEL_VALUE && x.status === 1,
        )
        if (lv) {
          setLevelId(lv.id)
          setPriceCents(lv.price)
          setTermDays(lv.durationDays || TRADER_FALLBACK?.durationDays || 365)
          // aiBudgetDefaults 不在 VipLevel 公共类型里,但接口确实返回(生产实测
          // includedPoints=144000);用交叉断言读,避免 any。
          const budget = (lv as VipLevel & { aiBudgetDefaults?: { includedPoints?: number } })
            .aiBudgetDefaults
          setPointsIncluded(
            typeof budget?.includedPoints === 'number'
              ? budget.includedPoints
              : (TRADER_FALLBACK?.pointsIncluded ?? 0),
          )
          // benefits 在公共类型里是 Record|null,生产真身是 string[];逐项映射中文,
          // 未命中的键原样返回(与 Web 端 vipBenefitLabel 同一份判据)。
          const raw = lv.benefits as unknown
          const keys = Array.isArray(raw)
            ? raw.filter((k): k is string => typeof k === 'string' && k.trim() !== '')
            : []
          setBenefits(keys.map((k) => ({ id: k, title: vipBenefitLabel(k) })))
        }
      }
      // 团队统计数据从 distribution overview 提取,邀请信息丰富统计项
      let inviteInfo: InviteInfo | undefined
      if (inviteRes.status === 'fulfilled' && inviteRes.value.success) {
        inviteInfo = inviteRes.value.data
      }
      const overviewOk = overviewRes.status === 'fulfilled' && overviewRes.value.success
      const ov: CommissionOverview =
        overviewRes.status === 'fulfilled' && overviewRes.value.success
          ? overviewRes.value.data
          : EMPTY_OVERVIEW
      const fallbackOv: CommissionOverview = inviteInfo
        ? { ...EMPTY_OVERVIEW, invitedCount: inviteInfo.inviteCount }
        : EMPTY_OVERVIEW
      setStats(buildStats(overviewOk ? ov : fallbackOv, inviteInfo, t))
      // 只有"两个接口都在网络层失败"才判加载失败 —— 单个接口 4xx/空数据是
      // "还没有分销资格"的正常态,报错会让待购客户以为系统坏了(2026-12-08 实测:
      // 非分销账号 /distribution/overview 返回 200 全 0,旧判据却把成功的空数据当失败)。
      if (
        !overviewOk &&
        !inviteInfo &&
        overviewRes.status === 'rejected' &&
        inviteRes.status === 'rejected'
      ) {
        setError(t('vipTrader.loadFailed'))
      }
    } catch {
      setError(t('vipTrader.loadFailed'))
      setStats([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新;首次挂载由上面的 useEffect 负责)
  useRefreshOnFocus(load)

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load()
  }, [load])

  /**
   * 支付必须走 /vip/order:订单落 productId,支付回调 activateOrderSubscription
   * 才会开通会员 + 发点。两条通道同一端点,只差 paymentMethod:
   * - wechat: APP 微信支付(wechat_android)。微信侧需商户平台已关联该 APPID,
   *   否则微信返回 APPID_MCHID_NOT_MATCH ⇒ 这里 catch 后自动降级支付宝。
   * - alipay: 支付宝网页收银台(payUrl),系统浏览器打开付款,零原生模块依赖。
   * 成功判据只认服务端 paid,客户端调起成功不算。
   */
  const runPay = async (prefer: 'wechat' | 'alipay') => {
    if (payingRef.current) return
    if (!levelId || priceCents <= 0) {
      // 档位没加载到 ≠ 没登录:此前两件事共用 loginRequired 文案,用户明明已登录却被告知
      // "请先登录"(2026-12-08 模拟器实测),真正的故障是 /vip/levels 没拿到 levelValue=2 的档位。
      appAlert(t('vipTrader.openTitle'), t('vipTrader.loadFailed'), [
        { text: t('common.confirm') },
      ])
      return
    }
    payingRef.current = true
    try {
      const orderRes =
        prefer === 'alipay'
          ? await createVipAlipayOrder({
              levelId,
              amount: priceCents,
              description: t(TRADER_PRODUCT_NAME_KEY),
            })
          : await createVipWechatOrder({
              levelId,
              amount: priceCents,
              description: t(TRADER_PRODUCT_NAME_KEY),
            })
      if (!orderRes.success || !orderRes.data) {
        appAlert(t('vipTrader.openTitle'), orderRes.error || t('vipTrader.loadFailed'), [
          { text: t('common.confirm') },
        ])
        return
      }
      const data = orderRes.data
      if (data.mock || data.payInfo?.error) {
        // 微信不可用(未配置 / APPID 与商户号不匹配 / 预下单失败) ⇒ 引导切支付宝
        if (prefer === 'wechat') {
          appAlert(t('vipTrader.openTitle'), t('vipTrader.payFallbackAlipay'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('vipTrader.payAlipay'), onPress: () => void runPay('alipay') },
          ])
          return
        }
        appAlert(t('vipTrader.openTitle'), t('vipTrader.payNotConfigured'), [
          { text: t('common.confirm') },
        ])
        return
      }
      if (prefer === 'alipay') {
        const payUrl = data.payInfo?.payUrl ?? ''
        if (!payUrl) {
          appAlert(t('vipTrader.openTitle'), t('vipTrader.payNotConfigured'), [
            { text: t('common.confirm') },
          ])
          return
        }
        const opened = await openAlipayPayment(payUrl)
        if (!opened) return
      } else {
        const paid = await openVipWechatPayment(data)
        if (!paid) return // 用户取消:静默返回,不打扰
      }
      const st = await checkPaymentStatus(data.outTradeNo)
      if (st.success && st.data?.paid) {
        setOpened(true)
        await load()
      } else {
        appAlert(t('vipTrader.openTitle'), t('vipTrader.payConfirming'), [
          { text: t('common.confirm') },
        ])
      }
    } catch (e) {
      appAlert(t('vipTrader.openTitle'), e instanceof Error ? e.message : String(e), [
        { text: t('common.confirm') },
      ])
    } finally {
      payingRef.current = false
    }
  }

  // 立即开通 → 确认步(对齐端内 openPopup 的 Taro.showModal:同标题/同正文/取消+确认两选项)
  const onOpen = useCallback(
    () => {
      appAlert(
        t('vipTrader.openTitle'),
        `${t('vipTrader.confirmPay')} ¥${formatPriceGrouped(priceCents)} ${t('vipTrader.openTrader')}?`,
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.confirm'), onPress: () => void runPay('wechat') },
        ],
      )
    },
    // runPay 每次渲染重建(依赖 levelId/priceCents/load/t),这里同样列出以消除闭包过期
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [priceCents, t],
  )

  const { onToast } = useHostPorts()

  return (
    <SharedVipTraderScreen
      t={t}
      stats={stats}
      opened={opened}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={onRefresh}
      onOpen={onOpen}
      onBack={() => navigation.goBack()}
      onRetry={() => {
        void load()
      }}
      colorScheme={resolvedTheme}
      onToast={onToast}
      // 三个入口(团队/统计/提现):此前共享屏只有视觉、没有手势,三颗都是死按钮。
      // 目标路由在 RootStackParamList 里都有,直接接导航即可;小程序端走薄壳复用本壳,自动继承。
      onPressTeam={() => navigation.navigate('Team')}
      onPressStats={() => navigation.navigate('Income')}
      onPressWithdraw={() => navigation.navigate('Withdraw')}
      priceCents={priceCents}
      pointsIncluded={pointsIncluded}
      termDays={termDays}
      benefits={benefits}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
