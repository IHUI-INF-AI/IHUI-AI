// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { StyleSheet, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  cancelPaymentOrder,
  createAlipayPagePayment,
  createWechatAppPayment,
  getPaymentOrders,
  syncPaymentStatus,
  type PaymentOrder,
} from '@ihui/api-client'
import { openAlipayPayment } from '../lib/alipay'
import { apiFailureToText } from '@ihui/shared/utils'
import {
  MoneyCtaButton,
  PaymentScreen as SharedPaymentScreen,
  type PaymentOrderItem,
} from '@ihui/rn-app'
import { openWeChatPayment } from '../lib/wechat-pay'
import {
  ConfirmPurchasePopUp,
  type ConfirmPurchaseProduct,
} from '../components/ConfirmPurchasePopUp'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { formatDateByTemplate } from '../utils/date-utils'
import { rnSpacingFor } from '@ihui/design-tokens'
import { Coins, CreditCard } from 'lucide-react-native'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

function toPaymentItem(orders: PaymentOrder[]): PaymentOrderItem[] {
  // 后端 GET /payments/me 返回的是 edu_payments 原始行:字段名是 paymentNo/payType/payAmount(元,
  // numeric 字符串)/payTime/orderType,而 PaymentOrder 类型声明的是 orderNo/amount/subject/paidAt。
  // 逐字按声明取 ⇒ 全是 undefined:金额 undefined 会让"立即支付"按 `?? 0` 开出 0 元支付单,
  // 单号 undefined 则把同步/取消打到不存在的订单上。这里按后端真实形状映射。
  return orders.map((o) => {
    const row = o as PaymentOrder & {
      paymentNo?: string
      payType?: string
      payAmount?: string | number
      payTime?: string
      orderType?: string
    }
    const paidAt = row.paidAt ?? row.payTime
    return {
      orderNo: row.orderNo ?? row.paymentNo ?? '',
      subject: row.subject ?? row.orderType ?? '',
      amount: Number(row.payAmount ?? row.amount ?? 0) || 0,
      status: o.status,
      createdAtText: formatDateByTemplate(o.createdAt, 'YYYY-MM-DD HH:mm'),
      paidAtText: paidAt ? formatDateByTemplate(paidAt, 'YYYY-MM-DD HH:mm') : null,
      paymentMethod: row.paymentMethod ?? row.payType ?? null,
    }
  })
}

export function PaymentScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [orders, setOrders] = useState<PaymentOrderItem[]>([])
  const [channel, setChannel] = useState<'wechat' | 'alipay'>('wechat')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [actioningId, setActioningId] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  // 待确认购买的订单:点击 Pay 时先弹 ConfirmPurchasePopUp,用户确认后再发起微信支付
  const [pendingPurchase, setPendingPurchase] = useState<PaymentOrderItem | null>(null)
  const [purchaseLoading, setPurchaseLoading] = useState(false)

  const load = async (refresh = false) => {
    if (refresh) setRefreshing(true)
    else setLoading(true)
    setError('')
    const res = await getPaymentOrders({ page: 1, pageSize: 20 })
    if (res.success) {
      setOrders(toPaymentItem(res.data.list))
    } else {
      setError(apiFailureToText(res, t('payment.loadFailed')))
    }
    setLoading(false)
    setRefreshing(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSync = async (orderNo: string) => {
    setActioningId(orderNo)
    setToast('')
    const res = await syncPaymentStatus(orderNo)
    setActioningId(null)
    if (res.success) {
      setToast(t('payment.syncSuccess', { orderNo }))
      void load(true)
    } else {
      setToast(res.error || t('payment.syncFailed'))
    }
  }

  const handleCancel = async (orderNo: string) => {
    setActioningId(orderNo)
    setToast('')
    const res = await cancelPaymentOrder(orderNo)
    setActioningId(null)
    if (res.success) {
      setToast(t('payment.cancelSuccess', { orderNo }))
      void load(true)
    } else {
      setToast(res.error || t('payment.cancelFailed'))
    }
  }

  const handlePay = async (order: PaymentOrderItem) => {
    // 第一步:弹出 ConfirmPurchasePopUp 让用户二次确认
    setPendingPurchase(order)
  }

  const executePayment = async (order: PaymentOrderItem) => {
    setActioningId(order.orderNo)
    setPurchaseLoading(true)
    setToast('')
    try {
      if (channel === 'alipay') {
        // 支付宝:后端 createAlipayPagePayment 返回收银台 URL,expo-web-browser 打开
        // (amount 单位为元,与 /payments/me 的 payAmount 同单位)
        const aliRes = await createAlipayPagePayment({
          amount: order.amount ?? 0,
          subject: order.subject || t('payment.untitledOrder'),
        })
        if (!aliRes.success || !aliRes.data?.payUrl) {
          setToast(aliRes.error || t('payment.createFailed'))
          return
        }
        const opened = await openAlipayPayment(aliRes.data.payUrl)
        if (opened) {
          // 网页收银台无法在本端判定支付成功:交给 PayResult 轮询订单真实状态,
          // 不在这里提示"支付成功",避免把"浏览器已打开"误报为已付款。
          // createAlipayPagePayment 会按金额新建一笔支付宝订单,结果页必须轮询
          // 它返回的 outTradeNo(不是列表里那笔旧单),否则永远查不到支付结果。
          navigation.navigate('PayResult', { orderNo: aliRes.data.outTradeNo })
          void load(true)
        } else {
          navigation.navigate('TopupFail', { reason: t('payment.payCancelled') })
        }
        return
      }
      const res = await createWechatAppPayment({
        amount: Math.round((order.amount ?? 0) * 100),
        description: order.subject || t('payment.untitledOrder'),
      })
      if (!res.success || !res.data?.prepayData) {
        setToast(res.error || t('payment.createFailed'))
        return
      }
      const paid = await openWeChatPayment(res.data.prepayData)
      if (paid) {
        setToast(t('payment.paySuccess'))
        // P0(2026-09-04):支付成功 → 统一支付结果页(镜像 miniapp pages/pay/result,轮询订单状态)
        navigation.navigate('PayResult', { orderNo: order.orderNo })
        void load(true)
      } else {
        setToast(t('payment.payCancelled'))
        navigation.navigate('TopupFail', { reason: t('payment.payCancelled') })
      }
    } catch (e) {
      const msg = toUserFriendlyMessage(e)
      if (msg === 'WECHAT_NOT_INSTALLED') setToast(t('payment.wechatNotInstalled'))
      else if (msg === 'WECHAT_NATIVE_UNAVAILABLE') setToast(t('payment.nativeUnavailable'))
      else setToast(`${t('payment.payFailed')}: ${msg}`)
      navigation.navigate('TopupFail', { reason: msg })
    } finally {
      setActioningId(null)
      setPurchaseLoading(false)
      setPendingPurchase(null)
    }
  }

  const cancelPurchase = () => {
    if (purchaseLoading) return
    setPendingPurchase(null)
  }

  /** 「去充值」入口：跳转 AppTopup（完整充值页，Recharge 别名已合并） */
  const handleRecharge = () => {
    navigation.navigate('AppTopup')
  }

  const pendingProduct: ConfirmPurchaseProduct | null = pendingPurchase
    ? {
        name: pendingPurchase.subject || t('payment.untitledOrder'),
        // pendingPurchase.amount 来自 /payments/me 的 payAmount，单位已是「元」；
        // ConfirmPurchasePopUp 的 formatPrice 直接按元渲染，不能再除 100。
        price: pendingPurchase.amount ?? 0,
        icon: CreditCard,
      }
    : null

  return (
    <View style={styles.container}>
      <SharedPaymentScreen
        t={t}
        orders={orders}
        loading={loading}
        refreshing={refreshing}
        error={error}
        actioningId={actioningId}
        toast={toast}
        onPay={handlePay}
        onSync={handleSync}
        onCancel={handleCancel}
        onRefresh={() => load(true)}
        onBack={() => navigation.goBack()}
        channel={channel}
        onChannelChange={setChannel}
        colorScheme={resolvedTheme}
      />
      <View style={styles.rechargeWrap}>
        <MoneyCtaButton
          tone="obsidian"
          title={t('payment.recharge')}
          icon={Coins}
          onPress={handleRecharge}
          accessibilityLabel={t('payment.recharge')}
        />
      </View>
      {pendingProduct ? (
        <ConfirmPurchasePopUp
          visible={pendingPurchase !== null}
          title={t('payment.confirm')}
          message={`${t('payment.orderNo')}: ${pendingPurchase?.orderNo ?? ''}`}
          product={pendingProduct}
          loading={purchaseLoading}
          cancelText={t('payment.later')}
          confirmText={t('payment.confirm')}
          onCancel={cancelPurchase}
          onConfirm={() => {
            if (pendingPurchase) void executePayment(pendingPurchase)
          }}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  rechargeWrap: { paddingHorizontal: rnSpacingFor.pagePadX, paddingBottom: rnSpacingFor.pageBottom },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
