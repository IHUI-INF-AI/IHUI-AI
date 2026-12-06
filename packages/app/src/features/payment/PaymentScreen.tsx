// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** 支付订单状态(字段对齐 mobile-rn PaymentScreen PaymentStatus) */
export type PaymentOrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'

/** 支付订单项(平台注入,字段对齐 mobile-rn PaymentScreen PaymentOrder 子集) */
export interface PaymentOrderItem {
  /** 订单号(作为 key) */
  orderNo: string
  /** 订单标题(原 subject) */
  subject: string
  amount: number
  status: PaymentOrderStatus
  /** 已格式化的创建时间文本(平台注入) */
  createdAtText: string
  /** 已格式化的支付时间文本(平台注入,可空) */
  paidAtText?: string | null
  /** 支付方式(可空) */
  paymentMethod?: string | null
}

/** PaymentScreen props(注入式:wrapper 保留 API 调用 + 微信支付) */
export interface PaymentScreenProps {
  t: TFunction
  orders: PaymentOrderItem[]
  loading: boolean
  refreshing: boolean
  error: string
  /** 当前正在操作的订单号(支付/同步/取消) */
  actioningId: string | null
  toast: string
  /** 立即支付回调(平台注入内部创建支付单 + 调起微信) */
  onPay: (order: PaymentOrderItem) => void
  /** 同步支付状态回调 */
  onSync: (orderNo: string) => void
  /** 取消订单回调 */
  onCancel: (orderNo: string) => void
  onRefresh: () => void
  onBack: () => void
  /** 支付渠道(微信 App / 支付宝网页);不传则不渲染渠道切换 */
  channel?: 'wechat' | 'alipay'
  onChannelChange?: (channel: 'wechat' | 'alipay') => void
  colorScheme?: 'light' | 'dark'
}

const STATUS_KEY: Record<PaymentOrderStatus, string> = {
  pending: 'payment.status.pending',
  paid: 'payment.status.paid',
  failed: 'payment.status.failed',
  cancelled: 'payment.status.cancelled',
  refunded: 'payment.status.refunded',
}

/**
 * 支付订单共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + 订单列表(标题 + 状态徽章 + 订单号 + 时间 + 金额 + 操作按钮)。
 * 状态徽章颜色由共享层根据 status 计算。平台特定(导航/API/微信支付)由 wrapper 注入。
 */
export function PaymentScreen({
  t,
  orders,
  loading,
  refreshing,
  error,
  actioningId,
  toast,
  onPay,
  onSync,
  onCancel,
  onRefresh,
  onBack,
  channel = 'wechat',
  onChannelChange,
  colorScheme = 'light',
}: PaymentScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('payment.title')}</Text>
          <Text style={styles.subtitle}>{t('payment.subtitle')}</Text>
        </GlassHeader>
      }
    >
      {onChannelChange ? (
        <View style={styles.channelRow}>
          {(['wechat', 'alipay'] as const).map((key) => (
            <TouchableOpacity
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: channel === key }}
              style={[styles.channelChip, channel === key ? styles.channelChipActive : null]}
              onPress={() => onChannelChange(key)}
            >
              <Text style={[styles.channelText, channel === key ? styles.channelTextActive : null]}>
                {key === 'wechat'
                  ? t('payment.channelWechat') || '微信支付'
                  : t('payment.channelAlipay') || '支付宝'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.outlineBtn}
            onPress={onRefresh}
          >
            <Text style={styles.outlineBtnText}>{t('payment.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {toast ? (
        <View style={styles.toastWrap}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <FlatList
        data={orders}
        keyExtractor={(item) => item.orderNo}
        contentContainerStyle={{
          gap: rnSpacing['sm-loose'],
          padding: rnSpacing['sm-loose'],
          paddingBottom: rnSpacing['3xl'],
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('payment.empty')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => {
          const statusKey = STATUS_KEY[item.status] ?? 'payment.status.pending'
          const statusStyle = statusToStyle(item.status, tk)
          const isPending = item.status === 'pending'
          const isActioning = actioningId === item.orderNo
          return (
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.subject || t('payment.untitledOrder')}
                </Text>
                <View style={[styles.statusTag, statusStyle]}>
                  <Text style={styles.statusTagText}>{t(statusKey)}</Text>
                </View>
              </View>
              <View style={styles.cardMetaRow}>
                <Text style={styles.metaText}>
                  {t('payment.orderNo')}:{item.orderNo}
                </Text>
                <Text style={styles.metaText}>{item.createdAtText}</Text>
              </View>
              <View style={styles.amountRow}>
                <Text style={styles.metaText}>{t('payment.amount')}</Text>
                <Text style={styles.amountValue}>¥ {item.amount.toFixed(2)}</Text>
              </View>
              {item.paymentMethod ? (
                <Text style={styles.metaText}>
                  {t('learnPaymentConfirmPage.fields.payMethod')}:{item.paymentMethod}
                </Text>
              ) : null}
              {item.paidAtText ? (
                <Text style={styles.metaText}>
                  {t('payment.paidAt')}:{item.paidAtText}
                </Text>
              ) : null}
              {isPending ? (
                <View style={styles.actionWrap}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.primaryBtn, isActioning && styles.btnDisabled]}
                    onPress={() => onPay(item)}
                    disabled={isActioning}
                  >
                    <Text style={styles.primaryBtnText}>
                      {isActioning ? t('common.loading') : t('payment.payNow')}
                    </Text>
                  </TouchableOpacity>
                  <View style={styles.secondaryActions}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={[styles.outlineBtn, styles.flexBtn]}
                      onPress={() => onSync(item.orderNo)}
                      disabled={isActioning}
                    >
                      <Text style={styles.outlineBtnText}>{t('payment.syncStatus')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={[styles.outlineBtn, styles.flexBtn]}
                      onPress={() => onCancel(item.orderNo)}
                      disabled={isActioning}
                    >
                      <Text style={styles.outlineBtnText}>{t('payment.cancelOrder')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
            </View>
          )
        }}
      />
    </GlassScreen>
  )
}

function statusToStyle(status: PaymentOrderStatus, tk: AppThemeTokens) {
  switch (status) {
    case 'pending':
      return { backgroundColor: tk.warning.light }
    case 'paid':
      return { backgroundColor: tk.success.light }
    case 'failed':
      return { backgroundColor: tk.danger.light }
    case 'cancelled':
      return { backgroundColor: tk.surface.muted }
    case 'refunded':
      return { backgroundColor: tk.surface.muted }
    default:
      return { backgroundColor: tk.surface.muted }
  }
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    channelRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    channelChip: {
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      alignItems: 'center',
      justifyContent: 'center',
    },
    channelChipActive: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    channelText: { fontSize: rnType.body.size, color: tk.text.secondary },
    channelTextActive: { color: tk.surface.light, fontWeight: FONT_WEIGHTS.semibold },
    errorWrap: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText },
    toastWrap: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    toastText: { fontSize: rnType.body.size, color: tk.success.deepText },
    outlineBtn: {
      marginTop: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.success.DEFAULT,
      alignItems: 'center',
    },
    outlineBtnText: { fontSize: rnType.body.size, color: tk.success.deepText },
    card: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statusTag: {
      marginLeft: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
    },
    statusTagText: { fontSize: rnType.body.size, color: tk.text.primary },
    cardMetaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    metaText: { fontSize: rnType.body.size, color: tk.text.secondary },
    amountRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    amountValue: {
      flexShrink: 0,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    actionWrap: { marginTop: rnSpacing.md, gap: rnSpacing.sm },
    primaryBtn: {
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    secondaryActions: { flexDirection: 'row', gap: rnSpacing.sm },
    flexBtn: { flex: 1 },
    btnDisabled: { opacity: 0.5 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
