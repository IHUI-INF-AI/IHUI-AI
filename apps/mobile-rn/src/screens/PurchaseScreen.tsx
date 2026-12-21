// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  TOPUP_QUICK_AMOUNTS as QUICK_AMOUNTS,
  TOPUP_MIN_YUAN as MIN_YUAN,
  TOPUP_MAX_YUAN as MAX_YUAN,
  TOPUP_DEFAULT_YUAN as DEFAULT_YUAN,
} from '@ihui/shared/constants/topup'
import {
  buildTopupOrderPath,
  isTopupPaymentReady,
  isValidTopupAmount,
  parseTopupAmount,
  sanitizeTopupAmountInput,
  type TopupPayMethod,
} from '@ihui/shared/utils/topup'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { cardSurface, Loading, Button, OptionChip } from '@ihui/ui-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Check, Crown, Wallet } from 'lucide-react-native'
import QRCode from 'react-native-qrcode-svg'
import { fetchApi, getTokenBalance } from '@ihui/api-client'
import { formatZhihui } from '@ihui/shared/utils/format'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnLightTokens,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  DISPLAY_GLYPH_SIZES,
} from '@ihui/design-tokens'
import { BrandHero, ErrorState, TextField, SegmentedTabs } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useRefreshOnFocus, useWechatPayment } from '../hooks'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Route = RouteProp<RootStackParamList, 'Purchase'>
type Tab = 'subscribe' | 'topup'
const POLL_INTERVAL_MS = 3000,
  // BUG-41④:支付轮询必须有上限(对齐同端 PayResultScreen 的 MAX_POLL_COUNT),
  // 否则未支付时 pollTimer 会一直跑到页面卸载,长期占用请求与定时器。
  MAX_POLL_COUNT = 30
/**
 * 购买中枢 —— 对齐 web `/purchase`(订阅套餐 + 账户充值双 Tab)。
 * 订阅(apps/api/src/routes/developer-relay.ts):
 *  - GET  /api/developer/relay/subscriptions ⇒ { status, plans }
 *  - POST /api/developer/relay/subscriptions/subscribe { planId, payMethod }
 *        ⇒ 201 { orderNo, amount, planId, planName, payMethod, checkoutUrl }
 *        checkoutUrl 是 web 相对路径,RN 不打开浏览器,改跳既有 Payment 订单列表。
 * 充值(apps/api/src/routes/payment-gateway.ts):
 *  - POST /api/payments/wechat/native?amount=分&orderType=2&description=… ⇒ { outTradeNo, amount, codeUrl?, mock? }
 *  - POST /api/payments/alipay/create?amount=元&orderType=2&subject=… ⇒ { outTradeNo, payUrl?, mock? }
 *  - GET  /api/payments/wechat/status/:outTradeNo ⇒ { orderNo, status, amount }
 */
interface PlanInfo {
  id: string
  name: string
  price: number
  originalPrice: number
  billingPeriod: string
  validityDays: number
  features: string[]
  dailyTokenLimit: number
  weeklyTokenLimit: number
  monthlyTokenLimit: number
  modelWhitelist: string[]
}

interface SubscriptionStatus {
  activePlan: { id: string } | null
  subscription: { planName: string; endAt: string } | null
  remainingTokens: number
}

interface PaymentCreateData {
  outTradeNo: string
  codeUrl?: string
  payUrl?: string
  mock?: boolean
}

function fmtCents(cents: number): string {
  return `¥${(Number(cents ?? 0) / 100).toFixed(Number.isInteger(Number(cents) / 100) ? 0 : 2)}`
}
export default function PurchaseScreen({ initialTab }: { initialTab?: Tab } = {}) {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()
  const routeTab = route.params?.tab
  const [tab, setTab] = useState<Tab>(initialTab ?? (routeTab === 'topup' ? 'topup' : 'subscribe'))
  // 入口带 `tab`(如钱包「充值」→ Purchase{tab:'topup'},对齐 Web /purchase?tab=topup)
  // 时同步切到对应页签;页签切换也回写路由参数,保证同实例被再次导航能切回正确页签。
  useEffect(() => {
    if (routeTab === 'subscribe' || routeTab === 'topup') setTab(routeTab)
  }, [routeTab])
  const onTabChange = (id: string) => {
    const nextTab: Tab = id === 'topup' ? 'topup' : 'subscribe'
    setTab(nextTab)
    navigation.setParams({ tab: nextTab })
  }
  const [plans, setPlans] = useState<PlanInfo[]>([])
  const [status, setStatus] = useState<SubscriptionStatus | null>(null)
  const [subLoading, setSubLoading] = useState(true)
  const [subFailed, setSubFailed] = useState(false)
  const [subscribingId, setSubscribingId] = useState<string | null>(null)
  // XUI-070:同一 tick 连点两次时 state 还未刷新,必须用 ref 做入口锁。
  const subscribingRef = useRef(false)

  const [amountText, setAmountText] = useState(String(DEFAULT_YUAN))
  const [method, setMethod] = useState<TopupPayMethod>('wechat')
  const [paying, setPaying] = useState(false)
  const [payInfo, setPayInfo] = useState<PaymentCreateData | null>(null)
  const [paid, setPaid] = useState(false)
  const [balanceCents, setBalanceCents] = useState<number | null>(null)
  const lastTopupAmountRef = useRef(0)
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const dateFmt = createDateFormatter(locale, 'yearMonthDay')

  const loadSubscriptions = useCallback(async () => {
    setSubLoading(true)
    setSubFailed(false)
    try {
      const res = await fetchApi<{ status: SubscriptionStatus; plans: PlanInfo[] }>(
        '/api/developer/relay/subscriptions',
      )
      if (!res.success) throw new Error(res.error)
      setPlans(res.data?.plans ?? [])
      setStatus(res.data?.status ?? null)
    } catch {
      setPlans([])
      setStatus(null)
      setSubFailed(true)
    } finally {
      setSubLoading(false)
    }
  }, [])

  const loadBalance = useCallback(async () => {
    try {
      const res = await getTokenBalance()
      if (res.success && res.data) setBalanceCents(res.data.balanceCents)
    } catch {
      // 余额读取失败不阻断充值表单
    }
  }, [])

  useEffect(() => {
    void loadSubscriptions()
    void loadBalance()
  }, [loadSubscriptions, loadBalance])
  useRefreshOnFocus(loadBalance)

  useEffect(
    () => () => {
      if (pollTimer.current) clearInterval(pollTimer.current)
    },
    [],
  )

  const finishTopup = useCallback(
    (orderNo: string) => {
      if (pollTimer.current) {
        clearInterval(pollTimer.current)
        pollTimer.current = null
      }
      setPaid(true)
      setPayInfo(null)
      void loadBalance()
      navigation.navigate('TopupSuccess', {
        amount: lastTopupAmountRef.current,
        orderId: orderNo,
      })
    },
    [loadBalance, navigation],
  )

  // RN 保留旧充值页的微信 APP 直调能力(不能降级成让手机扫自己屏幕的二维码);
  // 支付成功/失败沿用既有结果页,与 Web 端支付成功后跳结果页的流程一致。
  const { paying: wechatPaying, pay: payWithWechat } = useWechatPayment({
    orderType: 2,
    onSuccess: finishTopup,
    onFail: (reason) => navigation.navigate('TopupFail', { reason }),
  })

  const onSubscribe = async (plan: PlanInfo) => {
    if (subscribingRef.current) return
    subscribingRef.current = true
    setSubscribingId(plan.id)
    try {
      const res = await fetchApi<{ orderNo: string }>(
        '/api/developer/relay/subscriptions/subscribe',
        {
          method: 'POST',
          body: JSON.stringify({ planId: plan.id, payMethod: 'wechat' }),
        },
      )
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('purchase.submitFailed'))
        return
      }
      appAlert(t('common.hint'), t('purchase.orderCreated', { orderNo: res.data?.orderNo ?? '' }))
      navigation.navigate('Payment')
    } catch {
      appAlert(t('common.error'), t('purchase.submitFailed'))
    } finally {
      subscribingRef.current = false
      setSubscribingId(null)
    }
  }

  const startPolling = (outTradeNo: string) => {
    if (pollTimer.current) clearInterval(pollTimer.current)
    // BUG-41④:设最大轮询次数(对齐 PayResultScreen.MAX_POLL_COUNT),超限停表,
    // 避免未支付订单把定时器与请求无限占着(页面不卸载就永不停止)。
    let pollCount = 0
    pollTimer.current = setInterval(async () => {
      pollCount += 1
      if (pollCount > MAX_POLL_COUNT) {
        if (pollTimer.current) clearInterval(pollTimer.current)
        pollTimer.current = null
        return
      }
      try {
        const res = await fetchApi<{ status: string }>(
          `/api/payments/wechat/status/${encodeURIComponent(outTradeNo)}`,
        )
        if (res.success && res.data?.status === 'paid') {
          if (pollTimer.current) clearInterval(pollTimer.current)
          pollTimer.current = null
          finishTopup(outTradeNo)
        }
      } catch {
        // 轮询失败继续等下一轮,不打断支付流程
      }
    }, POLL_INTERVAL_MS)
  }

  const onTopup = async () => {
    const amount = parseTopupAmount(amountText)
    if (!isValidTopupAmount(amount)) {
      appAlert(t('common.error'), t('purchase.amountRange', { min: MIN_YUAN, max: MAX_YUAN }))
      return
    }
    lastTopupAmountRef.current = amount
    setPaid(false)
    setPayInfo(null)
    if (pollTimer.current) {
      clearInterval(pollTimer.current)
      pollTimer.current = null
    }
    if (method === 'wechat') {
      // 微信走原生 APP 支付(旧充值页能力),成功后 finishTopup 进统一结果页。
      await payWithWechat(Math.round(amount * 100), t('purchase.topupDescription'))
      return
    }
    setPaying(true)
    try {
      // 下单地址拼装走 @ihui/shared/utils/topup,与 Web 购买页充值 Tab 共用同一份口径。
      const res = await fetchApi<PaymentCreateData>(
        buildTopupOrderPath(method, amount, t('purchase.topupDescription')),
        { method: 'POST' },
      )
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('purchase.submitFailed'))
        return
      }
      const data = res.data
      if (!data) return
      if (!isTopupPaymentReady(data)) {
        appAlert(t('common.error'), t('purchase.channelUnavailable'))
        return
      }
      setPayInfo(data)
      startPolling(data.outTradeNo)
    } catch {
      appAlert(t('common.error'), t('purchase.submitFailed'))
    } finally {
      setPaying(false)
    }
  }

  const pickQuick = (v: number) => setAmountText(String(v))
  const styles = makeStyles()
  const qrValue = payInfo?.codeUrl ?? payInfo?.payUrl ?? ''
  const parsedAmount = parseTopupAmount(amountText)
  const busy = paying || wechatPaying

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('purchase.title')} onBack={() => navigation.goBack()} />
      </NavChrome>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('purchase.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <Text style={styles.subtitle}>{t('purchase.subtitle')}</Text>

        {/* 订阅/充值切换走全仓唯一分段页签 */}
        <SegmentedTabs
          testID="purchase-tab-switch"
          colorScheme={resolvedTheme}
          value={tab}
          onChange={onTabChange}
          items={[
            { id: 'subscribe', label: t('purchase.tabSubscribe') },
            { id: 'topup', label: t('purchase.tabTopup') },
          ]}
        />

        {tab === 'subscribe' ? (
          subLoading ? (
            <Loading size={ICON_SIZES.xl} style={styles.stateBox} color={tokens.text.secondary} />
          ) : subFailed ? (
            <ErrorState
              message={t('purchase.loadFailed')}
              onRetry={() => void loadSubscriptions()}
              retryLabel={t('common.retry')}
              colorScheme={resolvedTheme}
              dense
            />
          ) : (
            <>
              <View style={styles.card}>
                <View style={styles.cardHead}>
                  <Crown size={ICON_SIZES.md} color={tokens.text.secondary} />
                  <Text style={styles.cardTitle}>{t('purchase.currentSubscription')}</Text>
                </View>
                {status?.subscription ? (
                  <>
                    <Text style={styles.cardValue}>{status.subscription.planName}</Text>
                    <Text style={styles.muted}>
                      {t('purchase.expiresAt')}{' '}
                      {dateFmt.format(new Date(status.subscription.endAt))}
                    </Text>
                    <Text style={styles.muted}>
                      {t('purchase.remaining')}:{' '}
                      {status.remainingTokens === -1
                        ? t('purchase.unlimited')
                        : status.remainingTokens}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.muted}>{t('purchase.noSubscription')}</Text>
                )}
              </View>

              {plans.length === 0 ? (
                <Text style={styles.muted}>{t('purchase.noPlans')}</Text>
              ) : (
                plans.map((plan) => {
                  const current = status?.activePlan?.id === plan.id
                  return (
                    <View key={plan.id} style={styles.card}>
                      <View style={styles.cardHead}>
                        <Text style={styles.cardTitle}>{plan.name}</Text>
                        <Text style={styles.price}>{fmtCents(plan.price)}</Text>
                      </View>
                      <Text style={styles.muted}>
                        {t('purchase.validityDays', { days: plan.validityDays })} ·{' '}
                        {plan.billingPeriod?.toLowerCase().includes('year')
                          ? t('purchase.billingYear')
                          : t('purchase.billingMonth')}
                      </Text>
                      {plan.features.slice(0, 3).map((f) => (
                        <View key={f} style={styles.featureRow}>
                          <Check size={ICON_SIZES.xs} color={tokens.success.deepText} />
                          <Text style={styles.featureText}>{f}</Text>
                        </View>
                      ))}
                      <Text style={styles.muted}>
                        {plan.modelWhitelist.length > 0
                          ? t('purchase.modelWhitelist', { count: plan.modelWhitelist.length })
                          : t('purchase.allModels')}
                      </Text>
                      <Button
                        variant="default"
                        size="md"
                        style={[
                          styles.payBtn,
                          (current || subscribingId !== null) && styles.btnDisabled,
                        ]}
                        onPress={() => void onSubscribe(plan)}
                        disabled={current || subscribingId !== null}
                      >
                        {current
                          ? t('purchase.currentPlan')
                          : subscribingId === plan.id
                            ? t('purchase.creating')
                            : t('purchase.subscribeNow')}
                      </Button>
                    </View>
                  )
                })
              )}
            </>
          )
        ) : (
          <View style={[styles.card, styles.topupCard]}>
            {/* 旧充值页的余额展示恢复为统一卡片内一行,数据取真实智汇值账户,不再使用旧钱包余额卡 */}
            <View style={styles.balanceRow}>
              <Text style={styles.fieldLabel}>{t('tokenValue.balanceLabel')}</Text>
              <Text style={styles.balanceValue}>
                {balanceCents === null ? '--' : formatZhihui(balanceCents)}
              </Text>
            </View>
            <Text style={styles.fieldLabel}>{t('purchase.amountLabel')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={amountText}
              onChangeText={(v) => setAmountText(sanitizeTopupAmountInput(v))}
              keyboardType="number-pad"
              placeholder={String(DEFAULT_YUAN)}
              style={styles.input}
              editable={!busy}
            />
            <View style={styles.quickRow}>
              {QUICK_AMOUNTS.map((v) => (
                <OptionChip
                  key={v}
                  selected={parsedAmount === v}
                  role="radio"
                  onPress={() => pickQuick(v)}
                  label={`¥${v}`}
                  variant="outline"
                  palette={{
                    activeBg: tokens.surface.muted,
                    activeBorder: tokens.line.selected,
                    activeText: tokens.brandAccent.deep,
                    activeWeight: FONT_WEIGHTS.semibold,
                    inactiveBg: 'transparent',
                    inactiveBorder: tokens.line.containerStrong,
                    inactiveText: tokens.text.secondary,
                    inactiveWeight: FONT_WEIGHTS.regular,
                  }}
                  style={styles.quickChip}
                  textStyle={styles.quickText}
                />
              ))}
            </View>

            <Text style={styles.fieldLabel}>{t('wallet.rechargeMethod')}</Text>
            <View style={styles.methodRow}>
              {(['wechat', 'alipay'] as const).map((m) => (
                <OptionChip
                  key={m}
                  selected={method === m}
                  role="radio"
                  onPress={() => setMethod(m)}
                  label={t(m === 'wechat' ? 'purchase.wechat' : 'purchase.alipay')}
                  variant="outline"
                  palette={{
                    activeBg: tokens.surface.muted,
                    activeBorder: tokens.line.selected,
                    activeText: tokens.brandAccent.deep,
                    activeWeight: FONT_WEIGHTS.semibold,
                    inactiveBg: 'transparent',
                    inactiveBorder: tokens.line.containerStrong,
                    inactiveText: tokens.text.secondary,
                    inactiveWeight: FONT_WEIGHTS.regular,
                  }}
                  style={styles.methodChip}
                  textStyle={styles.methodText}
                />
              ))}
            </View>

            <View style={styles.noteBox}>
              <Wallet size={ICON_SIZES.sm} color={tokens.text.secondary} style={styles.noteIcon} />
              <Text style={styles.noteText}>{t('purchase.topupNote')}</Text>
            </View>

            <Button
              variant="default"
              size="md"
              style={[styles.payBtn, busy && styles.btnDisabled]}
              onPress={() => void onTopup()}
              disabled={busy}
            >
              {busy ? t('purchase.creating') : t('purchase.payNow')}
            </Button>

            {paid ? (
              <View style={styles.qrBox}>
                <Text style={styles.paidText}>{t('purchase.paid')}</Text>
              </View>
            ) : payInfo && qrValue ? (
              <View style={styles.qrBox}>
                <Text style={styles.qrTitle}>
                  {method === 'alipay' ? t('purchase.alipayScan') : t('purchase.wechatScan')}
                </Text>
                <View style={styles.qrCanvas}>
                  <QRCode
                    value={qrValue}
                    size={DISPLAY_GLYPH_SIZES.qrCanvas}
                    backgroundColor={rnLightTokens.surface.light}
                  />
                </View>
                <Text style={styles.muted}>{t('purchase.waitingPay')}</Text>
                <Text style={styles.muted}>
                  {t('wallet.rechargeOrderNo')}: {payInfo.outTradeNo}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      gap: rnSpacing['sm-loose'],
      paddingBottom: rnSpacingFor.pageBottom,
    },
    subtitle: { fontSize: rnType.label.size, color: tokens.text.medium },
    stateBox: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['5xl'],
    },
    card: {
      ...cardSurface(tokens),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing['xs-loose'],
    },
    // 充值表单分组间距对齐 Web 购买页充值 Tab(space-y-5)的移动端紧凑档。
    topupCard: { gap: rnSpacing.md },
    balanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    balanceValue: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    cardValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tokens.text.primary,
    },
    price: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tokens.brandAccent.deep,
    },
    muted: { fontSize: rnType.label.size, color: tokens.text.secondary },
    featureRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    featureText: { flex: 1, fontSize: rnType.label.size, color: tokens.text.secondary },
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tokens.text.secondary,
    },
    input: {
      height: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tokens.line.containerStrong,
      color: tokens.text.primary,
      fontSize: rnType.body.size,
      backgroundColor: tokens.surface.inputBg,
    },
    quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    quickChip: {
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      justifyContent: 'center',
    },
    quickText: { fontSize: rnType.label.size },
    methodRow: { flexDirection: 'row', gap: rnSpacing.sm },
    methodChip: {
      flex: 1,
      height: rnControlHeight.regular,
      borderRadius: rnRadius.md,
      justifyContent: 'center',
    },
    methodText: { fontSize: rnType.bodySm.size },
    noteBox: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tokens.surface.muted,
    },
    noteIcon: { marginTop: rnSpacing['2xs'] },
    noteText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tokens.text.secondary,
    },
    payBtn: {
      marginTop: rnSpacing.xs,
    },
    btnDisabled: { opacity: 0.5 },
    qrBox: {
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['sm-loose'],
    },
    // 二维码必须恒定亮底(跟随暗色主题会让多数扫码器识别失败),取亮色板书面白。
    qrCanvas: {
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: rnLightTokens.surface.light,
    },
    qrTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    paidText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.success.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
