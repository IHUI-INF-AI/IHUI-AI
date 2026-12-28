// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getOrders, refundOrder, type Order } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import {
  OrderRefundScreen as SharedOrderRefundScreen,
  ErrorToast,
  type OrderRefundItem,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { formatDateByTemplate } from '../utils/date-utils'
import { useHostPorts } from '../host/use-host-ports'
import { resolveOrderTitle } from '../utils/order-title'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

function toRefundItem(orders: Order[]): OrderRefundItem[] {
  return orders.map((o) => ({
    id: o.id,
    orderNo: o.orderNo,
    targetTitle: resolveOrderTitle(o),
    payAmount: o.payAmount,
    createdAtText: formatDateByTemplate(o.createdAt, 'YYYY-MM-DD HH:mm'),
  }))
}

export function OrderRefundScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  // 端内 refund 页从 router.params.orderNo 进来就只认那一单(仅为该单展开退款表单)
  const route = useRoute()
  const routeOrderNo = (route.params as { orderNo?: string } | undefined)?.orderNo
  const [orders, setOrders] = useState<OrderRefundItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitToastError, setSubmitToastError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')

  const load = async (refresh = false) => {
    if (refresh) setRefreshing(true)
    else setLoading(true)
    setError('')
    // 仅拉取已支付订单(可退款)
    const res = await getOrders({ page: 1, pageSize: 20, status: 'paid' })
    if (res.success) {
      const list = toRefundItem(res.data.list)
      setOrders(list)
      const target = routeOrderNo ? list.find((o) => o.orderNo === routeOrderNo) : undefined
      if (target) setSelectedId(target.id)
    } else {
      setError(apiFailureToText(res, t('orderRefund.loadFailed')))
    }
    setLoading(false)
    setRefreshing(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = async (order: OrderRefundItem) => {
    if (!reason.trim()) {
      setSubmitError(t('orderRefund.reasonRequired'))
      setSubmitToastError('')
      return
    }
    setSubmitting(true)
    setSubmitError('')
    setSubmitToastError('')
    setSubmitSuccess('')
    const res = await refundOrder(order.orderNo, reason.trim())
    setSubmitting(false)
    if (res.success) {
      setSubmitSuccess(t('orderRefund.submitSuccess'))
      setReason('')
      setSelectedId(null)
      void load(true)
    } else {
      setSubmitToastError(apiFailureToText(res, t('orderRefund.submitFailed')))
    }
  }

  const { onToast } = useHostPorts()

  return (
    <>
      <ErrorToast message={submitToastError} />
      <SharedOrderRefundScreen
        t={t}
        orders={orders}
        loading={loading}
        refreshing={refreshing}
        error={error}
        selectedId={selectedId}
        reason={reason}
        submitting={submitting}
        submitError={submitError}
        submitSuccess={submitSuccess}
        onSelectOrder={(id) => {
          setSubmitError('')
          setSubmitToastError('')
          setSelectedId(id)
        }}
        onReasonChange={(text) => {
          setReason(text)
          if (submitError) setSubmitError('')
        }}
        onSubmit={handleSubmit}
        onCancel={() => {
          setSelectedId(null)
          setReason('')
          setSubmitError('')
          setSubmitToastError('')
        }}
        onRefresh={() => load(true)}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
        onToast={onToast}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
